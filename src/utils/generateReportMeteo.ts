"use client";

import type { HourlyDerivedData } from "@/services/derivedMeteorology";
import type { OpenMeteoRawHourly } from "@/types/meteo";
import { calcCloudBase } from "@/utils/calcCloudBase";

function degToCardinal(deg: number | null): string {
  if (deg == null || !Number.isFinite(deg)) return "N/D";
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

function fmt(n: number | null | undefined, decimals = 0): string {
  if (n == null || !Number.isFinite(n)) return "N/D";
  return decimals > 0 ? n.toFixed(decimals).replace(".", ",") : Math.round(n).toString();
}

function mean(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => v != null && Number.isFinite(v));
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}

function meanDirection(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => v != null && Number.isFinite(v));
  if (!valid.length) return null;
  const radians = valid.map((v) => v * Math.PI / 180);
  const x = radians.reduce((sum, v) => sum + Math.sin(v), 0);
  const y = radians.reduce((sum, v) => sum + Math.cos(v), 0);
  return (Math.round((Math.atan2(x, y) * 180 / Math.PI + 360) % 360) + 360) % 360;
}

interface ReportMeteoParams {
  siteName: string;
  altitude: number;
  dateObj: Date;
  hourlyData: OpenMeteoRawHourly;
  /** Stessi dati derivati usati dal windgram, indicizzati per ora locale. */
  derivedByHour?: Map<number, HourlyDerivedData | null>;
}

export interface GeneratedReport {
  titolo: string;
  paragrafoTermico: string;
  paragrafoVento: string;
  paragrafoInstabilita: string;
  paragrafoStrategia: string;
  segnaliPericolo: string;
  giudizioFinale: string;
  /** Indice di copertura dei dati, NON un voto alla giornata di volo. */
  score: number;
  testoCompleto: string;
}

export function generateReportMeteo({
  siteName,
  altitude,
  dateObj,
  hourlyData,
  derivedByHour,
}: ReportMeteoParams): GeneratedReport | null {
  const times: string[] = hourlyData?.time ?? [];
  if (!times.length) return null;

  const get = (key: string): Array<number | null> => {
    const series = hourlyData?.[key];
    if (!Array.isArray(series)) return [];
    return series.map((value) => (typeof value === "number" ? value : null));
  };
  const temps = get("temperature_2m");
  const dew = get("dew_point_2m");
  const winds = get("wind_speed_10m");
  const dirs = get("wind_direction_10m");
  const gusts = get("wind_gusts_10m");
  const precip = get("precipitation");
  const clouds = get("cloud_cover");
  const cape = get("cape");
  const li = get("lifted_index");
  const cin = get("convective_inhibition");
  const freezing = get("freezing_level_height");
  const pbl = get("boundary_layer_height");
  const codes = get("weather_code");
  const hours = times.map((t, i) => ({ i, hour: Number(t.split("T")[1]?.slice(0, 2)) }))
    .filter(({ hour }) => Number.isFinite(hour) && hour >= 8 && hour <= 19);
  if (!hours.length) return null;

  const select = (arr: Array<number | null>) => hours.map(({ i }) => arr[i] ?? null);
  const t = select(temps), td = select(dew), w = select(winds), d = select(dirs);
  const g = select(gusts), p = select(precip), cc = select(clouds), cp = select(cape);
  const lis = select(li), cins = select(cin), fr = select(freezing), wc = select(codes);
  const validTemps = t.filter((v): v is number => v != null && Number.isFinite(v));
  const tempMin = validTemps.length ? Math.min(...validTemps) : null;
  const tempMax = validTemps.length ? Math.max(...validTemps) : null;
  const avgWind = mean(w), maxWind = w.filter((v): v is number => v != null).reduce<number | null>((m, v) => m == null ? v : Math.max(m, v), null);
  const maxGust = g.filter((v): v is number => v != null).reduce<number | null>((m, v) => m == null ? v : Math.max(m, v), null);
  const avgDir = meanDirection(d);
  const totalRain = p.some((v) => v != null) ? p.reduce((sum, v) => sum + (v ?? 0), 0) : null;
  const avgCloud = mean(cc), maxCloud = cc.filter((v): v is number => v != null).reduce<number | null>((m, v) => m == null ? v : Math.max(m, v), null);
  const maxCape = cp.filter((v): v is number => v != null).reduce<number | null>((m, v) => m == null ? v : Math.max(m, v), null);
  const avgLi = mean(lis), minCin = cins.filter((v): v is number => v != null).reduce<number | null>((m, v) => m == null ? v : Math.min(m, v), null);
  const avgFreeze = mean(fr.filter((v) => v != null && v > 0));
  const avgPbl = mean(select(pbl).filter((v) => v != null && v > 0));
  const maxPbl = select(pbl).filter((v): v is number => v != null && Number.isFinite(v))
    .reduce<number | null>((m, v) => m == null ? v : Math.max(m, v), null);

  // Gradiente ambientale calcolato solo tra livelli verticali effettivamente restituiti dal modello.
  // Un valore negativo indica inversione (temperatura crescente con la quota); non è da solo
  // una diagnosi completa di instabilità del pacchetto d'aria.
  const profileLapses: number[] = [];
  const profileInversions: Array<{ low: number; high: number }> = [];
  hours.filter(({ hour }) => hour >= 10 && hour <= 16).forEach(({ i }) => {
    const levels: Array<{ z: number; t: number }> = [];
    const add = (z: unknown, temp: unknown) => {
      if (z == null || temp == null) return;
      const zz = Number(z), tt = Number(temp);
      if (Number.isFinite(zz) && Number.isFinite(tt) && zz > altitude + 30) levels.push({ z: zz, t: tt });
    };
    add(altitude + 2, temps[i]);
    add(altitude + 80, hourlyData?.temperature_80m?.[i]);
    add(altitude + 120, hourlyData?.temperature_120m?.[i]);
    add(altitude + 180, hourlyData?.temperature_180m?.[i]);
    [925, 850, 800, 750, 700, 650, 600, 550, 500].forEach((hpa) =>
      add(hourlyData?.[`geopotential_height_${hpa}hPa`]?.[i], hourlyData?.[`temperature_${hpa}hPa`]?.[i])
    );
    levels.sort((a, b) => a.z - b.z);
    for (let j = 0; j < levels.length - 1; j++) {
      const lower = levels[j], upper = levels[j + 1];
      const dz = upper.z - lower.z;
      if (dz < 50) continue;
      const lapse = (lower.t - upper.t) / dz * 100;
      if (Number.isFinite(lapse)) {
        profileLapses.push(lapse);
        if (lapse < -0.05) profileInversions.push({ low: lower.z, high: upper.z });
      }
    }
  });
  const lapseMin = profileLapses.length ? Math.min(...profileLapses) : null;
  const lapseMax = profileLapses.length ? Math.max(...profileLapses) : null;
  const inversionBottom = profileInversions.length ? Math.min(...profileInversions.map((v) => v.low)) : null;
  const inversionTop = profileInversions.length ? Math.max(...profileInversions.map((v) => v.high)) : null;

  const derivedHours = hours.map(({ i, hour }) => {
    const h = Number(times[i].split("T")[1]?.slice(0, 2));
    return { hour: h, derived: derivedByHour?.get(h) ?? null };
  });
  const bases = derivedHours.map(({ derived }) => derived?.cloudBase ?? null).filter((v): v is number => v != null);
  const tops = derivedHours.map(({ derived }) => derived?.estimatedThermalTop ?? null).filter((v): v is number => v != null);
  const activities = derivedHours.map(({ derived }) => derived?.estimatedThermalActivity ?? null).filter((v): v is number => v != null);
  const baseMin = bases.length ? Math.min(...bases) : null, baseMax = bases.length ? Math.max(...bases) : null;
  const topMin = tops.length ? Math.min(...tops) : null, topMax = tops.length ? Math.max(...tops) : null;
  const peakActivity = activities.length ? Math.max(...activities) : null;
  const peakHour = derivedHours.reduce<{ hour: number | null; activity: number }>((best, item) => {
    const value = item.derived?.estimatedThermalActivity;
    return value != null && value > best.activity ? { hour: item.hour, activity: value } : best;
  }, { hour: null, activity: -Infinity }).hour;

  const windAtLevel = (level: string) => {
    const speeds = select(get(`wind_speed_${level}hPa`));
    const directions = select(get(`wind_direction_${level}hPa`));
    return { speed: mean(speeds), direction: meanDirection(directions) };
  };
  const w850 = windAtLevel("850"), w700 = windAtLevel("700"), w500 = windAtLevel("500");
  const tempText = tempMin != null && tempMax != null ? `${fmt(tempMin)}–${fmt(tempMax)} °C` : "N/D";
  const baseText = baseMin != null && baseMax != null ? `${fmt(baseMin)}–${fmt(baseMax)} m s.l.m.` : "N/D: T/Td o dati derivati insufficienti";
  const topText = topMin != null && topMax != null ? `${fmt(topMin)}–${fmt(topMax)} m s.l.m. (proxy del top dello strato limite modellato, non quota garantita delle termiche)` : "N/D: il modello non fornisce un top dello strato limite utilizzabile";
  const pblText = avgPbl != null ? `spessore medio dello strato limite ${fmt(avgPbl)} m AGL (massimo ${fmt(maxPbl)} m AGL)` : "spessore dello strato limite N/D";
  const lapseText = lapseMin != null && lapseMax != null
    ? `gradiente ambientale tra livelli disponibili ${fmt(lapseMin, 2)}–${fmt(lapseMax, 2)} °C/100 m`
    : "gradiente verticale N/D: mancano livelli termici validi";
  const inversionText = inversionBottom != null && inversionTop != null
    ? `sono presenti segmenti con inversione modellata tra circa ${fmt(inversionBottom)} e ${fmt(inversionTop)} m s.l.m.; questi strati possono limitare il rimescolamento`
    : "non è stata rilevata un'inversione nei segmenti verticali disponibili; i dati mancanti non escludono strati stabili";
  const activityText = peakActivity != null ? `indice empirico mostrato nel grafico fino a ${fmt(peakActivity, 1)} m/s (non misurato)${peakHour != null ? ` (massimo intorno alle ${String(peakHour).padStart(2, "0")}:00)` : ""}` : "indice di attività N/D";
  const capeText = maxCape != null ? `CAPE massimo ${fmt(maxCape)} J/kg` : "CAPE N/D";
  const liText = avgLi != null ? `Lifted Index medio ${fmt(avgLi, 1)} K` : "Lifted Index N/D";
  const cinText = minCin != null ? `CIN minimo ${fmt(minCin)} J/kg` : "CIN N/D";

  /* Testi in italiano semplice, terminologia dei siti di previsioni per il
     volo libero (27/11): frasi corte, dati citati sempre coerenti. Le stime
     restano dichiarate come stime.
     Fallback: quando mancano i dati derivati (es. locandina scaricabile), le
     quote sono calcolate DAI DATI ORARI con le stesse formule della locandina,
     così il testo non esce mai con "non determinabile". */
  let bMin = baseMin, bMax = baseMax, tMax = topMax, hPeak = peakHour;
  if (bMin == null || tMax == null) {
    /* ore 12–15: LCL della base (stessa formula della locandina) e quota max
       termica dall'energia convettiva (altezza di equilibrio), con gli stessi
       tetti: mai sopra decollo+1500 m né lo zero termico */
    const midIdx = hours.filter(({ hour }) => hour >= 12 && hour <= 15).map(({ i }) => i);
    const src = midIdx.length ? midIdx : hours.map(({ i }) => i);
    const tMid = mean(src.map((i) => t[i] ?? null));
    const tdMid = mean(src.map((i) => td[i] ?? null));
    const fMid = mean(src.map((i) => fr[i] ?? null));
    if (tMid != null && tdMid != null) {
      const baseLo = calcCloudBase(altitude, tMid - 1.5, tdMid - 1.5);
      const baseHi = calcCloudBase(altitude, tMid, tdMid);
      bMin = bMin ?? Math.round(baseLo / 50) * 50;
      bMax = bMax ?? Math.round(baseHi / 50) * 50;
      const equilibrium = maxCape != null ? Math.cbrt(Math.max(50, maxCape)) * 145 : 400;
      const capZero = fMid != null ? fMid - 100 : Infinity;
      tMax = tMax ?? Math.round(Math.min(baseHi + equilibrium, altitude + 1500, capZero) / 50) * 50;
      if (hPeak == null) hPeak = 14;
    }
  }
  const termBase = bMin != null
    ? (bMax != null && bMax - bMin > 50 ? `${fmt(bMin)}–${fmt(bMax)} m` : `${fmt(bMin)} m`)
    : "quota non determinabile dal modello";
  const termTop = tMax != null ? `${fmt(tMax)} m` : "quota massima non determinata";
  const termOra = hPeak != null ? `intorno alle ${String(hPeak).padStart(2, "0")}:00` : "nelle ore centrali";

  /* Ogni sezione è tenuta entro 2-3 righe: sul retro della locandina i testi
     non vengono mai troncati con "…" (27/11). */
  const paragrafoTermico =
    `TERMICHE — Temperature ${tempText}. La nuvola si appoggia a ${termBase}; le termiche restano vive fino a ${termTop}, le più forti ${termOra}. Stima del modello: a terra verifica la forza reale.`;

  const lv = (hpa: string, v: { speed: number | null; direction: number | null }) =>
    v.speed != null ? `${hpa} ${fmt(v.speed)} km/h${v.direction != null ? ` da ${degToCardinal(v.direction)}` : ""}` : `${hpa} N/D`;
  const paragrafoVento =
    `VENTO — Al decollo ${fmt(avgWind)} km/h da ${degToCardinal(avgDir)}, raffiche fino a ${fmt(maxGust)} km/h. In quota: ${lv("850 hPa", w850)} · ${lv("700 hPa", w700)} · ${lv("500 hPa", w500)}.`;

  const rainText = totalRain != null ? `pioggia prevista ${fmt(totalRain, 1)} mm nel periodo` : "pioggia non determinata dal modello";
  const cloudText = avgCloud != null ? `copertura nuvolosa media ${fmt(avgCloud)}% (massimo ${fmt(maxCloud ?? 0)}%)` : "copertura nuvolosa N/D";
  const freezeText = avgFreeze != null ? `zero termico a ${fmt(avgFreeze)} m: sopra, l'aria è sotto lo zero — per un parapendio è zona da evitare` : "zero termico N/D";
  const thunderCode = wc.some((v) => v != null && v >= 95);
  const nubiNota = thunderCode
    ? "Il modello prevede temporali in almeno un'ora della giornata: quando le nubi crescono la finestra di volo si chiude — si decolla prima e si stacca in tempo."
    : maxCape != null && maxCape >= 500
      ? "Energia convettiva da tenere d'occhio: le nubi possono crescere dopo mezzogiorno, radar aperto sul telefono."
      : "Nessun temporale previsto dal modello: restano da controllare nubi e orizzonte a occhio nudo.";
  const paragrafoInstabilita =
    `NUVOLI E PIOGGIA — ${rainText}; ${cloudText}. ${nubiNota} ${freezeText}.`;

  const paragrafoStrategia =
    `COME LEGGERE IL WINDGRAM — Barbe = vento (più lunga, più forte); fondo viola/blu = aria stabile, giallo/rosso = termiche attive; retinatura blu = pioggia. Nubi in crescita? Stacca.`;

  const dangers: string[] = [];
  if (thunderCode) dangers.push("temporale previsto in almeno un'ora della giornata");
  if (totalRain != null && totalRain > 0.3) dangers.push(`pioggia prevista: ${fmt(totalRain, 1)} mm nel periodo`);
  if (maxGust != null && maxGust >= 35) dangers.push(`raffiche fino a ${fmt(maxGust)} km/h al decollo: sopra questa soglia il volo diventa difficile`);
  if (w500.speed != null && w500.speed >= 40) dangers.push(`vento forte in quota (${fmt(w500.speed)} km/h): turbolenza probabile alle quote alte`);
  if (maxCape != null && maxCape >= 1000) dangers.push(`energia per temporali elevata (CAPE ${fmt(maxCape)} J/kg): le nubi potranno crescere in fretta`);
  if (dangers.length === 0) dangers.push("nessun segnale di pericolo sopra le soglie: resta da verificare vento e nubi sul posto");

  // L'indice misura solo la completezza dei dati, non la qualità o sicurezza del volo.
  const variables: Array<Array<number | null>> = [t, td, w, d, g, p, cc, cp, lis, cins, fr];
  const total = variables.reduce((n, arr) => n + arr.length, 0);
  const present = variables.reduce((n, arr) => n + arr.filter((v) => v != null && Number.isFinite(v)).length, 0);
  const score = total > 0 ? Math.max(1, Math.min(10, Math.round((present / total) * 10))) : 1;

  const weekdays = ["DOMENICA", "LUNEDÌ", "MARTEDÌ", "MERCOLEDÌ", "GIOVEDÌ", "VENERDÌ", "SABATO"];
  const months = ["GENNAIO", "FEBBRAIO", "MARZO", "APRILE", "MAGGIO", "GIUGNO", "LUGLIO", "AGOSTO", "SETTEMBRE", "OTTOBRE", "NOVEMBRE", "DICEMBRE"];
  const titolo = `REPORT WINDGRAM ${siteName.toUpperCase()} – ${weekdays[dateObj.getDay()]} ${dateObj.getDate()} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
  const segnaliPericolo = dangers.join("; ") + ".";
  const giudizioFinale =
    `CONCLUSIONE — Dati ${score}/10. ${
      thunderCode || (maxCape != null && maxCape >= 500)
        ? "Giornata da volare con orecchie aperte: radar d'occhio, rientro in anticipo."
        : totalRain != null && totalRain > 0.5
          ? "Si volano le ore asciutte; quelle di pioggia le resti a guardare."
          : "Vento e termiche nei limiti: occhio alle raffiche del tardo pomeriggio."
    }`;
  const testoCompleto = `${titolo}

${paragrafoTermico}

${paragrafoVento}

${paragrafoInstabilita}

${paragrafoStrategia}

Segnali da verificare: ${segnaliPericolo}

${giudizioFinale}`;

  return { titolo, paragrafoTermico, paragrafoVento, paragrafoInstabilita, paragrafoStrategia, segnaliPericolo, giudizioFinale, score, testoCompleto };
}
