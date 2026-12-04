/**
 * LOCALLANDINA v15 «finestre leggibili» — generatore SINGLE PAGE A4.
 *
 * Replica fedele del template approvato (docs/locandine/locandina.html):
 * sfondo navy con cornice azzurra, hero con montagne, card dati a 4 sezioni
 * (finestra di volo · giornata in numeri · zero termico · dati operativi),
 * windgram + report della giornata, termiche a coni invertiti, scaletta del
 * vento dal decollo a 4000 m, gradi quota per quota, valutazione pilota e
 * meteo ora per ora. Dati REALI del giorno scelto (Open-Meteo verificati
 * dall'agente controllore).
 *
 * Questo modulo è autosufficiente: riusa da PosterGenerator solo le funzioni
 * già esportate (esc · textWidth · wrapText · computeLocandinaData) e i tipi,
 * così il file originale resta intatto.
 */
import { esc, textWidth, wrapText, computeLocandinaData, type LocandinaInput, type LocandinaData } from "@/utils/PosterGenerator";

const PAGE_W = 1080;
const PAGE_H = 1527.43; /* A4 esatto: 210 × 297 mm */
const MONT = "'Montserrat','Helvetica Neue',Arial,sans-serif";
const INTER = "'Inter','Helvetica Neue',Arial,sans-serif";
const CAVEAT = "'Caveat','Segoe Script',cursive";
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
const itNum = (v: number, digits = 1): string => v.toFixed(digits).replace(".", ",");

/* Difensivo: alcuni campi numerici del sounding arrivano come array per-ora
   (windAtAltitudeFromSounding espone temps[] anche dove WindRow.temp dichiara
   number | null — il vecchio template non usava quel campo e il bug non
   esplodeva). Normalizzo numero / array / stringa formattata → numero. */
const numOr = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (Array.isArray(v)) {
    const xs = v.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
    return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
  }
  if (typeof v === "string") {
    const n = Number(v.replace(",", ".").replace(/[^0-9.+-]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};
function dirName(deg: number | null | undefined): string {
  if (deg == null || Number.isNaN(deg)) return "Var";
  return ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(((deg % 360) / 45)) % 8];
}
function fitSize(text: string, weight: number, family: string, start: number, min: number, maxWidth: number): number {
  let s = start;
  while (s > min && textWidth(text, weight, s, family) > maxWidth) s -= 2;
  return s;
}
function windgramSpeedColor(speed: number): string {
  if (speed <= 4) return "#0284c7";
  if (speed <= 8) return "#0d9488";
  if (speed <= 13) return "#16a34a";
  if (speed <= 18) return "#65a30d";
  if (speed <= 24) return "#eab308";
  if (speed <= 30) return "#f97316";
  if (speed <= 42) return "#dc2626";
  if (speed <= 58) return "#991b1b";
  return "#86198f";
}

/* ------------------------------------------------------------------ */
/* LOCALLANDINA v15 «finestre leggibili» — SINGLE PAGE A4             */
/* Replica fedele del template approvato (docs/locandine/locandina.html):
   sfondo navy, hero con montagne, card dati a 4 sezioni, windgram +
   report della giornata, termiche a coni, scalette vento/temperature,
   valutazione pilota, meteo ora per ora. Dati reali del giorno scelto. */
/* ------------------------------------------------------------------ */

const BARLOW = "'Barlow Condensed','Arial Narrow',Arial,sans-serif";
const VC = {
  bg: "#04101F",
  navy: "#0E2A47",
  navy2: "#16395F",
  border: "#B9CFE4",
  icon: "#2B6CA3",
  accent: "#1B6FB8",
  accentBright: "#4FC3F7",
  orange: "#D97A2B",
  text: "#0B1220",
  muted: "#32435A",
  ok: "#2E7D5B",
  warn: "#A8842E",
  red: "#C0392B",
  frame: "#2D7AB3",
  winBorder: "#B9CFE4",
  cardBorder: "#C9D8E8",
  track: "#D3E2EF",
};

/* gradienti della barra ΔT/100 m e della scala vento (identici al template) */
const DT_PAIRS: Array<[string, number]> = [
  ["#7C5CF6", 0], ["#5D7CF7", 17], ["#409CF8", 27], ["#2DC7EA", 37], ["#2DD1BB", 47],
  ["#60C86E", 57], ["#A4D64E", 67], ["#F0C83C", 77], ["#F49634", 87], ["#EC5252", 100],
];
const WIND_PAIRS: Array<[string, number]> = [
  ["rgb(246,237,152)", 0], ["rgb(122,193,104)", 9], ["rgb(250,206,88)", 17], ["rgb(243,146,58)", 26],
  ["rgb(224,88,45)", 35], ["rgb(206,52,55)", 48], ["rgb(152,42,108)", 65], ["rgb(90,18,122)", 100],
];
/* gradiente termiche (giallo chiaro → rosso fuoco) */
const THERM_PAIRS: Array<[string, number]> = [
  ["rgb(255,243,196)", 0], ["rgb(250,219,120)", 25], ["rgb(243,166,63)", 50], ["rgb(229,110,50)", 75], ["rgb(211,57,43)", 100],
];

/** temperatura → colore chip (scala del template: caldo arancio → freddo blu) */
function tempChipColor(t: number): string {
  if (t >= 22) return "#C0392B";
  if (t >= 15) return "#D97A2B";
  if (t >= 8) return "#C99A44";
  if (t >= 2) return "#A0A060";
  if (t >= -3) return "#6FA0C4";
  return "#2B6CA3";
}

/** piccole icone in stile Material (tracce a mano, 24×24 scalate) */
function mi(name: string, x: number, y: number, size: number, color: string): string {
  const s = size / 24;
  const g = (inner: string) => `<g transform="translate(${x},${y}) scale(${s.toFixed(3)})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  switch (name) {
    case "description":
      return g(`<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/><path d="M9 13h8M9 17h8"/>`);
    case "grid_on":
      return g(`<rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>`);
    case "whatshot":
      return g(`<path d="M12 2c1 4-4 5.5-4 10a4.5 4.5 0 0 0 9 0c0-2-.8-3.5-2-5-.5 1.6-1.6 2.4-2.6 2.6C13.6 7 13.6 4 12 2z"/>`);
    case "air":
      return g(`<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 14h15a3 3 0 1 1-3 3"/><path d="M3 11h8"/>`);
    case "person":
      return g(`<circle cx="12" cy="7.5" r="4"/><path d="M4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5"/>`);
    case "calendar_month":
      return g(`<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="8" cy="14" r="1.4" fill="${color}" stroke="none"/><circle cx="13" cy="14" r="1.4" fill="${color}" stroke="none"/>`);
    case "fact_check":
      return g(`<path d="M4 5h9M4 9h9M4 13h7"/><path d="M14 16l2.4 2.4L21 13.6"/>`);
    case "wb_twilight":
      return g(`<path d="M6 16a6 6 0 0 1 12 0"/><path d="M12 4v4M5 8l2.5 2.5M19 8l-2.5 2.5"/><path d="M2 19h20"/>`);
    case "nights_stay":
      return g(`<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/><path d="M15 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="${color}" stroke="none"/>`);
    case "water_drop":
      return g(`<path d="M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3z"/>`);
    case "flight_takeoff":
      return g(`<path d="M2 19h20"/><path d="M3 14l6-2 7-7 3 1-5 7 5.5 2 2.5-1.5 2 1-4 3-16.5-2z"/>`);
    case "speed":
      return g(`<path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 14l4.5-5"/><circle cx="12" cy="14" r="1.6" fill="${color}" stroke="none"/>`);
    case "wb_sunny":
      return g(`<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>`);
    case "device_thermostat":
      return g(`<path d="M10 4a2 2 0 0 1 4 0v9a4.5 4.5 0 1 1-4 0z"/><circle cx="12" cy="16.5" r="2" fill="${color}" stroke="none"/>`);
    case "thunderstorm":
      return g(`<path d="M7 15a4.5 4.5 0 1 1 .8-8.9 5.5 5.5 0 0 1 10.6 1.6A3.8 3.8 0 0 1 17.5 15z"/><path d="M12 16l-2.5 4h3L11 23"/>`);
    case "ac_unit":
      return g(`<path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/>`);
    case "schedule":
      return g(`<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.5 2.5"/>`);
    case "terrain":
      return g(`<path d="M3 20L10 6l4 7 3-4 5 11z"/><path d="M10 6l2.2 3.8L10 12l-2-2z" fill="${color}" stroke="none"/>`);
    case "wb_cloudy":
      return g(`<path d="M7 18a4.5 4.5 0 1 1 .8-8.9 5.5 5.5 0 0 1 10.6 1.6A3.8 3.8 0 0 1 17.5 18z"/>`);
    default:
      return g(`<circle cx="12" cy="12" r="7"/>`);
  }
}

/** nuvoletta piccola colorata (per la striscia ora per ora) */
function miniCloud(cx: number, cy: number, s: number, fill: string, stroke = "none"): string {
  return `<g transform="translate(${cx - 15 * s},${cy - 10 * s}) scale(${s.toFixed(3)})">
    <path d="M15 30 a10 10 0 0 1 1.5-19.8 A13 13 0 0 1 44 6.6 A9.5 9.5 0 0 1 52 24 a8 8 0 0 1-4 7 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>
  </g>`;
}

/** mezzosole all'orizzonte (alba/tramonto) e luna (sera) per la striscia */
function miniTwilight(cx: number, cy: number, s: number, color: string): string {
  return `<g transform="translate(${cx},${cy}) scale(${s.toFixed(3)})" stroke="${color}" stroke-width="2.4" fill="none" stroke-linecap="round">
    <path d="M-7 3 a7 7 0 0 1 14 0"/><path d="M0 -9v3M-9 -6l2.2 2.2M9 -6l-2.2 2.2"/><path d="M-11 6h22"/>
  </g>`;
}
function miniMoon(cx: number, cy: number, s: number, color: string): string {
  return `<g transform="translate(${cx},${cy}) scale(${s.toFixed(3)})">
    <path d="M4 -8 A9 9 0 1 0 9 5 A7.2 7.2 0 0 1 4 -8 Z" fill="${color}"/>
  </g>`;
}

export function buildLocandinaV15SVG(a: V15Assets): { svg: string; width: number; height: number } {
  const d = a.data;
  const out: string[] = [];
  const W = PAGE_W;
  const H = PAGE_H;
  const hasBarlow = !!(a.fonts && a.fonts.barlow800);
  const BIG = hasBarlow ? BARLOW : MONT;

  /* sfondo navy + cornice azzurra del template */
  out.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#v15bg)"/>`);
  out.push(`<rect x="3" y="3" width="${W - 6}" height="${H - 6}" fill="none" stroke="${VC.frame}" stroke-width="6"/>`);

  /* ─────────────── helper di layout ─────────────── */
  const winShadow = `<filter id="v15win" x="-15%" y="-15%" width="130%" height="130%"><feDropShadow dx="0" dy="1.5" stdDeviation="2.6" flood-color="rgba(14,42,71,0.18)"/></filter>`;
  /** finestra bianca con intestazione (icona + titolo rosso + linea) */
  const v15Win = (x: number, y: number, w: number, h: number, icon: string, title: string, pill?: string): number => {
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#FFFFFF" stroke="${VC.winBorder}" filter="url(#v15win)"/>`);
    const tSize = fitSize(title.toUpperCase(), 800, MONT, pill ? 14.5 : 17, 10, w - (pill ? 210 : 90));
    out.push(mi(icon, x + 11, y + 9, 15.3, VC.icon));
    out.push(`<text x="${x + 32}" y="${y + 21}" font-family="${MONT}" font-weight="800" font-size="${tSize}" letter-spacing="0.6" fill="${VC.red}">${esc(title.toUpperCase())}</text>`);
    out.push(`<line x1="${x + 38 + textWidth(title.toUpperCase(), 800, tSize, MONT)}" y1="${y + 16}" x2="${x + w - (pill ? pillW(title) : 14)}" y2="${y + 16}" stroke="${VC.border}" stroke-width="1"/>`);
    if (pill) {
      const pw = textWidth(pill, 800, 10.4, INTER) + 18;
      out.push(`<rect x="${x + w - pw - 10}" y="${y + 8}" width="${pw}" height="17" rx="8.5" fill="#E3EFF9"/>`);
      out.push(`<text x="${x + w - 10 - pw / 2}" y="${y + 20}" text-anchor="middle" font-family="${INTER}" font-weight="800" font-size="10.4" letter-spacing="1" fill="${VC.accent}">${esc(pill)}</text>`);
    }
    return y + 30; /* Y di inizio contenuto */
  };
  const pillW = (t: string) => textWidth(t, 800, 10.4, INTER) + 18;
  /** barra + tacche della scala colorata */
  const v15Scale = (x: number, y: number, w: number, gradId: string, ticks: string[], left: string, right: string) => {
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="8" rx="4" fill="url(#${gradId})" stroke="#94A3B8" stroke-width="1"/>`);
    const step = w / (ticks.length - 1);
    ticks.forEach((t, i) => {
      out.push(`<text x="${(x + i * step).toFixed(1)}" y="${y + 19}" text-anchor="${i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"}" font-family="${INTER}" font-weight="700" font-size="9.2" fill="${VC.muted}">${esc(t)}</text>`);
    });
    out.push(`<text x="${x}" y="${y + 31}" font-family="${INTER}" font-weight="800" font-size="9.6" fill="#B8860B">${esc(left)}</text>`);
    out.push(`<text x="${x + w}" y="${y + 31}" text-anchor="end" font-family="${INTER}" font-weight="800" font-size="9.6" fill="${VC.red}">${esc(right)}</text>`);
  };
  /** riga scaletta: con tchip (gradi) → [quota][chip][desc] · senza → [quota][barra][testo] */
  const v15Lvl = (x: number, y: number, w: number, q: string, barW: number, barColor: string, s: string, tchip?: { text: string; color: string }, desc?: string) => {
    if (tchip) {
      out.push(`<text x="${x}" y="${y + 9}" font-family="${INTER}" font-weight="800" font-size="12.4" fill="${VC.text}">${esc(q)}</text>`);
      out.push(`<rect x="${x + 112}" y="${y - 2}" width="58" height="21" rx="6" fill="${tchip.color}"/>`);
      out.push(`<text x="${x + 141}" y="${y + 13}" text-anchor="middle" font-family="${BIG}" font-weight="700" font-size="15.5" fill="#FFFFFF">${esc(tchip.text)}</text>`);
      if (desc) out.push(`<text x="${x + 178}" y="${y + 9}" font-family="${INTER}" font-weight="600" font-size="10.6" fill="${VC.muted}">${esc(desc)}</text>`);
    } else {
      const barX = x + 96 + 6;
      const barWpx = w - 96 - 6 - 122 - 6;
      out.push(`<text x="${x}" y="${y + 9}" font-family="${INTER}" font-weight="800" font-size="11.5" fill="${VC.text}">${esc(q)}</text>`);
      out.push(`<rect x="${barX}" y="${y + 2}" width="${barWpx}" height="7" rx="3.5" fill="${VC.track}"/>`);
      out.push(`<rect x="${barX}" y="${y + 2}" width="${Math.max(3, barWpx * clamp(barW, 0, 1)).toFixed(1)}" height="7" rx="3.5" fill="${barColor}"/>`);
      out.push(`<text x="${x + w}" y="${y + 9.5}" text-anchor="end" font-family="${INTER}" font-weight="700" font-size="10.8" fill="${VC.navy}">${esc(s)}</text>`);
    }
    out.push(`<line x1="${x}" y1="${y + 16}" x2="${x + w}" y2="${y + 16}" stroke="${VC.border}" stroke-width="0.8"/>`);
  };

  /* ─────────────── HERO (104 px) ─────────────── */
  const CAVEAT = "'Caveat','Segoe Script',cursive";
  const HX = 40;
  out.push(`<rect x="6" y="6" width="${W - 12}" height="104" fill="url(#v15hero)"/>`);
  /* montagne in fondo all'hero */
  out.push(`<g clip-path="url(#v15heroClip)">
    <path d="M0 110 L0 94 L150 68 L260 90 L380 62 L470 86 L590 72 L720 92 L840 66 L950 84 L1080 74 L1080 110 Z" fill="#0A2C52"/>
    <path d="M0 110 L0 102 L180 86 L300 100 L420 82 L560 98 L700 86 L860 100 L1000 88 L1080 96 L1080 110 Z" fill="#081F3A"/>
    <path d="M0 98 L150 68 L260 90 L380 62 L470 86 L590 72 L720 92 L840 66 L950 84 L1080 74" stroke="rgba(255,255,255,0.38)" stroke-width="1.3" fill="none"/>
  </g>`);
  out.push(`<g transform="rotate(-3 ${W - 46} 26)"><text x="${W - 46}" y="30" text-anchor="end" font-family="${CAVEAT}" font-weight="700" font-size="24" fill="rgba(255,255,255,0.92)">Stessa passione, stesso cielo</text></g>`);
  out.push(`<text x="${HX}" y="26" font-family="${INTER}" font-weight="700" font-size="11.4" letter-spacing="3.5" fill="${VC.accentBright}">BOLLETTINO METEO · VOLO LIBERO</text>`);
  const h1Site = d.siteName.toUpperCase();
  const h1Prov = d.province ? ` (${esc(d.province.toUpperCase())})` : "";
  const h1Size = fitSize(h1Site, 800, BIG, 56, 26, 820 - textWidth(h1Prov, 700, 23, BIG));
  out.push(`<text x="${HX}" y="82" font-family="${BIG}" font-weight="800" font-size="${h1Size}" letter-spacing="1.2" fill="#FFFFFF" filter="url(#txtShadow)">${esc(h1Site)}<tspan font-size="23" font-weight="700" fill="rgba(255,255,255,0.85)" letter-spacing="2" dy="-14">${h1Prov}</tspan></text>`);
  out.push(`<text x="${HX}" y="97" font-family="${INTER}" font-weight="500" font-size="13.5" fill="rgba(255,255,255,0.95)"><tspan font-weight="800">${esc(d.dateLong)}</tspan> — previsioni e dati per piloti di parapendio</text>`);
  const heroSub = d.ariaPlain || d.summary;
  const heroSubLines = wrapText(heroSub, 600, 11.2, INTER, 560).slice(0, 1);
  out.push(`<text x="${HX}" y="110" font-family="${INTER}" font-weight="500" font-size="11.2" fill="rgba(255,255,255,0.78)">${esc(heroSubLines[0] ?? "")}</text>`);
  const chipTxt = `Decollo ${Math.round(d.elevation)} m${d.province ? ` · ${d.province}` : ""}`;
  const chipW = textWidth(chipTxt, 700, 13.1, INTER) + 34;
  out.push(`<rect x="${W - 40 - chipW}" y="72" width="${chipW}" height="26" rx="13" fill="rgba(9,28,50,0.45)" stroke="rgba(255,255,255,0.55)" stroke-width="1.5"/>`);
  out.push(mi("terrain", W - 40 - chipW + 9, 77, 14.2, VC.accentBright));
  out.push(`<text x="${W - 40 - chipW + 27}" y="89.5" font-family="${INTER}" font-weight="700" font-size="13.1" fill="#FFFFFF">${esc(chipTxt)}</text>`);

  /* ─────────────── DATI-CARD (4 sezioni) ─────────────── */
  const DC_Y = 118;
  const DC_H = 118;
  const DC_X = 20;
  const DC_W = W - 40;
  out.push(`<rect x="${DC_X}" y="${DC_Y}" width="${DC_W}" height="${DC_H}" rx="14" fill="#FFFFFF" stroke="${VC.frame}" stroke-width="1.5" filter="url(#v15win)"/>`);
  const dcLbl = (x: number, y: number, icon: string, label: string) => {
    out.push(mi(icon, x, y - 11, 15, VC.red));
    out.push(`<text x="${x + 19}" y="${y}" font-family="${MONT}" font-weight="800" font-size="11.5" letter-spacing="0.8" fill="${VC.red}">${esc(label.toUpperCase())}</text>`);
  };
  const dcVal = (x: number, y: number, val: string, sub: string, size = 18.6) => {
    const vSize = fitSize(val, 700, BIG, size, 12, 200);
    out.push(`<text x="${x}" y="${y}" font-family="${BIG}" font-weight="700" font-size="${vSize}" fill="${VC.navy}">${esc(val)}</text>`);
    if (sub) out.push(`<text x="${x}" y="${y + 13}" font-family="${INTER}" font-weight="600" font-size="9.6" fill="${VC.muted}">${esc(sub)}</text>`);
  };
  /* sezione 1 · Finestra di volo (23%) */
  const finW = DC_W * 0.23;
  dcLbl(DC_X + 11, DC_Y + 20, "schedule", "Finestra di volo");
  out.push(`<text x="${DC_X + 11}" y="${DC_Y + 47}" font-family="${BIG}" font-weight="800" font-size="29.5" fill="${VC.navy}">${esc(d.finestra)}</text>`);
  const finNote = `Ore migliori per il volo secondo il modello · ${d.finestraQuota}`;
  wrapText(finNote, 600, 9.9, INTER, finW - 26).slice(0, 2).forEach((ln, i) => {
    out.push(`<text x="${DC_X + 11}" y="${DC_Y + 60 + i * 11.5}" font-family="${INTER}" font-weight="600" font-size="9.9" fill="${VC.muted}">${esc(ln)}</text>`);
  });
  const affM = `${d.probabilities.flyable}%`;
  const affA = d.affidabilita.match(/\d+/) ? d.affidabilita.match(/\d+/)![0] + "%" : affM;
  out.push(`<text x="${DC_X + 11}" y="${DC_Y + 96}" font-family="${BIG}" font-weight="800" font-size="20.7" fill="${VC.accent}">${esc(affM)}</text>`);
  out.push(`<text x="${DC_X + 11}" y="${DC_Y + 108}" font-family="${INTER}" font-weight="700" font-size="9.3" letter-spacing="0.8" fill="${VC.text}">MODELLO</text>`);
  out.push(`<text x="${DC_X + 11 + 62}" y="${DC_Y + 96}" font-family="${BIG}" font-weight="800" font-size="20.7" fill="${VC.accent}">${esc(affA)}</text>`);
  out.push(`<text x="${DC_X + 11 + 62}" y="${DC_Y + 108}" font-family="${INTER}" font-weight="700" font-size="9.3" letter-spacing="0.8" fill="${VC.text}">VERIFICA</text>`);
  /* sezione 2 · La giornata in numeri */
  const wxX = DC_X + finW + 1;
  const wxW = DC_W * 0.335;
  out.push(`<line x1="${wxX}" y1="${DC_Y + 6}" x2="${wxX}" y2="${DC_Y + DC_H - 6}" stroke="${VC.border}"/>`);
  dcLbl(wxX + 11, DC_Y + 20, "wb_sunny", "La giornata in numeri");
  const stormTxt = d.probabilities.storm < 10 ? "Nessuno" : `${d.probabilities.storm}%`;
  const stormSub = d.probabilities.storm < 10 ? "niente botte" : "possibili botte";
  const gx = wxX + 11;
  const gw = (wxW - 30) / 2;
  dcVal(gx, DC_Y + 44, d.tempRange, `in quota · ${Math.round(d.elevation)} m`);
  dcVal(gx + gw + 8, DC_Y + 44, d.statMax.temp, "massima del giorno");
  dcVal(gx, DC_Y + 76, d.raffiche, "raffiche ore centrali");
  dcVal(gx + gw + 8, DC_Y + 76, stormTxt, stormSub);
  /* sezione 3 · Lo zero termico */
  const zrX = wxX + wxW + 1;
  const zrW = DC_W * 0.205;
  out.push(`<line x1="${zrX}" y1="${DC_Y + 6}" x2="${zrX}" y2="${DC_Y + DC_H - 6}" stroke="${VC.border}"/>`);
  dcLbl(zrX + 11, DC_Y + 20, "ac_unit", "Lo zero termico");
  out.push(`<text x="${zrX + 11}" y="${DC_Y + 44}" font-family="${BIG}" font-weight="800" font-size="20.7" fill="${VC.navy}">≈ ${esc(d.zeroTermico)}</text>`);
  const zrRel = d.profiloZero != null ? (d.profiloZero > d.elevation + 900 ? "sempre sopra le quote di volo" : "vicino alle quote di volo") : "quota di aria fredda in quota";
  out.push(`<text x="${zrX + 11}" y="${DC_Y + 57}" font-family="${INTER}" font-weight="600" font-size="9.6" fill="${VC.text}">${esc(zrRel)}</text>`);
  const lapRate = d.profilo.length >= 2
    ? ((d.profilo[0].t - d.profilo[d.profilo.length - 1].t) / Math.max(1, d.profilo[d.profilo.length - 1].alt - d.profilo[0].alt)) * 100
    : 0.65;
  const mini = (y: number, k: string, v: string) => {
    out.push(`<text x="${zrX + 11}" y="${y}" font-family="${INTER}" font-weight="600" font-size="10.2" fill="${VC.text}">${esc(k)}</text>`);
    out.push(`<text x="${zrX + zrW - 11}" y="${y}" text-anchor="end" font-family="${INTER}" font-weight="800" font-size="10.2" fill="${VC.navy}">${esc(v)}</text>`);
  };
  mini(DC_Y + 76, "Ogni 100 m che sali", `−${itNum(Math.abs(lapRate), 1)} °C`);
  mini(DC_Y + 90, "Al decollo", d.statPartenza.temp);
  mini(DC_Y + 104, "Base cumuli", d.cumuliBase);
  /* sezione 4 · Dati operativi */
  const opX = zrX + zrW + 1;
  const opW = DC_W - (opX - DC_X);
  out.push(`<line x1="${opX}" y1="${DC_Y + 6}" x2="${opX}" y2="${DC_Y + DC_H - 6}" stroke="${VC.border}"/>`);
  dcLbl(opX + 11, DC_Y + 20, "fact_check", "Dati operativi");
  const op = (cx: number, cy: number, icon: string, lbl: string, val: string) => {
    out.push(mi(icon, cx, cy - 10, 12.5, VC.accent));
    out.push(`<text x="${cx + 16}" y="${cy}" font-family="${INTER}" font-weight="800" font-size="9.4" letter-spacing="0.5" fill="${VC.text}">${esc(lbl.toUpperCase())}</text>`);
    out.push(`<text x="${cx + 16}" y="${cy + 14}" font-family="${BIG}" font-weight="700" font-size="16.5" fill="${VC.navy}">${esc(val)}</text>`);
  };
  const opColW = (opW - 22) / 2;
  op(opX + 11, DC_Y + 42, "wb_twilight", "Alba", d.alba);
  op(opX + 11 + opColW, DC_Y + 42, "nights_stay", "Tramonto", d.tramonto);
  op(opX + 11, DC_Y + 72, "speed", "Pressione", d.qnh);
  op(opX + 11 + opColW, DC_Y + 72, "water_drop", "Umidità", d.umidita);
  op(opX + 11, DC_Y + 102, "wb_sunny", "UV max", d.uv);
  op(opX + 11 + opColW, DC_Y + 102, "flight_takeoff", "Decollo", `${Math.round(d.elevation)} m`);

  /* ─────────────── RIGA 1 · windgram (50%) + il report della giornata (50%) ─────────────── */
  const R1_Y = 246;
  const R1_H = 468;
  const wgWinW = 520;
  const repX = 20 + wgWinW + 8;
  const repW = W - 20 - repX;
  /* ---- finestra windgram ---- */
  let wgY = v15Win(20, R1_Y, wgWinW, R1_H, "grid_on", "Windgram — il grafico della giornata", "COME SI LEGGE →");
  const panX = 20 + 10;
  const panW = wgWinW - 20;
  out.push(`<rect x="${panX}" y="${wgY}" width="${panW}" height="${R1_H - (wgY - R1_Y) - 44}" rx="16" fill="#F1F5F9" stroke="#CBD5E1"/>`);
  /* testata del pannello */
  const headDate = d.dateShort.toLowerCase().replace(" 2026", "");
  const headTitle = d.siteName.toUpperCase();
  const headTitleSize = fitSize(headTitle, 900, INTER, 14.6, 10, panW - 24 - 250);
  out.push(`<text x="${panX + 12}" y="${wgY + 17}" font-family="${INTER}" font-weight="900" font-size="${headTitleSize}" fill="#0F172A">${esc(headTitle)} · <tspan fill="#0369A1" font-weight="600">${esc(headDate)}</tspan></text>`);
  out.push(`<text x="${panX + 12}" y="${wgY + 30}" font-family="${INTER}" font-weight="600" font-size="10" fill="#475569">Windgram · Decollo ${Math.round(d.elevation)} m · Open-Meteo</text>`);
  const badge = (bx: number, txt: string, bgc: string, fg: string, bdc: string) => {
    const bw = textWidth(txt, 700, 9.9, INTER) + 16;
    const x0 = bx - bw;
    out.push(`<rect x="${x0}" y="${wgY + 6}" width="${bw}" height="16" rx="8" fill="${bgc}" stroke="${bdc}" stroke-width="1"/>`);
    out.push(`<text x="${x0 + bw / 2}" y="${wgY + 17.5}" text-anchor="middle" font-family="${INTER}" font-weight="700" font-size="9.9" fill="${fg}">${esc(txt)}</text>`);
    return x0 - 6;
  };
  let bx = panX + panW - 12;
  bx = badge(bx, "Previsione del modello", "#D1FAE5", "#065F46", "#6EE7B7");
  badge(bx, "Masse d'aria · ΔT/100 m", "#E2E8F0", "#334155", "#CBD5E1");
  /* grafico: la cattura REALE del sito se pronta, altrimenti il pannello ricostruito */
  const wgChartY = wgY + 36;
  const wgChartH = R1_H - (wgChartY - R1_Y) - 74;
  if (a.windgramImage) {
    const imgW = Math.min(panW - 36, (wgChartH * 1200) / 1040);
    const imgH = (imgW * 1040) / 1200;
    out.push(`<image href="${a.windgramImage}" x="${(panX + (panW - imgW) / 2).toFixed(1)}" y="${(wgChartY + (wgChartH - imgH) / 2).toFixed(1)}" width="${imgW.toFixed(1)}" height="${imgH.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`);
  } else {
    /* il grafico del sito non è ancora pronto: pannello in attesa onesto */
    const phX = panX + 6;
    const phY = wgChartY - 4;
    const phW = panW - 12;
    const phH = wgChartH + 8;
    out.push(`<rect x="${phX}" y="${phY}" width="${phW}" height="${phH}" rx="18" fill="rgba(9,17,38,0.97)"/>`);
    out.push(`<text x="${phX + phW / 2}" y="${phY + phH / 2 - 8}" text-anchor="middle" font-family="${INTER}" font-weight="700" font-size="15" fill="rgba(255,255,255,0.85)">Windgram in preparazione…</text>`);
    out.push(`<text x="${phX + phW / 2}" y="${phY + phH / 2 + 12}" text-anchor="middle" font-family="${INTER}" font-weight="600" font-size="11" fill="rgba(255,255,255,0.55)">rilancia «PRODUCI REPORT» tra qualche secondo</text>`);
  }
  /* legenda ΔT */
  const legY = R1_Y + R1_H - 42;
  out.push(`<text x="${panX + 12}" y="${legY}" font-family="${INTER}" font-weight="700" font-size="10.2" fill="#334155">← Stabile / Inversione</text>`);
  out.push(`<text x="${panX + panW / 2}" y="${legY}" text-anchor="middle" font-family="${INTER}" font-weight="800" font-size="10.2" fill="#0F172A">ΔT / 100 m — masse d'aria</text>`);
  out.push(`<text x="${panX + panW - 12}" y="${legY}" text-anchor="end" font-family="${INTER}" font-weight="700" font-size="10.2" fill="#334155">Instabile →</text>`);
  out.push(`<rect x="${panX + 12}" y="${legY + 5}" width="${panW - 24}" height="10" rx="3" fill="url(#v15dtbar)" stroke="#94A3B8" stroke-width="1"/>`);
  ["-0,3", "0,0", "+0,3", "+0,6", "+0,9", "+1,2"].forEach((t, i) => {
    const step = (panW - 24) / 5;
    out.push(`<text x="${(panX + 12 + i * step).toFixed(1)}" y="${legY + 26}" text-anchor="${i === 0 ? "start" : i === 5 ? "end" : "middle"}" font-family="${INTER}" font-weight="700" font-size="9" fill="#475569">${esc(t)}</text>`);
  });
  /* ---- finestra il report della giornata ---- */
  let rpY = v15Win(repX, R1_Y, repW, R1_H, "description", "Il report della giornata", "LETTURA FACILE");
  const repInnerW = repW - 22;
  const fixedCard4 =
    `Cosa leggo nel grafico a sinistra — le regole dei professionisti, dette semplice: ` +
    `colore blu = aria ferma e fredda; giallo-arancio = bolle che spingono, si può salire; ` +
    `la nuvoletta = dove nascono le nuvole (${d.cumuliBase}); le righe inclinate = il vento a ogni quota: più tacche, più vento.`;
  const r0 = d.windRows[0];
  const rTop = d.windRows[d.windRows.length - 1];
  const ventoFallback =
    r0 && rTop && rTop !== r0
      ? `Al decollo il vento soffia da ${r0.dir} (${r0.speedMin}–${r0.speedMax} km/h). Salendo gira e si rinforza: da ${rTop.dir} a ${rTop.quota} m (${rTop.speedMin}–${rTop.speedMax} km/h). Più sali, più il vento ti porta via: per restare su un punto si vola guardando contro il vento.`
      : "Vento del giorno leggibile nel grafico a sinistra e nella scaletta sotto.";
  const cards: Array<[string, string]> = [
    ["01 · Il tempo e l'aria di oggi", d.analisiReport?.quadroTermico || d.ariaPlain || d.summary],
    ["02 · Il vento, dal decollo alla vetta", d.analisiReport?.ventoQuota || ventoFallback],
    ["03 · La giornata passo a passo", d.analisiReport?.strategia || d.evoluzioneTesto || d.notaPilota],
    ["04 · Come leggere il grafico a sinistra", fixedCard4],
  ];
  const sumTxt = d.analisiReport?.giudizioFinale || d.verdettoGiornata.note;
  const cardSpace = R1_H - (rpY - R1_Y) - 56;
  const cardH = Math.floor((cardSpace - 3 * 4) / 4);
  cards.forEach(([title, body], i) => {
    const cy = rpY + i * (cardH + 4);
    out.push(`<rect x="${repX + 11}" y="${cy}" width="${repInnerW}" height="${cardH}" rx="10" fill="#FFFFFF" stroke="${VC.cardBorder}"/>`);
    out.push(`<text x="${repX + 20}" y="${cy + 16}" font-family="${INTER}" font-weight="800" font-size="12.3" fill="#0F172A">${esc(title)}</text>`);
    const lines = wrapText(body, 600, 10.8, INTER, repInnerW - 20).slice(0, Math.floor((cardH - 24) / 13));
    if (wrapText(body, 600, 10.8, INTER, repInnerW - 20).length > lines.length && lines.length) {
      lines[lines.length - 1] = lines[lines.length - 1].replace(/[.,;:]?\s*$/, "…");
    }
    lines.forEach((ln, j) => {
      out.push(`<text x="${repX + 20}" y="${cy + 30 + j * 12.6}" font-family="${INTER}" font-weight="600" font-size="10.8" fill="#0B1220">${esc(ln)}</text>`);
    });
  });
  const sumY = rpY + cardSpace + 6;
  out.push(`<rect x="${repX + 11}" y="${sumY}" width="${repInnerW}" height="${R1_Y + R1_H - sumY - 8}" rx="9" fill="#E3EFF9" stroke="rgba(27,111,184,0.3)"/>`);
  const sumLines = wrapText(sumTxt, 600, 10.8, INTER, repInnerW - 56).slice(0, 2);
  out.push(`<text x="${repX + 20}" y="${sumY + 16}" font-family="${INTER}" font-weight="800" font-size="10.8" fill="${VC.navy}">In poche parole: ${esc(sumLines[0] ?? "")}</text>`);
  if (sumLines[1]) out.push(`<text x="${repX + 20}" y="${sumY + 29}" font-family="${INTER}" font-weight="600" font-size="10.8" fill="${VC.navy}">${esc(sumLines[1])}</text>`);

  /* ─────────────── RIGA 2 · termiche (62%) + il vento dal decollo a 4000 m ─────────────── */
  const R2_Y = R1_Y + R1_H + 4;
  const R2_H = 298;
  const thW = Math.floor((W - 48) * 0.62);
  const vnX = 20 + thW + 8;
  const vnW = W - 20 - vnX;
  /* ---- finestra termiche ---- */
  let thY = v15Win(20, R2_Y, thW, R2_H, "whatshot", "Le termiche di oggi — dalle 10 del mattino alle 19");
  const bars = d.bestBars.filter((b) => {
    const hr = parseInt(b.ora.slice(0, 2), 10);
    return hr >= 10 && hr <= 19;
  }).slice(0, 10);
  const chartX = 20 + 14;
  const chartW = thW - 28;
  const chartTop = thY + 24;
  const chartBase = thY + 138;
  const elev = d.elevation;
  const topAlt = Math.max(3400, elev + 1900);
  const altToY = (alt: number) => chartBase - ((clamp(alt, elev, topAlt) - elev) / (topAlt - elev)) * (chartBase - chartTop);
  /* griglia quota */
  for (let alt = elev; alt <= topAlt; alt += 500) {
    const gy = altToY(alt);
    out.push(`<line x1="${chartX + 62}" y1="${gy.toFixed(1)}" x2="${chartX + chartW - 6}" y2="${gy.toFixed(1)}" stroke="${alt === elev ? "#8FA3BC" : "#CFE0EF"}" stroke-width="${alt === elev ? 1.6 : 0.8}" ${alt === elev ? "" : 'stroke-dasharray="3 5" opacity="0.75"'}/>`);
    out.push(`<text x="${chartX + 58}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" font-family="${INTER}" font-weight="${alt === elev ? 700 : 700}" font-size="9.5" fill="${VC.muted}">${alt === elev ? `${Math.round(elev)} · decollo` : alt}</text>`);
  }
  const thermColor = (rateo: number) => {
    const t = clamp(rateo / 4.5, 0, 1);
    const stops = ["rgb(255,243,196)", "rgb(250,219,120)", "rgb(243,166,63)", "rgb(229,110,50)", "rgb(211,57,43)"];
    return stops[Math.min(4, Math.floor(t * 5))];
  };
  const stepX = chartW / (bars.length || 1);
  let peakIdx = -1;
  let peakVal = 0;
  bars.forEach((b, i) => {
    if (b.rateo > peakVal) { peakVal = b.rateo; peakIdx = i; }
  });
  bars.forEach((b, i) => {
    const x0 = chartX + 62 + stepX * i + 6;
    const hrH = parseInt(b.ora.slice(0, 2), 10);
    const topQraw = d.windgram?.thermalTop[hrH] ?? elev + 400 + b.rateo * 700;
    /* anche nelle giornate calme il cono resta visibile (minimo 140 m di salita) */
    const topQ = Math.max(topQraw, elev + 140);
    const topY = altToY(topQ);
    const halfBase = 7;
    const halfTop = 13;
    const color = thermColor(b.rateo);
    out.push(`<defs><linearGradient id="cylv${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${color}" stop-opacity="0.55"/><stop offset="50%" stop-color="${color}" stop-opacity="0.95"/><stop offset="100%" stop-color="${color}" stop-opacity="0.55"/></linearGradient></defs>`);
    out.push(`<path d="M${(x0).toFixed(1)},${chartBase} Q${(x0 - 5.5).toFixed(1)},${((chartBase + topY) / 2).toFixed(1)} ${(x0 - halfTop + halfBase).toFixed(1)},${topY.toFixed(1)} L${(x0 + halfTop + halfBase).toFixed(1)},${topY.toFixed(1)} Q${(x0 + halfBase + 5.5).toFixed(1)},${((chartBase + topY) / 2).toFixed(1)} ${(x0 + halfBase).toFixed(1)},${chartBase} Z" fill="url(#cylv${i})" stroke="${color}" stroke-width="1"/>`);
    out.push(`<ellipse cx="${(x0 + halfBase).toFixed(1)}" cy="${topY.toFixed(1)}" rx="${halfTop}" ry="2.2" fill="${color}" stroke="${color}" stroke-width="0.8"/>`);
    /* nuvoletta blu se i cumuli sono attesi a quest'ora */
    const cum = d.cumuliOre.find((c) => parseInt(c.ora.slice(0, 2), 10) === hrH);
    if (cum && cum.p >= 25) {
      out.push(`<g fill="rgb(126,180,227)" fill-opacity="0.97" stroke="rgb(74,127,181)" stroke-width="1">
        <ellipse cx="${(x0 + halfBase).toFixed(1)}" cy="${(topY - 7).toFixed(1)}" rx="10" ry="4"/>
        <circle cx="${(x0 + halfBase - 5).toFixed(1)}" cy="${(topY - 11).toFixed(1)}" r="4.4"/>
        <circle cx="${(x0 + halfBase).toFixed(1)}" cy="${(topY - 14).toFixed(1)}" r="5.6"/>
        <circle cx="${(x0 + halfBase + 5.6).toFixed(1)}" cy="${(topY - 10.6).toFixed(1)}" r="3.9"/>
      </g>`);
    }
    out.push(`<text x="${(x0 + halfBase).toFixed(1)}" y="${(topY - 20).toFixed(1)}" font-family="${INTER}" font-weight="800" font-size="10" fill="${VC.navy}" text-anchor="middle">${Math.round(topQ)} m</text>`);
    out.push(`<text x="${(x0 + halfBase).toFixed(1)}" y="${chartBase + 12}" font-family="${INTER}" font-weight="800" font-size="11" fill="${VC.text}" text-anchor="middle">${esc(numOr(b.rateo) != null ? itNum(numOr(b.rateo) ?? 0) : "n.d.")}</text>`);
    out.push(`<text x="${(x0 + halfBase).toFixed(1)}" y="${chartBase + 25}" font-family="${INTER}" font-weight="700" font-size="10.8" fill="${VC.muted}" text-anchor="middle">${esc(b.ora.slice(0, 2))}:00</text>`);
  });
  if (peakIdx >= 0) {
    const pw2 = textWidth(`PICCO ${itNum(peakVal)} m/s`, 800, 12, INTER) + 18;
    const chipX = chartX + chartW - pw2 - 6;
    out.push(`<rect x="${chipX.toFixed(1)}" y="${chartTop - 4}" width="${pw2.toFixed(1)}" height="21" rx="10.5" fill="${VC.red}"/>`);
    out.push(`<text x="${(chipX + pw2 / 2).toFixed(1)}" y="${chartTop + 11}" text-anchor="middle" font-family="${INTER}" font-weight="800" font-size="12" letter-spacing="0.4" fill="#FFFFFF">PICCO ${esc(itNum(peakVal))} m/s</text>`);
  }
  /* scala colori termiche */
  v15Scale(chartX + 62, chartBase + 26, chartW - 68, "v15therm", ["0,5", "1,5", "2,5", "3,5", "4,5+ m/s"], "giallo chiaro · bolla debole", "rosso fuoco · oltre 4,5 m/s");
  /* riquadro tondo: 6 valori */
  const tuY = chartBase + 72;
  const tuW = (chartW - 58 - 16) / 3;
  const bestBarsAll = bars.length ? bars : d.bestBars;
  const forza = bestBarsAll.length ? bestBarsAll.reduce((s, b) => s + b.rateo, 0) / bestBarsAll.length : 0;
  const primaBolla = bestBarsAll.find((b) => b.rateo >= 0.3)?.ora ?? "—";
  const _topMaxRaw = d.windgram ? Math.max(...d.windgram.thermalTop.filter((v): v is number => typeof v === "number" && Number.isFinite(v))) : NaN;
  const topMax = Number.isFinite(_topMaxRaw) ? _topMaxRaw : null;
  const votoTerm = d.fasceTermiche.some((f) => f.level === "good") ? { t: "Forte e alte", warn: false } : d.fasceTermiche.some((f) => f.level === "mid") ? { t: "Medie", warn: false } : { t: "Deboli, basse", warn: true };
  const tu = (i: number, k: string, v: string, warn = false) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = chartX + 58 + col * (tuW + 8);
    const y = tuY + row * 36;
    out.push(`<text x="${x}" y="${y}" font-family="${INTER}" font-weight="800" font-size="9.4" letter-spacing="0.5" fill="${VC.text}">${esc(k.toUpperCase())}</text>`);
    out.push(`<text x="${x}" y="${y + 17}" font-family="${BIG}" font-weight="800" font-size="16.5" fill="${warn ? VC.warn : VC.navy}">${esc(v)}</text>`);
  };
  tu(0, "Prima bolla", primaBolla);
  tu(1, "Ore migliori", d.finestra);
  tu(2, "Spinta media", `${itNum(forza)} m/s`);
  tu(3, "Salita max", topMax != null ? `+${Math.round(topMax - elev)} m` : "—");
  tu(4, "Nuvole", d.cumuliBase);
  tu(5, "Voto", votoTerm.t, votoTerm.warn);
  /* ---- finestra il vento — dal decollo a 4000 m ---- */
  let vnY = v15Win(vnX, R2_Y, vnW, R2_H, "air", "Il vento — dal decollo a 4000 m");
  const rows = [...d.windRows].reverse();
  const lvlX = vnX + 12;
  const lvlW = vnW - 24;
  rows.forEach((r, i) => {
    const ly = vnY + 12 + i * 17.5;
    const qLbl = i === rows.length - 1 ? `${r.quota} m · decollo` : `${r.quota} m`;
    const mid = (r.speedMin + r.speedMax) / 2;
    v15Lvl(lvlX, ly, lvlW, qLbl, r.speedMax / 120, windgramSpeedColor(mid), `${r.speedMin}–${r.speedMax} km/h · ${r.dir}`);
  });
  const wscY = vnY + 12 + rows.length * 17.5 + 4;
  v15Scale(lvlX, wscY, lvlW, "v15wind", ["5", "15", "25", "45", "80", "120"], "giallo chiaro · brezza", "rosso · vento forte");
  const topRow = d.windRows[d.windRows.length - 1];
  const notaVento = topRow ? `Scala fino a 120 km/h per i giorni di forte vento: oggi in cima ${topRow.speedMin}–${topRow.speedMax} km/h da ${topRow.dir}.` : "Scala colorata come il windgram: più scuro = più vento.";
  wrapText(notaVento, 600, 9.8, INTER, lvlW).slice(0, 2).forEach((ln, j) => {
    out.push(`<text x="${lvlX}" y="${wscY + 44 + j * 11}" font-family="${INTER}" font-weight="600" font-size="9.8" fill="${VC.muted}">${esc(ln)}</text>`);
  });

  /* ─────────────── RIGA 3 · i gradi quota per quota (40%) + valutazione pilota ─────────────── */
  const R3_Y = R2_Y + R2_H + 4;
  const R3_H = 184;
  const grW = Math.floor((W - 48) * 0.40);
  const vpX = 20 + grW + 8;
  const vpW = W - 20 - vpX;
  /* ---- finestra i gradi, quota per quota ---- */
  let grY = v15Win(20, R3_Y, grW, R3_H, "device_thermostat", "I gradi, quota per quota");
  const grRows = d.windRows;
  const topThermRaw = d.windgram ? Math.max(...d.windgram.thermalTop.filter((v): v is number => v != null)) : NaN;
  const topTherm = Number.isFinite(topThermRaw) ? topThermRaw : elev + 600;
  const zeroQ = d.profiloZero ?? elev + 1800;
  const grDesc = (q: number, i: number): string => {
    if (i === 0) return "decollo";
    if (q <= topTherm - 400) return "quota di lavoro";
    if (q <= topTherm) return "top termiche";
    if (q < zeroQ) return "sopra le termiche";
    if (q < zeroQ + 600) return "sopra lo zero termico";
    return "vento massimo";
  };
  const grX = 20 + 12;
  const grWv = grW - 24;
  grRows.forEach((r, i) => {
    const ly = grY + 10 + i * 19.5;
    const qLbl = i === 0 ? `${r.quota} m · decollo` : `${r.quota} m`;
    const rt = numOr(r.temp);
    v15Lvl(grX, ly, grWv, qLbl, 0.999, VC.track, "", rt != null ? { text: rt > 0 ? `+${rt.toFixed(1)}°` : `${rt.toFixed(1)}°`, color: tempChipColor(rt) } : { text: "n.d.", color: "#94A3B8" }, grDesc(r.quota, i));
  });
  const grNote = `Ogni 100 metri che sali fa circa ${itNum(Math.abs(Number.isFinite(lapRate) ? lapRate : 0.65), 1)} gradi più freddo${d.profiloZero != null ? `: a ${Math.round(d.profiloZero)} m si tocca lo zero` : ""}.`;
  wrapText(grNote, 600, 9.8, INTER, grWv).slice(0, 1).forEach((ln) => {
    out.push(`<text x="${grX}" y="${grY + 10 + grRows.length * 19.5 + 4}" font-family="${INTER}" font-weight="600" font-size="9.8" fill="${VC.muted}">${esc(ln)}</text>`);
  });
  /* ---- finestra valutazione pilota ---- */
  let vpY = v15Win(vpX, R3_Y, vpW, R3_H, "person", "Valutazione pilota");
  const lvOf = (label: string) => d.indici.find((x) => x.label.startsWith(label))?.level ?? 1;
  const turbLevel = lvOf("Stabilità");
  const crossLevel = lvOf("Cross");
  const valut: Array<{ label: string; score: number; color: string }> = [
    { label: "Decollo", score: clamp(Math.round(d.probabilities.flyable / 10), 1, 10), color: VC.ok },
    { label: "Sicurezza", score: clamp(Math.round(10 - d.probabilities.storm / 9), 1, 10), color: d.probabilities.storm < 25 ? VC.ok : d.probabilities.storm < 40 ? VC.warn : "#A34E44" },
    { label: "Potenziale termico", score: clamp(Math.round(d.probabilities.thermal / 10), 1, 10), color: d.probabilities.thermal >= 50 ? VC.ok : VC.warn },
    { label: "Turbolenza", score: clamp(Math.round(10 - turbLevel * 2.5), 2, 10), color: turbLevel >= 2 ? VC.ok : VC.warn },
    { label: "Cross", score: clamp(Math.round((crossLevel / 3) * 10), 1, 10), color: crossLevel >= 2 ? VC.ok : crossLevel === 1 ? VC.warn : "#A34E44" },
  ];
  valut.forEach((v, i) => {
    const ry = vpY + 14 + i * 27;
    out.push(`<text x="${vpX + 12}" y="${ry + 9}" font-family="${INTER}" font-weight="600" font-size="12.8" fill="${VC.text}">${esc(v.label)}</text>`);
    const trackX = vpX + 12 + 118;
    const trackW = vpW - 24 - 118 - 46;
    out.push(`<rect x="${trackX}" y="${ry + 1}" width="${trackW}" height="9" rx="5" fill="${VC.track}"/>`);
    out.push(`<rect x="${trackX}" y="${ry + 1}" width="${(trackW * v.score / 10).toFixed(1)}" height="9" rx="5" fill="${v.color}"/>`);
    out.push(`<text x="${vpX + vpW - 12}" y="${ry + 10}" text-anchor="end" font-family="${BIG}" font-weight="700" font-size="16.5" fill="${VC.navy}">${v.score}/10</text>`);
    if (i < valut.length - 1) out.push(`<line x1="${vpX + 12}" y1="${ry + 17}" x2="${vpX + vpW - 12}" y2="${ry + 17}" stroke="${VC.border}" stroke-width="0.8"/>`);
  });

  /* ─────────────── RIGA 4 · il meteo ora per ora ─────────────── */
  const R4_Y = R3_Y + R3_H + 4;
  const R4_H = 244;
  let mhY = v15Win(20, R4_Y, W - 40, R4_H, "calendar_month", "Il meteo ora per ora — la giornata in miniatura", "SI SCORRE ORA PER ORA");
  const hours = a.hourStrip;
  if (hours.length) {
    const n = hours.length;
    const mhW = (W - 60) / n;
    const mhTop = mhY + 4;
    hours.forEach((h2, i) => {
      const x = 30 + i * mhW;
      out.push(`<rect x="${x.toFixed(1)}" y="${mhTop}" width="${(mhW - 2).toFixed(1)}" height="76" rx="8" fill="#F4F8FC" stroke="#E2EAF2"/>`);
      out.push(`<text x="${x + mhW / 2}" y="${mhTop + 13}" text-anchor="middle" font-family="${INTER}" font-weight="800" font-size="9.9" fill="${VC.text}">${String(h2.h).padStart(2, "0")}</text>`);
      /* icona: colore come il template (giorno oro, crepuscolo arancio, notte blu) */
      const icy = mhTop + 30;
      const icx = x + mhW / 2;
      if (h2.h <= 7 || h2.h >= 20) {
        if (h2.h >= 21 || h2.h <= 5) out.push(miniMoon(icx, icy, 0.85, "#2B6CA3"));
        else out.push(miniTwilight(icx, icy, 0.72, "#E8985A"));
      } else if (h2.icon === "sun") {
        out.push(`<g><circle cx="${icx}" cy="${icy}" r="6.5" fill="#F0A828"/><g stroke="#F0A828" stroke-width="2" stroke-linecap="round"><line x1="${icx}" y1="${icy - 10.5}" x2="${icx}" y2="${icy - 8}"/><line x1="${icx}" y1="${icy + 8}" x2="${icx}" y2="${icy + 10.5}"/><line x1="${icx - 10.5}" y1="${icy}" x2="${icx - 8}" y2="${icy}"/><line x1="${icx + 8}" y1="${icy}" x2="${icx + 10.5}" y2="${icy}"/><line x1="${icx - 7.4}" y1="${icy - 7.4}" x2="${icx - 5.6}" y2="${icy - 5.6}"/><line x1="${icx + 5.6}" y1="${icy + 5.6}" x2="${icx + 7.4}" y2="${icy + 7.4}"/><line x1="${icx + 7.4}" y1="${icy - 7.4}" x2="${icx + 5.6}" y2="${icy - 5.6}"/><line x1="${icx - 5.6}" y1="${icy + 5.6}" x2="${icx - 7.4}" y2="${icy + 7.4}"/></g></g>`);
      } else if (h2.icon === "storm") {
        out.push(miniCloud(icx, icy - 2, 0.42, "#8FA3BC") + `<g transform="translate(${(icx + 6).toFixed(1)},${(icy + 2).toFixed(1)}) scale(0.5)"><path d="M0 0 L-6 9 L-1 9 L-4 18 L6 6 L1 6 Z" fill="#F0B429"/></g>`);
      } else if (h2.icon === "rain" || h2.icon === "snow") {
        out.push(miniCloud(icx, icy - 2, 0.42, "#8FA3BC") + `<g stroke="${h2.icon === "rain" ? "#2B6CA3" : "#9FD0F0"}" stroke-width="2.6" stroke-linecap="round"><line x1="${icx - 4}" y1="${icy + 6}" x2="${icx - 5}" y2="${icy + 11}"/><line x1="${icx + 3}" y1="${icy + 6}" x2="${icx + 2}" y2="${icy + 11}"/></g>`);
      } else {
        out.push(miniCloud(icx, icy, 0.5, "#F0B429"));
      }
      out.push(`<text x="${x + mhW / 2}" y="${mhTop + 50}" text-anchor="middle" font-family="${INTER}" font-weight="800" font-size="12.6" fill="${VC.text}">${h2.temp != null ? `${Math.round(h2.temp)}°` : "—"}</text>`);
      out.push(`<text x="${x + mhW / 2}" y="${mhTop + 62}" text-anchor="middle" font-family="${INTER}" font-weight="700" font-size="9.4" fill="${VC.navy}">${h2.wind != null ? `${Math.round(h2.wind)} km/h` : "—"}</text>`);
      out.push(`<text x="${x + mhW / 2}" y="${mhTop + 72}" text-anchor="middle" font-family="${INTER}" font-weight="700" font-size="9.4" fill="${VC.muted}">${esc(dirName(h2.dir))}</text>`);
    });
    /* curva della temperatura al decollo */
    const cLeft = 30 + mhW / 2;
    const cRight = 30 + n * mhW - mhW / 2;
    const cY0 = mhTop + 96;
    const cY1 = mhTop + 158;
    const temps = hours.map((h2) => h2.temp).filter((v): v is number => v != null);
    const tMin = temps.length ? Math.min(...temps) : 10;
    const tMax = temps.length ? Math.max(...temps) : 20;
    const tPad = Math.max(1.5, (tMax - tMin) * 0.15);
    const ty = (t: number) => cY1 - ((t - (tMin - tPad)) / (tMax + tPad - (tMin - tPad))) * (cY1 - cY0);
    const tx = (i: number) => cLeft + (i / Math.max(1, n - 1)) * (cRight - cLeft);
    out.push(`<line x1="${cLeft}" y1="${cY1}" x2="${cRight}" y2="${cY1}" stroke="${VC.border}" stroke-width="1.4"/>`);
    const pts = hours.map((h2, i) => ({ x: tx(i), y: h2.temp != null ? ty(h2.temp) : cY1, t: h2.temp }));
    const line = pts.filter((p) => p.t != null).map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    if (line) {
      const first = pts.find((p) => p.t != null)!;
      const last = [...pts].reverse().find((p) => p.t != null)!;
      out.push(`<path d="${line} L${last.x.toFixed(1)} ${cY1} L${first.x.toFixed(1)} ${cY1} Z" fill="rgba(240,166,63,0.16)"/>`);
      out.push(`<path d="${line}" fill="none" stroke="#D97A2B" stroke-width="3" stroke-linecap="round"/>`);
      pts.filter((p) => p.t != null).forEach((p) => {
        out.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="#D97A2B" stroke="#FFFFFF" stroke-width="1.2"/>`);
      });
      /* nuvolette sulle ore molto coperte */
      hours.forEach((h2, i) => {
        if ((h2.cloud ?? 0) >= 60 && h2.temp != null) {
          out.push(`<g fill="#FFFFFF" fill-opacity="0.97" stroke="#8FA3BC" stroke-width="1.1">
            <ellipse cx="${tx(i).toFixed(1)}" cy="${(ty(h2.temp) - 10).toFixed(1)}" rx="9.5" ry="3.8"/>
            <circle cx="${(tx(i) - 4.5).toFixed(1)}" cy="${(ty(h2.temp) - 13.5).toFixed(1)}" r="4"/>
            <circle cx="${tx(i).toFixed(1)}" cy="${(ty(h2.temp) - 16).toFixed(1)}" r="5.2"/>
            <circle cx="${(tx(i) + 5.5).toFixed(1)}" cy="${(ty(h2.temp) - 13).toFixed(1)}" r="3.6"/>
          </g>`);
        }
      });
    }
    [0, Math.floor((n - 1) / 3), Math.floor((2 * (n - 1)) / 3), n - 1].forEach((i, k, arr) => {
      out.push(`<text x="${tx(i).toFixed(1)}" y="${cY1 + 14}" text-anchor="middle" font-family="${INTER}" font-weight="700" font-size="10.8" fill="${VC.muted}">${String(hours[i].h).padStart(2, "0")}</text>`);
    });
    out.push(`<text x="${cLeft}" y="${cY0 - 4}" font-family="${INTER}" font-weight="800" font-size="12.6" fill="${VC.text}">Temperatura al decollo (${Math.round(elev)} m)</text>`);
    const rainMax = hours.reduce((mx, h2) => Math.max(mx, h2.rainP ?? 0), 0);
    out.push(`<text x="${cRight}" y="${cY0 - 4}" text-anchor="end" font-family="${INTER}" font-weight="800" font-size="12" fill="${rainMax < 30 ? VC.ok : VC.warn}">Pioggia ${rainMax}% · ${rainMax < 30 ? "asciutto" : "possibili acquazzoni"}</text>`);
    const wMin = Math.round(Math.min(...hours.map((h2) => h2.wind ?? 0)));
    const wMax = Math.round(Math.max(...hours.map((h2) => h2.wind ?? 0)));
    out.push(`<text x="30" y="${R4_Y + R4_H - 10}" font-family="${INTER}" font-weight="600" font-size="11.2" fill="${VC.muted}">Vento al decollo dolce ${wMin}–${wMax} km/h. Ore migliori: <tspan font-weight="800" fill="${VC.navy}">${esc(d.finestra)}</tspan>. Elaborato alle ${esc(d.modelUpdate)} · ${esc(d.affidabilita)}</text>`);
  } else {
    out.push(`<text x="34" y="${mhY + 40}" font-family="${INTER}" font-weight="600" font-size="12" fill="${VC.muted}">Ore del giorno non disponibili per questo decollo.</text>`);
  }

  /* ─────────────── FOOTER ─────────────── */
  const footY = R4_Y + R4_H + 8;
  const footH = H - footY - 6;
  out.push(`<rect x="6" y="${footY}" width="${W - 12}" height="${footH}" fill="${VC.navy}"/>`);
  out.push(`<rect x="6" y="${footY}" width="${W - 12}" height="1.5" fill="rgba(255,255,255,0.18)"/>`);
  out.push(`<g clip-path="url(#v15footClip)">
    <path d="M0 ${footY + footH} L84 ${footY + footH - 32} L146 ${footY + footH - 12} L238 ${footY + footH - 48} L322 ${footY + footH - 16} L418 ${footY + footH - 40} L512 ${footY + footH - 10} L606 ${footY + footH - 46} L696 ${footY + footH - 22} L798 ${footY + footH - 56} L892 ${footY + footH - 26} L992 ${footY + footH - 42} L1080 ${footY + footH - 14}" stroke="#FFFFFF" stroke-width="1.4" fill="none" opacity="0.14"/>
    <path d="M0 ${footY + footH} L120 ${footY + footH - 18} L210 ${footY + footH - 6} L330 ${footY + footH - 28} L448 ${footY + footH - 8} L560 ${footY + footH - 24} L672 ${footY + footH - 6} L790 ${footY + footH - 30} L910 ${footY + footH - 10} L1020 ${footY + footH - 22} L1080 ${footY + footH - 12}" stroke="#FFFFFF" stroke-width="1" fill="none" opacity="0.08"/>
  </g>`);
  out.push(mi("terrain", 40, footY + 16, 15, VC.accentBright));
  out.push(`<text x="${60}" y="${footY + 28}" font-family="${BIG}" font-weight="700" font-size="15.3" letter-spacing="2" fill="#FFFFFF">VOLARE CONSAPEVOLI, SEMPRE</text>`);
  out.push(`<text x="${40}" y="${footY + 44}" font-family="${INTER}" font-weight="600" font-size="9.9" letter-spacing="2" fill="rgba(255,255,255,0.66)">METEO · MONTAGNA · PASSIONE · SICUREZZA</text>`);
  out.push(`<text x="${W / 2}" y="${footY + 26}" text-anchor="middle" font-family="${INTER}" font-weight="500" font-size="10.9" fill="rgba(255,255,255,0.62)">I dati sono una guida.</text>`);
  out.push(`<text x="${W / 2}" y="${footY + 40}" text-anchor="middle" font-family="${INTER}" font-weight="500" font-size="10.9" fill="rgba(255,255,255,0.62)">L'esperienza fa la differenza.</text>`);
  out.push(`<text x="${W - 40}" y="${footY + 26}" text-anchor="end" font-family="${INTER}" font-weight="600" font-size="10.9" fill="rgba(255,255,255,0.62)">Elaborazione <tspan font-weight="800" fill="rgba(255,255,255,0.9)">La Meteo dei Conigli</tspan></text>`);
  out.push(`<text x="${W - 40}" y="${footY + 40}" text-anchor="end" font-family="${INTER}" font-weight="600" font-size="10.9" fill="rgba(255,255,255,0.62)">la-meteo-dei-conigli.vercel.app</text>`);

  const svg = pageSvgV15(winShadow + out.join("\n"));
  return { svg, width: W, height: H };
}

/** Involucro SVG della pagina v15: font, gradienti, clip comuni. */
function pageSvgV15(body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_W}" height="${PAGE_H}" viewBox="0 0 ${PAGE_W} ${PAGE_H}">
  <defs>
    <style>${fontCssV15()}</style>
    <linearGradient id="v15bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0A1E3A"/><stop offset="45%" stop-color="#0F2A4C"/><stop offset="100%" stop-color="#0A1E3A"/>
    </linearGradient>
    <linearGradient id="v15hero" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#123E73"/><stop offset="55%" stop-color="#0E3560"/><stop offset="100%" stop-color="#0A2C52"/>
    </linearGradient>
    <linearGradient id="v15dtbar" x1="0" y1="0" x2="1" y2="0">${DT_PAIRS.map(([c, o]) => `<stop offset="${o}%" stop-color="${c}"/>`).join("")}</linearGradient>
    <linearGradient id="v15wind" x1="0" y1="0" x2="1" y2="0">${WIND_PAIRS.map(([c, o]) => `<stop offset="${o}%" stop-color="${c}"/>`).join("")}</linearGradient>
    <linearGradient id="v15therm" x1="0" y1="0" x2="1" y2="0">${THERM_PAIRS.map(([c, o]) => `<stop offset="${o}%" stop-color="${c}"/>`).join("")}</linearGradient>
    <clipPath id="v15heroClip"><rect x="6" y="6" width="${PAGE_W - 12}" height="104"/></clipPath>
    <clipPath id="v15footClip"><rect x="6" y="${PAGE_H - 80}" width="${PAGE_W - 12}" height="80"/></clipPath>
  </defs>
  ${body}
</svg>`;
}

/* ------------------------------------------------------------------ */
/* Asset v15: font (incluso Barlow Condensed) + foto                   */
/* ------------------------------------------------------------------ */
export interface V15Hour {
  h: number;
  temp: number | null;
  wind: number | null;
  dir: number | null;
  rainP: number | null;
  cloud: number | null;
  icon: "sun" | "cloud" | "rain" | "storm" | "snow" | "fog";
}

export interface V15Assets {
  data: LocandinaData;
  fonts: V15Fonts | null;
  /** windgram REALE della pagina (cattura del componente), se disponibile */
  windgramImage: string | null;
  /** ore 06–21 del giorno scelto per la striscia «meteo ora per ora» */
  hourStrip: V15Hour[];
}

interface V15Fonts {
  montserrat700: string;
  montserrat800: string;
  montserrat900: string;
  inter400: string;
  inter600: string;
  inter700: string;
  caveat700: string;
  barlow600?: string;
  barlow700?: string;
  barlow800?: string;
}

const V15_CACHE: { fonts: V15Fonts | null; css: string | null } = {
  fonts: null, css: null,
};

async function fetchWoff2Base64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch font ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  let bin = "";
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function loadV15Assets(): Promise<{ fonts: V15Fonts | null; css: string }> {
  if (V15_CACHE.fonts && V15_CACHE.css) {
    return { fonts: V15_CACHE.fonts, css: V15_CACHE.css };
  }
  const face = (fam: string, w: number, b64: string) =>
    `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
  const spec: Array<[keyof V15Fonts, string]> = [
    ["montserrat700", "/fonts/locandina/montserrat-700-subset.woff2"],
    ["montserrat800", "/fonts/locandina/montserrat-800-subset.woff2"],
    ["montserrat900", "/fonts/locandina/montserrat-900-subset.woff2"],
    ["inter400", "/fonts/locandina/inter-400-subset.woff2"],
    ["inter600", "/fonts/locandina/inter-600-subset.woff2"],
    ["inter700", "/fonts/locandina/inter-700-subset.woff2"],
    ["caveat700", "/fonts/locandina/caveat-700-subset.woff2"],
  ];
  try {
    const entries = await Promise.all(spec.map(async ([k, url]) => [k, await fetchWoff2Base64(url)] as const));
    V15_CACHE.fonts = Object.fromEntries(entries) as unknown as V15Fonts;
    /* Barlow Condensed: opzionale (un 404 non perde gli altri font) */
    try {
      const bl: Array<[keyof V15Fonts, string]> = [
        ["barlow600", "/fonts/locandina/barlow-condensed-600-subset.woff2"],
        ["barlow700", "/fonts/locandina/barlow-condensed-700-subset.woff2"],
        ["barlow800", "/fonts/locandina/barlow-condensed-800-subset.woff2"],
      ];
      const entriesBl = await Promise.all(bl.map(async ([k, url]) => [k, await fetchWoff2Base64(url)] as const));
      Object.assign(V15_CACHE.fonts, Object.fromEntries(entriesBl));
    } catch { /* senza Barlow si usa Montserrat */ }
    const f = V15_CACHE.fonts;
    V15_CACHE.css = [
      face("Montserrat", 700, f.montserrat700),
      face("Montserrat", 800, f.montserrat800),
      face("Montserrat", 900, f.montserrat900),
      face("Inter", 400, f.inter400),
      face("Inter", 600, f.inter600),
      face("Inter", 700, f.inter700),
      face("Caveat", 700, f.caveat700),
      f.barlow600 ? face("Barlow Condensed", 600, f.barlow600) : "",
      f.barlow700 ? face("Barlow Condensed", 700, f.barlow700) : "",
      f.barlow800 ? face("Barlow Condensed", 800, f.barlow800) : "",
    ].join("\n");
    if (typeof document !== "undefined") {
      const fams: Array<[string, number, string]> = [
        ["Montserrat", 700, f.montserrat700],
        ["Montserrat", 800, f.montserrat800],
        ["Montserrat", 900, f.montserrat900],
        ["Inter", 400, f.inter400],
        ["Inter", 600, f.inter600],
        ["Inter", 700, f.inter700],
        ["Caveat", 700, f.caveat700],
        ["Barlow Condensed", 600, f.barlow600 ?? ""],
        ["Barlow Condensed", 700, f.barlow700 ?? ""],
        ["Barlow Condensed", 800, f.barlow800 ?? ""],
      ];
      await Promise.all(
        fams
          .filter(([, , b64]) => b64)
          .map(async ([fam, w, b64]) => {
            try {
              const ff = new FontFace(fam, `url(data:font/woff2;base64,${b64})`, { weight: String(w) });
              await ff.load();
              document.fonts.add(ff);
            } catch { /* la misura usa il fallback */ }
          }),
      );
    }
  } catch {
    V15_CACHE.fonts = null;
    V15_CACHE.css = "";
  }
  return { fonts: V15_CACHE.fonts, css: V15_CACHE.css ?? "" };
}

function fontCssV15(): string {
  return V15_CACHE.css ?? "";
}

/* ------------------------------------------------------------------ */
/* Rasterizzazione + API pubblica v15                                  */
/* ------------------------------------------------------------------ */
async function rasterizeV15(svg: string, w: number, h: number, outWidth: number, type: "png" | "jpg", quality = 0.9): Promise<Blob> {
  const scale = outWidth / w;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d non disponibile");
  ctx.fillStyle = "#0A1E3A";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "sync";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("raster SVG fallita"));
      img.src = url;
    });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  } finally {
    URL.revokeObjectURL(url);
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob fallita"))), type === "jpg" ? "image/jpeg" : "image/png", quality);
  });
}

/**
 * Genera la locandina v15 «finestre leggibili» (SINGLE PAGE A4) con i dati
 * reali del giorno scelto. Sostituisce il vecchio report a 2 pagine.
 */
export async function generateLocandinaV15Page(input: LocandinaInput, type: "png" | "jpg" = "jpg", outWidth = 3200): Promise<{ blob: Blob; width: number; height: number }> {
  const assets = await loadV15Assets();
  const data = computeLocandinaData(input);
  const hourStrip: V15Hour[] = input.hourly
    .filter((h) => h.time instanceof Date)
    .map((h) => {
      const code = h.weatherCode ?? 0;
      const icon: V15Hour["icon"] =
        code === 0 || code === 1 ? "sun"
          : code === 2 || code === 3 || code === 45 || code === 48 ? "cloud"
            : code >= 51 && code <= 67 ? "rain"
              : code >= 71 && code <= 77 ? "snow"
                : code >= 80 && code <= 82 ? "rain"
                  : code >= 95 ? "storm" : "cloud";
      return {
        h: h.time.getHours(),
        temp: h.temperature,
        wind: h.windSpeed,
        dir: h.windDir,
        rainP: h.precipitationProbability,
        cloud: h.cloudCover,
        icon,
      };
    })
    .filter((x) => x.h >= 6 && x.h <= 21)
    .sort((a, b) => a.h - b.h);
  const a: V15Assets = { data, fonts: assets.fonts, windgramImage: input.windgramImage ?? null, hourStrip };
  const { svg, width, height } = buildLocandinaV15SVG(a);
  const quality = type === "jpg" ? 0.95 : undefined;
  const blob = await rasterizeV15(svg, width, height, outWidth, type, quality);
  return { blob, width, height };
}

