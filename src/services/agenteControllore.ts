"use client";

/**
 * AGENTE CONTROLLORE — validazione incrociata delle previsioni (29/11).
 *
 * Richiesta del proprietario: prima di pubblicare il manifestino i dati
 * Open-Meteo vengono RILETTI e verificati contro altre fonti online, con
 * controlli incrociati fra modelli indipendenti. L'agente lavora in
 * background (non blocca la pagina), ma la pubblicazione del report aspetta
 * il suo verdetto: niente dati falsi o contraddittori sul manifestino.
 *
 * Fonti di verifica (nessuna API key necessaria):
 *  1. Open-Meteo modello primario (già in pagina) — riferimento
 *  2. Open-Meteo ECMWF IFS 0.25°   — secondo centro di valutazione
 *  3. Open-Meteo ICON (DWD)        — terzo modello indipendente
 *  4. MET Norway (api.met.no)      — altro sito, altro centro meteorologico
 *
 * Per ogni grandezza (vento, raffiche, temperatura, pioggia, nuvolosità,
 * zero termico, probabilità di pioggia) l'agente:
 *  - confronta ora per ora le fonti con una tolleranza fisica;
 *  - calcola il consenso (mediana) e riscrive i valori del giorno con i dati
 *    validati quando il primario devia oltre tolleranza dal consenso;
 *  - blocca le menzioni di temporali se NESSUNA maggioranza di fonti vede
 *    segnali convettivi (fine dei temporali "inventati" nelle giornate di sole);
 *  - produce un'affidabilità vera = accordo reale fra le fonti.
 */

import type { MeteoHourly } from "@/services/openMeteoService";

export interface ControlloVoce {
  variabile: string;
  /** quante fonti avevano dati per questa grandezza */
  fonti: number;
  /** accordo fra fonti in % delle ore confrontate */
  accordo: number;
  esito: "COERENTE" | "DISCORDANTE" | "N.D.";
}

export interface ValidazioneControllo {
  eseguitaAlle: string;
  /** nomi delle fonti che hanno effettivamente risposto */
  fonti: string[];
  controlli: ControlloVoce[];
  allineamento: "COERENTE" | "PARZIALE" | "DISCORDANTE" | "NON VERIFICATA";
  /** affidabilità = accordo medio fra fonti (null se meno di 2 fonti) */
  affidabilita: number | null;
  /** zero termico di consenso (m s.l.m.) — un solo valore, mai un intervallo */
  zeroTermicoM: number | null;
  /** true solo se una maggioranza di fonti vede segnali convettivi */
  stormGate: boolean;
  /** probabilità temporali validata (coerente con stormGate) */
  stormProb: number;
  /** le ore del giorno RISCRITTE con i valori di consenso */
  ore: MeteoHourly[];
}

interface SorgenteOre {
  nome: string;
  /** time locale "YYYY-MM-DDTHH" → valori */
  perHora: Map<string, Record<string, number | null>>;
}

const TIMEOUT_MS = 9000;
const CACHE_TTL_MS = 20 * 60 * 1000;

const cache = new Map<string, { ts: number; prom: Promise<ValidazioneControllo> }>();

/* Tolleranze fisiche per ora (unità coerenti con la pagina) */
const TOLLERANZE: Record<string, number> = {
  windSpeed: 8,        // km/h
  windGusts: 16,       // km/h
  temperature: 2,      // °C
  precipitation: 0.4,  // mm/h
  cloudCover: 30,      // %
  freezingLevel: 250,  // m
  precipitationProbability: 25, // punti %
};

const NOMI_VAR: Record<string, string> = {
  windSpeed: "Vento al suolo",
  windGusts: "Raffiche",
  temperature: "Temperatura",
  precipitation: "Pioggia",
  cloudCover: "Nuvolosità",
  freezingLevel: "Zero termico",
  precipitationProbability: "Probabilità di pioggia",
};

const chiave = (lat: number, lon: number, dayOffset: number, oreCount: number): string =>
  `${lat.toFixed(3)}|${lon.toFixed(3)}|${dayOffset}|${oreCount}|${new Date().toISOString().slice(0, 10)}`;

function hourKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}`;
}

async function fetchTimeout(url: string): Promise<Response | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

/* ---- Open-Meteo con modello esplicito (seconda e terza valutazione) ---- */
async function openMeteoModello(
  lat: number,
  lon: number,
  dateISO: string,
  models: string,
  vars: string[],
): Promise<SorgenteOre | null> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&hourly=${vars.join(",")}&models=${models}&timezone=auto&start_date=${dateISO}&end_date=${dateISO}`;
  const res = await fetchTimeout(url);
  if (!res) return null;
  try {
    const j = (await res.json()) as { hourly?: Record<string, Array<number | string | null>>; error?: boolean };
    if (j.error || !j.hourly?.time) return null;
    const times = j.hourly.time as string[];
    const map = new Map<string, Record<string, number | null>>();
    // mappa nome open-meteo → nome interno
    const alias: Record<string, string> = {
      temperature_2m: "temperature",
      precipitation: "precipitation",
      cloud_cover: "cloudCover",
      wind_speed_10m: "windSpeed",
      wind_gusts_10m: "windGusts",
      cape: "cape",
      freezing_level_height: "freezingLevel",
      precipitation_probability: "precipitationProbability",
      weather_code: "weatherCode",
    };
    times.forEach((t, i) => {
      const row: Record<string, number | null> = {};
      for (const [om, interno] of Object.entries(alias)) {
        const arr = j.hourly?.[om];
        const v = arr ? arr[i] : null;
        row[interno] = typeof v === "number" && Number.isFinite(v) ? v : null;
      }
      map.set(t.slice(0, 13), row);
    });
    return { nome: map.size ? "" : "", perHora: map };
  } catch {
    return null;
  }
}

/* ---- MET Norway (altro sito, altro centro meteo) ---- */
async function metNorway(lat: number, lon: number, dayISO: string): Promise<SorgenteOre | null> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  const res = await fetchTimeout(url);
  if (!res) return null;
  try {
    const j = (await res.json()) as {
      properties?: { timeseries?: Array<{ time: string; data?: { instant?: { details?: Record<string, number> }; next_1_hours?: { details?: { precipitation_amount?: number } } } }> };
    };
    const series = j.properties?.timeseries ?? [];
    const map = new Map<string, Record<string, number | null>>();
    for (const ts of series) {
      const d = new Date(ts.time);
      if (Number.isNaN(d.getTime())) continue;
      // solo le ore del giorno richiesto (nel fuso locale del browser/pilota)
      const p = (n: number) => String(n).padStart(2, "0");
      if (`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` !== dayISO) continue;
      const det = ts.data?.instant?.details ?? {};
      const mm = ts.data?.next_1_hours?.details?.precipitation_amount;
      map.set(hourKey(d), {
        temperature: typeof det.air_temperature === "number" ? det.air_temperature : null,
        windSpeed: typeof det.wind_speed === "number" ? det.wind_speed * 3.6 : null, // m/s → km/h
        windGusts: typeof det.wind_speed_of_gust === "number" ? det.wind_speed_of_gust * 3.6 : null,
        precipitation: typeof mm === "number" ? mm : null,
        cloudCover: typeof det.cloud_area_fraction === "number" ? det.cloud_area_fraction : null,
        freezingLevel: null, // met.no non dà l'iso-zero in questo endpoint
        cape: null,
        weatherCode: null,
        precipitationProbability: null,
      });
    }
    return map.size ? { nome: "", perHora: map } : null;
  } catch {
    return null;
  }
}

function mediana(vals: number[]): number | null {
  const v = vals.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export async function controllaQualitaPrevisioni(opts: {
  lat: number;
  lon: number;
  dayOffset: number;
  oreBase: MeteoHourly[];
}): Promise<ValidazioneControllo> {
  const { lat, lon, dayOffset, oreBase } = opts;
  const key = chiave(lat, lon, dayOffset, oreBase.length);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.prom;

  const prom = eseguiControllo(lat, lon, dayOffset, oreBase);
  cache.set(key, { ts: Date.now(), prom });
  return prom;
}

async function eseguiControllo(
  lat: number,
  lon: number,
  dayOffset: number,
  oreBase: MeteoHourly[],
): Promise<ValidazioneControllo> {
  const base = new Date();
  base.setDate(base.getDate() + dayOffset);
  const p = (n: number) => String(n).padStart(2, "0");
  const dateISO = `${base.getFullYear()}-${p(base.getMonth() + 1)}-${p(base.getDate())}`;

  const varComuni = ["temperature_2m", "precipitation", "cloud_cover", "wind_speed_10m", "wind_gusts_10m", "freezing_level_height", "weather_code"];
  const varIcon = [...varComuni, "cape", "precipitation_probability"];

  const [ecmwf, icon, metno] = await Promise.all([
    openMeteoModello(lat, lon, dateISO, "ecmwf_ifs025", varComuni),
    openMeteoModello(lat, lon, dateISO, "icon_seamless", varIcon),
    metNorway(lat, lon, dateISO),
  ]);

  const sorgenti: Array<{ nome: string; s: SorgenteOre | null }> = [
    { nome: "Open-Meteo ECMWF", s: ecmwf },
    { nome: "Open-Meteo ICON", s: icon },
    { nome: "MET Norway", s: metno },
  ];
  const attive = sorgenti.filter((x) => x.s !== null) as Array<{ nome: string; s: SorgenteOre }>;
  const fontiNomi = ["Open-Meteo (primario)", ...attive.map((x) => x.nome)];

  /* --- consenso ora per ora e riscrittura dei dati validati --- */
  const controlli: ControlloVoce[] = [];
  const accordoPerVar: Record<string, number[]> = {};
  const fontiPerVar: Record<string, number> = {};
  const ore: MeteoHourly[] = oreBase.map((h) => ({ ...h }));
  const k = ore.map((h) => (h.time instanceof Date ? hourKey(h.time) : ""));

  const CAMPI: Array<{ nome: string; campo: keyof MeteoHourly }> = [
    { nome: "windSpeed", campo: "windSpeed" },
    { nome: "windGusts", campo: "windGusts" },
    { nome: "temperature", campo: "temperature" },
    { nome: "precipitation", campo: "precipitation" },
    { nome: "cloudCover", campo: "cloudCover" },
    { nome: "freezingLevel", campo: "freezingLevel" },
    { nome: "precipitationProbability", campo: "precipitationProbability" },
  ];

  for (const { nome: variabile, campo } of CAMPI) {
    const toll = TOLLERANZE[variabile] ?? 10;
    let oreOk = 0;
    let oreCoerenti = 0;
    let fontiConDato = 0;
    for (let i = 0; i < ore.length; i++) {
      const kk = k[i];
      if (!kk) continue;
      const prim = oreBase[i][campo];
      if (typeof prim !== "number" || !Number.isFinite(prim)) continue;
      const valFonti: number[] = [prim];
      for (const a of attive) {
        const v = a.s.perHora.get(kk)?.[variabile];
        if (typeof v === "number" && Number.isFinite(v)) valFonti.push(v);
      }
      if (valFonti.length < 2) continue;
      fontiConDato = Math.max(fontiConDato, valFonti.length);
      const med = mediana(valFonti) as number;
      const spread = Math.max(...valFonti) - Math.min(...valFonti);
      oreOk++;
      if (spread <= toll) oreCoerenti++;
      /* dato validato: se il primario devia oltre tolleranza dal consenso,
         si pubblica il consenso — mai il valore isolato fuori squadra */
      if (Math.abs(prim - med) > toll) {
        (ore[i] as unknown as Record<string, unknown>)[campo as string] = Math.round(med * 10) / 10;
      }
    }
    accordoPerVar[variabile] = oreOk ? [Math.round((oreCoerenti / oreOk) * 100)] : [];
    fontiPerVar[variabile] = fontiConDato;
  }

  for (const { nome: variabile } of CAMPI) {
    const arr = accordoPerVar[variabile];
    const accordo = arr.length ? arr[0] : null;
    controlli.push({
      variabile: NOMI_VAR[variabile] ?? variabile,
      fonti: fontiPerVar[variabile],
      accordo: accordo ?? 0,
      esito: accordo == null ? "N.D." : accordo >= 70 ? "COERENTE" : "DISCORDANTE",
    });
  }

  /* --- zero termico di consenso: UN solo valore --- */
  const zeroVals: number[] = [];
  for (const a of attive) {
    for (const row of a.s.perHora.values()) {
      const v = row.freezingLevel;
      if (typeof v === "number" && Number.isFinite(v)) zeroVals.push(v);
    }
  }
  for (const h of oreBase) {
    if (typeof h.freezingLevel === "number" && Number.isFinite(h.freezingLevel)) zeroVals.push(h.freezingLevel);
  }
  const zeroTermicoM = zeroVals.length ? mediana(zeroVals) : null;

  /* --- gate temporali: maggioranza delle fonti --- */
  const stormPrimario = oreBase.some((h) => (h.cape ?? 0) >= 300 || (h.weatherCode ?? 0) >= 95 || (h.precipitationProbability ?? 0) >= 35);
  let segnali = stormPrimario ? 1 : 0;
  let capaci = 1;
  for (const a of attive) {
    let capabile = false;
    let segnale = false;
    for (const row of a.s.perHora.values()) {
      if (row.cape != null || row.weatherCode != null || row.precipitationProbability != null) capabile = true;
      if ((row.cape ?? 0) >= 300 || (row.weatherCode ?? 0) >= 95 || (row.precipitationProbability ?? 0) >= 35) segnale = true;
    }
    if (capabile) { capaci++; if (segnale) segnali++; }
  }
  const stormGate = capaci >= 2 ? segnali >= Math.ceil(capaci / 2) : stormPrimario;

  /* probabilità temporali validata: coerente col gate (niente numeri
     fantasma su giornate serene; niente "assenti" quando le fonti li vedono) */
  let stormProb: number;
  if (!attive.length) {
    stormProb = oreBase.some((h) => (h.cape ?? 0) >= 300 || (h.weatherCode ?? 0) >= 95) ? 30 : 0;
  } else if (stormGate) {
    const stime = oreBase.map((h) => clamp(Math.round(((h.cape ?? 0) > 250 ? 34 : (h.cape ?? 0) / 12) + ((h.weatherCode ?? 0) >= 95 ? 40 : 0)), 0, 92));
    stormProb = Math.max(30, mediana(stime) ?? 30);
  } else {
    stormProb = 0;
  }

  /* --- affidabilità vera = accordo medio fra le fonti --- */
  const accordi = CAMPI.map(({ nome }) => accordoPerVar[nome]).filter((a): a is number[] => a.length > 0).map((a) => a[0]);
  const affidabilita = attive.length >= 1 && accordi.length
    ? Math.round(accordi.reduce((s, x) => s + x, 0) / accordi.length)
    : null;
  const allineamento: ValidazioneControllo["allineamento"] =
    affidabilita == null ? "NON VERIFICATA" : affidabilita >= 80 ? "COERENTE" : affidabilita >= 60 ? "PARZIALE" : "DISCORDANTE";

  return {
    eseguitaAlle: new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }),
    fonti: fontiNomi,
    controlli,
    allineamento,
    affidabilita,
    zeroTermicoM: zeroTermicoM != null ? Math.round(zeroTermicoM / 50) * 50 : null,
    stormGate,
    stormProb,
    ore,
  };
}

function clamp(v: number, a: number, b: number): number {
  return Math.min(Math.max(v, a), b);
}
