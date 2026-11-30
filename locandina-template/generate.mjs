#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
   «LA METEO DEI CONIGLI» — GENERATORE EDIZIONE «ALBA» (v3, umanizzata)
   Uso:  node generate.mjs [report.json]
   Poca tecnologia, tante parole semplici: la locandina risponde solo alle
   domande che un pilota si pone davvero — esco o resto a casa? a che ora?
   rischio cumuli? Nessun dato inventato: tutto proviene da report.json
   (l'unico valore calcolato è il picco dei cumuli, etichettato come tale).
   Produce in out/:
     - locandina.png      PNG 300 DPI (A4, 2481×3509)
     - locandina-A4.pdf   PDF vettoriale A4
     - locandina-A3.pdf   PDF vettoriale A3 (per la stampa da parete)
   ═══════════════════════════════════════════════════════════════════════════ */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const reportPath = process.argv[2] ?? path.join(ROOT, "report.json");
const R = JSON.parse(fs.readFileSync(reportPath, "utf8"));
const OUT = path.join(ROOT, "out");
fs.mkdirSync(OUT, { recursive: true });

/* ─────────────────────────── UTILITY ─────────────────────────── */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nl2br = (s) => esc(s).replace(/\n/g, "<br>");
const fmt = (n, dec = 0) => Number(n).toLocaleString("it-IT", { minimumFractionDigits: dec, maximumFractionDigits: dec });
const num = (s) => parseFloat(String(s).replace(",", "."));

/* colore + tinta morbida per le pastiglie delle icone */
const ICO = { sole: "#F59E0B", termometro: "#E2725B", montagna: "#1E7A4F", vento: "#3D8BD4", pioggia: "#3D8BD4", luna: "#3D8BD4", "sole-nuvola": "#3D8BD4", nuvola: "#3D8BD4", ascendenza: "#2FA36B", manica: "#E89B2C", parapendio: "#2FA36B", casco: "#3D8BD4", cuore: "#E2725B", turbolenza: "#E2725B" };
const tint = (c) => `${c}1F`;

const NONDISP = (msg) => `<div class="nondisp">${esc(msg ?? "Dato non disponibile per questo report")}</div>`;
const safe = (fn, sec) => { try { return fn(); } catch (e) { console.error(`[!] Sezione «${sec}»: ${e.message}`); return NONDISP(`Sezione «${sec}» non disponibile per questo report`); } };

/* ─────────────────────────── ICONE ─────────────────────────── */
const ICONS = {
  sole: `<circle cx="20" cy="20" r="8.2" fill="#F59E0B"/>${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${(20 + Math.cos(a) * 11).toFixed(1)}" y1="${(20 + Math.sin(a) * 11).toFixed(1)}" x2="${(20 + Math.cos(a) * 15.6).toFixed(1)}" y2="${(20 + Math.sin(a) * 15.6).toFixed(1)}" stroke="#F59E0B" stroke-width="2.9" stroke-linecap="round"/>`; }).join("")}`,
  luna: `<path d="M27 8.5 A13.5 13.5 0 1 0 27 31.5 A15.5 15.5 0 0 1 27 8.5 Z" fill="#3D8BD4"/><circle cx="16" cy="14" r="1.6" fill="#F7F2E9" opacity="0.6"/><circle cx="13" cy="21" r="1.2" fill="#F7F2E9" opacity="0.5"/>`,
  "sole-nuvola": `<circle cx="14" cy="14" r="6.2" fill="#F59E0B"/>${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${(14 + Math.cos(a) * 8.2).toFixed(1)}" y1="${(14 + Math.sin(a) * 8.2).toFixed(1)}" x2="${(14 + Math.cos(a) * 11.2).toFixed(1)}" y2="${(14 + Math.sin(a) * 11.2).toFixed(1)}" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/>`; }).join("")}<path d="M15 30 a5 5 0 0 1 1-9.9 A7 7 0 0 1 29.6 21.5 A4.8 4.8 0 0 1 28.6 30 Z" fill="#3D8BD4"/>`,
  nuvola: `<path d="M10.5 28 a6.5 6.5 0 0 1 1.2-12.9 A9 9 0 0 1 29 11.8 A6.2 6.2 0 0 1 27.8 28 Z" fill="#3D8BD4"/>`,
  pioggia: `<path d="M11 21 a6.5 6.5 0 0 1 1.2-12.9 A9 9 0 0 1 29.4 10.8 A6.2 6.2 0 0 1 28 21 Z" fill="#3D8BD4"/><line x1="14" y1="25" x2="12.4" y2="31" stroke="#3D8BD4" stroke-width="2.6" stroke-linecap="round"/><line x1="20" y1="25" x2="18.4" y2="31" stroke="#3D8BD4" stroke-width="2.6" stroke-linecap="round"/><line x1="26" y1="25" x2="24.4" y2="31" stroke="#3D8BD4" stroke-width="2.6" stroke-linecap="round"/>`,
  vento: `<g fill="none" stroke="#3D8BD4" stroke-width="3" stroke-linecap="round"><path d="M6 13 H24"/><path d="M6 20 H30 C33.5 20 33.5 25 30 25 C27 25 27 21.5 29.5 20.5"/><path d="M6 27 H21 C24.5 27 24.5 32 21 32 C18.5 32 18.5 29 20 27.8"/></g>`,
  turbolenza: `<g fill="none" stroke="#E2725B" stroke-width="2.9" stroke-linecap="round"><path d="M5 13 H18 C21 13 21 17 18 17 H12"/><path d="M5 21 H26 C29 21 29 25 26 25 H14"/><path d="M5 29 H20 C23 29 23 33 20 33 H10"/></g>`,
  termometro: `<rect x="16" y="5" width="8" height="21" rx="4" fill="none" stroke="#E2725B" stroke-width="2.8"/><circle cx="20" cy="30" r="6.6" fill="#E2725B"/><rect x="18" y="16" width="4" height="12" rx="2" fill="#E2725B"/>`,
  montagna: `<path d="M3 32 L15 12 L21 22 L26 9 L37 32 Z" fill="#1E7A4F"/><path d="M15 12 L17.5 16.5 L15 19 L12.5 16 Z" fill="#EAF6EF"/><path d="M26 9 L29.5 15 L26 18 L23 13.5 Z" fill="#EAF6EF"/>`,
  ascendenza: `<g fill="none" stroke="#2FA36B" stroke-width="3" stroke-linecap="round"><path d="M10 30 C 8 24, 12 20, 10 12 M10 12 L6.6 16 M10 12 L13.4 16"/><path d="M20 32 C 18 25, 22 21, 20 10 M20 10 L16.6 14 M20 10 L23.4 14"/><path d="M30 30 C 28 24, 32 20, 30 12 M30 12 L26.6 16 M30 12 L33.4 16"/></g>`,
  manica: `<line x1="7" y1="30" x2="7" y2="8" stroke="#4E6377" stroke-width="2.4" stroke-linecap="round"/><path d="M9 9 L34 6 L31 12 L9 15 Z" fill="#E89B2C"/><path d="M9 15 L31 13 L33.5 19 L9 21 Z" fill="#F7F2E9"/><path d="M9 21 L32 20 L34 24.5 L9 26 Z" fill="#E89B2C"/>`,
  parapendio: `<path d="M5 14 A15 11 0 0 1 35 14 L31.5 15 A11.5 8.5 0 0 0 8.5 15 Z" fill="#2FA36B"/><line x1="12" y1="15" x2="19" y2="24" stroke="#2FA36B" stroke-width="1.5"/><line x1="28" y1="15" x2="21" y2="24" stroke="#2FA36B" stroke-width="1.5"/><circle cx="20" cy="26.5" r="3.2" fill="#2FA36B"/><path d="M16.5 31.5 L20 28.5 L23.5 31.5" fill="none" stroke="#2FA36B" stroke-width="2" stroke-linecap="round"/>`,
  casco: `<path d="M6 24 a14 12 0 0 1 28 0 l-3 3 H9 Z" fill="#3D8BD4"/><rect x="6" y="25.5" width="28" height="3" rx="1.5" fill="#16324F"/><path d="M20 12 v-4 M14.5 13.5 l-2.5-3.5 M25.5 13.5 l2.5-3.5" stroke="#3D8BD4" stroke-width="1.8" stroke-linecap="round"/>`,
  cuore: `<path d="M20 34 C 8 25, 5 17, 9 11 C 12.5 6.5, 18 8, 20 12 C 22 8, 27.5 6.5, 31 11 C 35 17, 32 25, 20 34 Z" fill="none" stroke="#E2725B" stroke-width="2.7"/><path d="M14 24 L18 18 L21 22 L25 15" fill="none" stroke="#E2725B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const iconSvg = (name) => ICONS[name] ? `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">${ICONS[name]}</svg>` : `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">${ICONS.nuvola}</svg>`;
const icoClock = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="14" fill="none" stroke="#4E6377" stroke-width="3"/><path d="M20 11 V20 L26 24" fill="none" stroke="#4E6377" stroke-width="3" stroke-linecap="round"/></svg>`;
const icoClockGold = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="14" fill="none" stroke="#E89B2C" stroke-width="3.4"/><path d="M20 11 V20 L26 24" fill="none" stroke="#E89B2C" stroke-width="3.4" stroke-linecap="round"/></svg>`;
const icoCheck = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="16" fill="#2FA36B"/><path d="M11.5 20.5 L17.5 26.5 L28.5 13.5" fill="none" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const rabbit = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" style="width:6.8mm;height:6.8mm;">
  <path d="M11 13 C 9.5 8, 10.5 4, 13 4 C 15 4, 15.5 8, 14.6 12.5" fill="none" stroke="#1E7A4F" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M19 12.5 C 18.6 8, 19.6 4, 21.6 4 C 24 4, 24.5 8, 23 13" fill="none" stroke="#1E7A4F" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="16.5" cy="20" r="7.6" fill="none" stroke="#1E7A4F" stroke-width="2.2"/>
  <circle cx="13.8" cy="19" r="1.25" fill="#1E7A4F"/><circle cx="19.2" cy="19" r="1.25" fill="#1E7A4F"/>
  <path d="M14.6 23.4 Q16.5 24.8 18.4 23.4" fill="none" stroke="#1E7A4F" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

/* ═══════════════════════════ SEZIONI ═══════════════════════════ */
function statsTiles() {
  const list = R.riepilogo;
  if (!Array.isArray(list) || !list.length) return NONDISP("Riepilogo non disponibile");
  return list.map((s) => {
    const col = ICO[s.icona] ?? "#3D8BD4";
    const val = s.suffisso !== undefined ? `${esc(s.valore)}<small>${esc(s.suffisso)}</small>` : esc(s.valore);
    const second = s.seconda ? `<div class="s-2nd">${esc(s.seconda)}</div>` : "";
    return `<div class="stat card"><div class="s-ico" style="background:${tint(col)};">${iconSvg(s.icona)}</div><div class="s-val">${val}</div>${second}<div class="s-lb">${nl2br(s.etichetta)}</div></div>`;
  }).join("\n");
}

function timeline() {
  const ore = R.andamento?.ore ?? [];
  if (!ore.length) return NONDISP("Previsioni orarie non disponibili");
  return `<div class="timeline">` + ore.map((o) => {
    const col = ICO[o.icona] ?? "#3D8BD4";
    return `<div class="t-station"><div class="t-dot" style="background:${tint(col)};border-color:${col}55;">${iconSvg(o.icona)}</div>
      <div class="t-temp">${esc(o.temp)}</div><div class="t-ora">${esc(o.ora)}</div></div>`;
  }).join("\n") + `</div>`;
}

/* vento in quota: barre a gradini dal decollo verso l'alto (soli dati del report) */
const DIR_DEG = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
const pHour = (s) => { const m = String(s).match(/(\d{1,2})\s*[:.]\s*(\d{2})/); return m ? parseInt(m[1], 10) + parseInt(m[2], 10) / 60 : null; };
const ztItem = () => (R.riepilogo ?? []).find((s) => /zero termico/i.test(s.etichetta ?? ""));

function ventiPanel() {
  const list = R.ventoLivelli;
  if (!Array.isArray(list) || !list.length) return NONDISP("Livelli di vento non disponibili");
  const maxK = Math.max(...list.map((l) => num(l.kmh)));
  const barCol = (k) => (k < 10 ? "#3D8BD4" : k < 18 ? "#2FA36B" : "#E89B2C");
  return `<div class="w-grid">` + list.map((l) => {
    const k = num(l.kmh);
    /* freccia orientata verso dove il vento soffia (direzione di provenienza + 180°) */
    const deg = (((DIR_DEG[String(l.dir).trim().toUpperCase()] ?? 0) + 180) % 360).toFixed(1);
    const h = Math.max(1.6, k / maxK * 8).toFixed(1);
    return `<div class="w-col">
      <div class="w-quota">${esc(l.quota)} · da <b>${esc(l.dir)}</b></div>
      <div class="w-val"><span class="w-arr"><svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" style="transform:rotate(${deg}deg);"><g stroke="#4E6377" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M20 7 V31"/><path d="M11.5 16 L20 7 L28.5 16"/></g></svg></span>${fmt(k)}&nbsp;<small>km/h</small></div>
      <div class="w-barzone"><div class="w-bar" style="height:${h}mm;background:${barCol(k)};"></div></div>
    </div>`;
  }).join("\n") + `</div>`;
}

/* la giornata termica: curva oraria delle temperature (dati reali), banda
   dell'attività termica e callout «arrivo in base» con icona alle 11:00 */
function termicaPanel() {
  const ore = R.andamento?.ore ?? [];
  if (!Array.isArray(ore) || ore.length < 2) return NONDISP("Andamento orario non disponibile");
  const T = Array.isArray(R.termiche) ? R.termiche : [];
  const xs = ore.map((o) => pHour(o.ora));
  const ys = ore.map((o) => num(String(o.temp).replace("°", "")));
  if (xs.some((x) => x == null) || ys.some((y) => !isFinite(y))) return NONDISP("Dati orari incompleti");
  const t0 = xs[0], t1 = xs[xs.length - 1];
  const lo = Math.min(...ys) - 2.5, hi = Math.max(...ys) + 2.5;
  const X = (h) => 14 + (h - t0) / (t1 - t0) * 512;
  const Y = (t) => 34 - (t - lo) / (hi - lo) * 30;
  const pts = ore.map((o, i) => `${X(xs[i]).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join(" ");
  const dots = ore.map((o, i) => `<circle cx="${X(xs[i]).toFixed(1)}" cy="${Y(ys[i]).toFixed(1)}" r="3" fill="#E2725B" stroke="#FFFFFF" stroke-width="1.3"/>
    <text x="${X(xs[i]).toFixed(1)}" y="${(Y(ys[i]) - 3.2).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#16324F" font-family="Inter, sans-serif">${esc(o.temp)}</text>`).join("");
  const hours = ore.map((o, i) => `<text x="${X(xs[i]).toFixed(1)}" y="44" text-anchor="middle" font-size="7.5" font-weight="600" fill="#7A8CA0" font-family="Inter, sans-serif">${esc(o.ora)}</text>`).join("");
  const ini = T.find((t) => /inizio/i.test(t.etichetta ?? ""));
  const mas = T.find((t) => /massima/i.test(t.etichetta ?? ""));
  const qba = T.find((t) => /quota base|base/i.test(t.etichetta ?? ""));
  const fz = T.find((t) => /forza/i.test(t.etichetta ?? ""));
  let band = "", callout = "";
  if (ini && mas) {
    const a = pHour(ini.valore);
    const ends = String(mas.valore).match(/(\d{1,2})\s*[:.]\s*\d{2}/g);
    const b = ends && ends.length > 1 ? pHour(ends[ends.length - 1]) : (a != null ? a + 3 : null);
    if (a != null && b != null) {
      const xa = X(Math.max(a, t0)), xb = X(Math.min(b, t1));
      band = `<rect x="${xa.toFixed(1)}" y="4" width="${(xb - xa).toFixed(1)}" height="30" rx="3" fill="rgba(47,163,107,0.10)"/>
        <line x1="${xa.toFixed(1)}" y1="4" x2="${xa.toFixed(1)}" y2="34" stroke="rgba(47,163,107,0.45)" stroke-width="1" stroke-dasharray="3 2.4"/>`;
      /* callout in alto a sinistra (zona libera del grafico) sopra la banda */
      const tx = 16;
      callout = `<rect x="${tx}" y="0.5" width="120" height="12" rx="3.5" fill="#FFFFFF" stroke="rgba(47,163,107,0.5)" stroke-width="1"/>
        <g transform="translate(20.5,2.6) scale(0.24)">${ICONS.ascendenza}</g>
        <text x="38" y="5.6" font-size="6.5" font-weight="700" fill="#16324F" font-family="Inter, sans-serif">${esc(ini.valore)} · arrivo in base</text>
        <text x="38" y="11.2" font-size="6.2" fill="#4E6377" font-family="Inter, sans-serif">base ${esc(qba ? qba.valore : "—")}</text>`;
    }
  }
  const zt = ztItem();
  return `<svg class="th-svg" viewBox="0 0 540 46" xmlns="http://www.w3.org/2000/svg">
    ${band}
    <line x1="14" y1="37" x2="526" y2="37" stroke="rgba(22,50,79,0.15)" stroke-width="0.8"/>
    <polyline points="${pts}" fill="none" stroke="#E2725B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots}${hours}${callout}
  </svg>
  <div class="th-chips">
    <div class="th-chip"><span class="k-ico" style="background:${tint("#2FA36B")};">${iconSvg("ascendenza")}</span>
      <div><div class="th-b">Attività termica · inizio ${esc(ini ? ini.valore : "—")}</div>
      <div class="th-s">massima ${esc(mas ? mas.valore : "—")} · media ${esc(fz ? fz.valore : "—")}${fz && fz.nota ? ` ${esc(fz.nota)}` : ""}</div></div></div>
    <div class="th-chip"><span class="k-ico" style="background:${tint(ICO.montagna)};">${iconSvg("montagna")}</span>
      <div><div class="th-b">Zero termico ${esc(zt ? zt.valore : "—")}</div>
      <div class="th-s">${esc(zt ? String(zt.etichetta).replace(/zero termico/i, "").trim() : "quota di inversione nel pomeriggio")}</div></div></div>
  </div>`;
}

function crossPunti() {
  const list = R.cross?.punti;
  if (!Array.isArray(list) || !list.length) return NONDISP();
  /* umanizzata = 3 punti chiave, non la lista completa */
  return list.slice(0, 3).map((p) => `<div class="c-pt"><span class="c-ck">${icoCheck}</span><div class="c-tx">${esc(p)}</div></div>`).join("\n");
}

function cumuliTiles() {
  const list = R.cumuli?.ore;
  if (!Array.isArray(list) || !list.length) return NONDISP();
  const ring = (pct) => {
    const r = 10.6, circ = 2 * Math.PI * r, col = pct < 30 ? "#3D8BD4" : pct < 60 ? "#E89B2C" : "#E2725B";
    return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <circle cx="15" cy="15" r="${r}" fill="rgba(247,242,233,0.72)" stroke="rgba(255,255,255,0.45)" stroke-width="3.4"/>
      <circle cx="15" cy="15" r="${r}" fill="none" stroke="${col}" stroke-width="3.4" stroke-linecap="round"
        stroke-dasharray="${(circ * pct / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 15 15)"/>
      <text x="15" y="18.6" text-anchor="middle" class="cu-pct" font-size="9">${pct}%</text></svg>`;
  };
  return list.map((c) => {
    const u = R.foto?.cieli?.[c.foto] ?? "";
    return `<div class="cu-card"><div class="cu-foto" style="background-image:url('${esc(u)}');background-position:${esc(c.zoom ?? "50% 50%")};"></div>
      <div class="cu-veil"></div><div class="cu-ora">${esc(c.ora)}</div><div class="cu-ring">${ring(c.percent)}</div></div>`;
  }).join("\n");
}

function cumuliPicco() {
  const CU = R.cumuli?.ore ?? [];
  if (!CU.length) return "";
  const pk = CU.reduce((m, c) => (c.percent > m.percent ? c : m), CU[0]);
  return `Il momento più nuvoloso: verso le <em>${esc(pk.ora)}</em>, con il <em>${fmt(pk.percent)}%</em> di probabilità`;
}

function consigliRows() {
  const list = R.consigli;
  if (!Array.isArray(list) || !list.length) return NONDISP();
  return `<div class="k-grid">` + list.map((c) => {
    const col = ICO[c.icona] ?? "#3D8BD4";
    return `<div class="k-row"><span class="k-ico" style="background:${tint(col)};">${iconSvg(c.icona)}</span><div class="k-tx">${esc(c.testo)}</div></div>`;
  }).join("\n") + `</div>`;
}

/* ═══════════════════════════ COMPOSIZIONE ═══════════════════════════ */
const TPL = fs.readFileSync(path.join(ROOT, "template.html"), "utf8");
const tokens = {
  "{{HERO_IMG}}": esc(R.foto?.hero ?? ""),
  "{{SLOGAN}}": esc(R.brand?.slogan ?? ""),
  "{{TAGLINE}}": esc(R.brand?.tagline ?? ""),
  "{{LOCALITA}}": esc(R.localita ?? "—"),
  "{{DATA}}": esc(R.data ?? "—"),
  "{{AGGIORNAMENTO}}": esc(R.aggiornamento ?? "—"),
  "{{ICONA_CLOCK}}": icoClock,
  "{{ICONA_PARAPENDIO_V}}": iconSvg("parapendio"),
  "{{ICONA_CLOCK_G}}": icoClockGold,
  "{{LOGO_RABBIT}}": rabbit,
  "{{STATS_TILES}}": safe(statsTiles, "riepilogo"),
  "{{VERDETTO_TITOLO}}": nl2br(R.verdetto?.titolo ?? ""),
  "{{VERDETTO_TESTO}}": esc(R.verdetto?.testo ?? ""),
  "{{TIMELINE}}": safe(timeline, "andamento-ore"),
  "{{ANDAMENTO_TESTO}}": esc(R.andamento?.testo ?? ""),
  "{{VENTI_PANEL}}": safe(ventiPanel, "ventoLivelli"),
  "{{TERMICA_PANEL}}": safe(termicaPanel, "giornata-termica"),
  "{{CROSS_PUNTI}}": safe(crossPunti, "cross"),
  "{{CROSS_FINESTRA_LABEL}}": nl2br(R.cross?.finestraEtichetta ?? ""),
  "{{CROSS_FINESTRA}}": esc(R.cross?.finestra ?? "—"),
  "{{CUMULI_TILES}}": safe(cumuliTiles, "cumuli"),
  "{{CUMULI_PICCO}}": safe(cumuliPicco, "cumuli-picco"),
  "{{CONSIGLI_ROWS}}": safe(consigliRows, "consigli"),
  "{{FOOTER_SLOGAN}}": nl2br(R.brand?.footerSlogan ?? ""),
  "{{FONTI}}": esc(R.brand?.fonti ?? ""),
};
let html = TPL;
for (const [k, v] of Object.entries(tokens)) html = html.split(k).join(v);
html = html.replace("<head>", `<head>\n<base href="file://${ROOT}/">`);
const leftover = html.match(/\{\{[A-Z_]+\}\}/g);
if (leftover) { console.error("Token non riempiti:", leftover); process.exit(1); }

const a4 = path.join(OUT, "locandina.html");
fs.writeFileSync(a4, html);
const a3 = path.join(OUT, "locandina-A3.html");
fs.writeFileSync(a3, html.replace('<div class="page" id="page">', '<div class="page a3zoom" id="page">').replace("@page { size: A4; margin: 0; }", "@page { size: A3; margin: 0; }"));
console.log("HTML compilato: out/locandina.html + out/locandina-A3.html");

/* ─────────────────────────── CHROMIUM HEADLESS ─────────────────────────── */
function findChrome() {
  const base = path.join(os.homedir(), ".cache", "ms-playwright");
  for (const dir of fs.readdirSync(base)) {
    for (const sub of ["chrome-linux64/chrome", "chrome-linux/chrome", "chrome-headless-shell-linux64/chrome-headless-shell"]) {
      const p = path.join(base, dir, sub);
      if (fs.existsSync(p)) return p;
    }
  }
  throw new Error("Chromium non trovato in ~/.cache/ms-playwright");
}
const chrome = findChrome();
const baseArgs = ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-zygote", "--allow-file-access-from-files", "--hide-scrollbars"];
const run = (args) => execFileSync(chrome, [...baseArgs, ...args], { stdio: ["ignore", "pipe", "pipe"], timeout: 180000 });

/* PNG 300 DPI: screenshot ad alta scala + ritaglio esatto A4 (2481×3509) */
run(["--force-device-scale-factor=3.125", "--window-size=794,1250", `--screenshot=${path.join(OUT, "locandina-full.png")}`, `file://${a4}`]);
try {
  execFileSync("python3", ["-c", `
from PIL import Image
im = Image.open(${JSON.stringify(path.join(OUT, "locandina-full.png"))})
im.crop((0, 0, 2481, 3509)).save(${JSON.stringify(path.join(OUT, "locandina.png"))})
print("PNG ritagliato a 2481x3509 (A4 300 DPI)")
`], { timeout: 90000 });
  fs.unlinkSync(path.join(OUT, "locandina-full.png"));
} catch {
  fs.renameSync(path.join(OUT, "locandina-full.png"), path.join(OUT, "locandina.png"));
  console.log("PIL non disponibile: PNG non ritagliato");
}

run(["--no-pdf-header-footer", `--print-to-pdf=${path.join(OUT, "locandina-A4.pdf")}`, `file://${a4}`]);
run(["--no-pdf-header-footer", `--print-to-pdf=${path.join(OUT, "locandina-A3.pdf")}`, `file://${a3}`]);

function pngSize(p) { const b = fs.readFileSync(p); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
const png = pngSize(path.join(OUT, "locandina.png"));
console.log("PNG:", png.w, "x", png.h, "(atteso ≈2481×3509 = 300 DPI A4)");
for (const f of ["locandina.png", "locandina-A4.pdf", "locandina-A3.pdf"]) {
  const st = fs.statSync(path.join(OUT, f));
  console.log(f, (st.size / 1024 / 1024).toFixed(2), "MB");
}
