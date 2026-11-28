import type { MeteoCurrent, MeteoHourly } from "@/services/openMeteoService";

export interface ForecastProbabilitySet {
  thermal: number;
  wind: number;
  rain: number;
  storm: number;
  cloud: number;
  flyable: number;
}

export interface ForecastAnalysis {
  report: string;
  verdictLabel: string;
  verdictScore: number;
  scoreText: string;
  probabilities: ForecastProbabilitySet;
  params: {
    thermals: string;
    cloudBase: string;
    maxAltitude: string;
    zeroIsotherm: string;
    visibility: string;
    rain: string;
    storm: string;
  };
  windows: {
    morning: string;
    midday: string;
    afternoon: string;
    evening: string;
  };
  semaforo: "GO" | "ATTENZIONE" | "NO GO";
}

export interface ReportBreve {
  verdetto: string;
  motivo: string;
  attenzione: string;
  azione: string;
}

/* VERDETTO BINARIO (richiesta del proprietario, 29/11): «o si può volare
   oppure non si può volare». Una sola soglia condivisa da tutta la pagina:
   la Sintesi Pilota e il manifestino non possono mai dirsi cose diverse. */
export const SOGLIA_VOLABILE = 65;

export function puoVolare(flyable: number): boolean {
  return flyable >= SOGLIA_VOLABILE;
}

/** Sintesi in 4 righe per l'utente finale (revisione critica 23/11, punto 3):
 *  VERDETTO / MOTIVO / ATTENZIONE / AZIONE CONSIGLIATA — frasi di pilota,
 *  niente periodoni da rapporto automatico.
 *  29/11: il verdetto è BINARIO (SI/NON SI PUÒ VOLARE) e ogni testo citato
 *  compare solo se i numeri lo giustificano (niente temporali citati con
 *  probabilità zero, niente «col caldo» in una giornata d'inverno). */
export function generaReportBreve(a: ForecastAnalysis): ReportBreve {
  const p = a.probabilities;
  const vola = puoVolare(p.flyable);
  const verdetto = vola ? "SI PUÒ VOLARE" : "NON SI PUÒ VOLARE";

  let motivo: string;
  if (p.storm >= 40) motivo = `Rischio temporali di pomeriggio (${p.storm}%): le nubi in crescita chiudono la finestra di volo.`;
  else if (p.rain >= 55) motivo = `Pioggia probabile (${p.rain}%): nubi piatte che tolgono l'aria che sale.`;
  else if (p.wind < 50) motivo = "Vento forte o irregolare sul decollo: difficile stare in volo.";
  else if (vola && p.thermal >= 60 && p.wind >= 60) motivo = "Termiche buone e vento gestibile sul decollo: giornata da volare.";
  else if (vola) motivo = "Condizioni sufficienti per volare: vela pronta e verifica a terra.";
  else motivo = "Condizioni sotto la soglia di sicurezza: oggi si resta a terra.";

  let attenzione: string;
  if (p.storm >= 40) attenzione = "Controlla il radar prima di ogni apertura e stacca presto.";
  else if (p.rain >= 45) attenzione = "Rovesci possibili: controlla il radar e stacca prima della pioggia.";
  else if (p.wind < 65) attenzione = "Raffiche possibili in aumento: verifica tutto a terra prima di aprire.";
  else attenzione = "Nessun allarme: resta attento alle raffiche al rientro.";

  const azione = vola
    ? "Decolla nella finestra migliore e rientra prima del picco di vento."
    : "Resta a terra: meglio rimandare che rischiarla.";

  return { verdetto, motivo, attenzione, azione };
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const avg = (items: Array<number | null | undefined>) => {
  const valid = items.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (!valid.length) return 0;
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
};

const maxValue = (items: Array<number | null | undefined>) => {
  const valid = items.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  return valid.length ? Math.max(...valid) : 0;
};

const minValue = (items: Array<number | null | undefined>) => {
  const valid = items.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  return valid.length ? Math.min(...valid) : 0;
};

function toItalianDirection(deg: number | null | undefined): string {
  if (deg == null || Number.isNaN(deg)) return "variabile";
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round(((deg % 360) / 45)) % 8;
  return directions[index];
}

export function generateForecast(
  siteName: string,
  current: MeteoCurrent | null,
  hourly: MeteoHourly[],
  _daily: Array<{ tempMax?: number | null; tempMin?: number | null; weatherCode?: number | null; precipitationProbabilityMax?: number | null; precipitationSum?: number | null }>,
): ForecastAnalysis {
  const timeWindow = hourly.filter((item) => item.time instanceof Date && item.time.getHours() >= 9 && item.time.getHours() <= 18);
  const dayTemps = timeWindow.map((item) => item.temperature ?? current?.temperature ?? null);
  const humidity = timeWindow.map((item) => item.humidity ?? current?.humidity ?? null);
  const cloudCover = timeWindow.map((item) => item.cloudCover ?? current?.cloudCover ?? null);
  const precipProb = timeWindow.map((item) => item.precipitationProbability ?? null);
  const windSpeeds = timeWindow.map((item) => item.windSpeed ?? current?.windSpeed ?? null);
  const gusts = timeWindow.map((item) => item.windGusts ?? current?.windGusts ?? null);
  const capeSeries = timeWindow.map((item) => item.cape ?? null);
  const liftedSeries = timeWindow.map((item) => item.liftedIndex ?? null);
  const visibilitySeries = timeWindow.map((item) => item.visibility ?? current?.visibility ?? null);
  const tempAvg = avg(dayTemps);
  const humidityAvg = avg(humidity);
  const cloudAvg = avg(cloudCover);
  const windAvg = avg(windSpeeds);
  const gustAvg = avg(gusts);
  const capeAvg = avg(capeSeries);
  const minLifted = minValue(liftedSeries);
  const maxVisibility = maxValue(visibilitySeries);
  const rainChance = maxValue(precipProb);

  const thermalProbability = clamp(
    Math.round((tempAvg >= 18 ? 42 : 18) + (capeAvg > 150 ? 18 : capeAvg / 15) - (cloudAvg > 60 ? 18 : 0) + (humidityAvg < 60 ? 12 : 0)),
    5,
    97,
  );

  const favorableWindProbability = clamp(
    Math.round(60 + (windAvg >= 12 && windAvg <= 25 ? 25 : 0) + (gustAvg <= 30 ? 12 : 0) - (windAvg > 28 ? 25 : 0) - (Math.abs((current?.windDir ?? 180) - 180) > 90 ? 10 : 0)),
    8,
    96,
  );

  const rainProbability = clamp(Math.round(rainChance + (cloudAvg > 70 ? 18 : 0)), 0, 95);
  const stormProbability = clamp(Math.round((capeAvg > 250 ? 34 : capeAvg / 12) + (minLifted < -2 ? 20 : 0) + (rainChance > 50 ? 18 : 0)), 0, 92);
  const cloudProbability = clamp(Math.round(cloudAvg + (rainChance > 45 ? 15 : 0)), 0, 96);
  const flyableProbability = clamp(
    Math.round(
      thermalProbability * 0.29 +
        favorableWindProbability * 0.27 +
        (100 - rainProbability) * 0.18 +
        (100 - stormProbability) * 0.17 +
        (100 - cloudProbability) * 0.09,
    ),
    0,
    100,
  );

  const score = flyableProbability >= 80 ? 8 + Math.round((flyableProbability - 80) / 10) : Math.round(flyableProbability / 10);
  const roundedScore = clamp(score, 0, 10);

  const verdictLabel = roundedScore >= 8 ? "10/10" : roundedScore >= 7 ? "8/10" : roundedScore >= 6 ? "7/10" : roundedScore >= 5 ? "6/10" : roundedScore >= 4 ? "5/10" : roundedScore >= 3 ? "4/10" : roundedScore >= 2 ? "3/10" : roundedScore >= 1 ? "2/10" : "NO GO";
  const semaforo: "GO" | "ATTENZIONE" | "NO GO" = roundedScore >= 7 ? "GO" : roundedScore >= 4 ? "ATTENZIONE" : "NO GO";

  const thermalsText =
    thermalProbability >= 75
      ? "termiche regolari e sostenute"
      : thermalProbability >= 50
        ? "termiche discrete ma non sempre continue"
        : "termiche deboli o frammentate";

  const cloudBase = `${Math.max(700, 1000 + (cloudAvg > 50 ? -100 : 0) + Math.round((20 - tempAvg) * 18))} m`;
  const maxAltitude = `${Math.min(4200, Math.max(1800, Math.round(2200 + tempAvg * 55 + capeAvg * 0.8))) } m`;
  const zeroIsotherm = `${Math.max(1500, Math.round(2200 + (tempAvg - 18) * 120))} m`;
  const visibilityText = `${Math.round(Math.max(5, maxVisibility || 15))} km`;
  const rainText = `${rainProbability}%`;
  const stormText = `${stormProbability}%`;

  /* Testo del report in italiano semplice da pilota (27/11): frasi corte,
     terminologia dei siti di previsioni per il volo libero, e ogni numero
     citato è lo stesso che la card mostra (coerenza dati/testo). */
  const maxGustVolo = maxValue(gusts);
  const statoGiornata =
    flyableProbability >= 70 ? "è una buona giornata per il volo"
    : flyableProbability >= 45 ? "è una giornata da volare con occhio: si decide a terra"
    : "non è una giornata da volo";
  const statoTermiche =
    thermalProbability >= 75 ? "dopo mezzogiorno le termiche si attivano bene: aria che sale sui versanti soleggiati"
    : thermalProbability >= 50 ? "le termiche arrivano a intermittenza: si sale dove il sole scalda, poi si scende"
    : "le termiche sono deboli: si resta bassi, vicino al decollo";
  const statoVento =
    favorableWindProbability >= 70
      ? `il vento è gestibile: media ${Math.round(windAvg)} km/h, raffiche fino a ${Math.round(maxGustVolo)} km/h`
      : favorableWindProbability >= 50
        ? `vento da sorvegliare: media ${Math.round(windAvg)} km/h, raffiche fino a ${Math.round(maxGustVolo)} km/h`
        : `vento forte per un decollo a parapendio: raffiche fino a ${Math.round(maxGustVolo)} km/h`;
  const statoRischi =
    stormProbability >= 40 ? `rischio di temporali alto (${stormProbability}%): se si vola, si vola la mattina e si stacca presto`
    : stormProbability >= 15 ? `occhio alle nubi in crescita dopo mezzogiorno (temporali ${stormProbability}%)`
    : rainProbability >= 45 ? `pioggia probabile (${rainProbability}%): le finestre di volo restano corte`
    : "niente pioggia né temporali in vista: giornata asciutta";
  const consiglio =
    semaforo === "GO" ? "Decolla nella finestra migliore e stacca quando le raffiche cominciano a crescere."
    : semaforo === "ATTENZIONE" ? "Verifica a terra vento e nubi prima di ogni apertura e tieni pronto il rientro."
    : "Resta a terra: oggi non vale il rischio.";
  const report = `A ${siteName} la giornata ${statoGiornata}. ${statoTermiche}. ${statoVento}. ${statoRischi}. ${consiglio}`;

  /* Finestre orarie: frasi corte e chiare (vanno usate anche nel messaggio
     WhatsApp: niente periodi tecnici qui). */
  const windows = {
    morning: `Mattina: ${thermalProbability >= 50 ? "primo calore sui versanti, aria che sale debole" : "volo di valle: le termiche non sono ancora attive"}.`,
    midday: `Mezzogiorno: ${thermalProbability >= 60 ? "termiche al massimo, la finestra migliore" : "termiche deboli, volo corto"}${stormProbability >= 15 ? ", occhio alle nubi in crescita" : ""}.`,
    afternoon: `Pomeriggio: ${stormProbability >= 35 ? "rischio temporali: rientro consigliato" : "finestra ancora valida"}${gustAvg >= 30 ? ", raffiche in aumento" : ""}.`,
    evening: "Sera: le termiche spariscono, torna la brezza di valle.",
  };

  return {
    report,
    verdictLabel: verdictLabel === "NO GO" ? "NO GO" : `${verdictLabel}`,
    verdictScore: roundedScore,
    scoreText: semaforo === "GO" ? "Giornata favorevole" : semaforo === "ATTENZIONE" ? "Giornata da monitorare" : "Giornata non consigliata",
    probabilities: {
      thermal: thermalProbability,
      wind: favorableWindProbability,
      rain: rainProbability,
      storm: stormProbability,
      cloud: cloudProbability,
      flyable: flyableProbability,
    },
    params: {
      thermals: thermalsText,
      cloudBase: cloudBase,
      maxAltitude: maxAltitude,
      zeroIsotherm: zeroIsotherm,
      visibility: visibilityText,
      rain: `${rainProbability}%`,
      storm: `${stormProbability}%`,
    },
    windows,
    semaforo,
  };
}

export function generateDetailedReport(
  siteName: string,
  current: MeteoCurrent | null,
  hourly: MeteoHourly[],
  daily: Array<{ tempMax?: number | null; tempMin?: number | null; weatherCode?: number | null; precipitationProbabilityMax?: number | null; precipitationSum?: number | null }>,
) {
  const analysis = generateForecast(siteName, current, hourly, daily);
  return analysis.report;
}

export function getWindDirectionLabel(windDeg: number | null | undefined): string {
  return toItalianDirection(windDeg);
}
