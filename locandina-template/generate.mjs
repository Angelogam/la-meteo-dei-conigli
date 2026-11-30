#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
   «LA METEO DEI CONIGLI» — GENERATORE EDIZIONE «CIELO PROFONDO» (v2)
   Uso:  node generate.mjs [report.json]
   Legge il report JSON, calcola i dati derivati (distanze reali tra i siti,
   gradienti termici, spread T–Td, massimi e prevalenti del vento, picco dei
   cumuli) e compone la locandina. Nessun dato inventato: tutto ciò che
   compare proviene dal report o è un calcolo esplicitamente etichettato.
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

/* PRNG deterministico: le stelle sono sempre le stesse per lo stesso report */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const C = { emi: "#34D399", emi2: "#6EE7B7", cya: "#7DD3FC", gol: "#FBBF24", amb: "#F59E0B", ros: "#FB7185", vio: "#A78BFA", tx: "#EEF6FF", t2: "#B9C9E2", t3: "#7E93B8", dark: "#0A1428" };

/* Sezione senza dati: si segnala, non si inventa nulla. */
const NONDISP = (msg) => `<div class="nondisp">${esc(msg ?? "Dato non disponibile per questo report")}</div>`;
const safe = (fn, sec) => { try { return fn(); } catch (e) { console.error(`[!] Sezione «${sec}»: ${e.message}`); return NONDISP(`Sezione «${sec}» non disponibile per questo report`); } };

/* ─────────────────────────── DISTANZE REALI (haversine) ─────────────────────────── */
function distKm(a, b) {
  const rad = Math.PI / 180, Rk = 6371;
  const dφ = (b.lat - a.lat) * rad, dλ = (b.lon - a.lon) * rad;
  const h = Math.sin(dφ / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dλ / 2) ** 2;
  return 2 * Rk * Math.asin(Math.sqrt(h));
}

/* ─────────────────────────── ICONE VETTORIALI (stile «cielo profondo») ─────────────────────────── */
const ICONS = {
  sole: `<circle cx="20" cy="20" r="8.2" fill="${C.gol}"/>${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${(20 + Math.cos(a) * 11).toFixed(1)}" y1="${(20 + Math.sin(a) * 11).toFixed(1)}" x2="${(20 + Math.cos(a) * 15.6).toFixed(1)}" y2="${(20 + Math.sin(a) * 15.6).toFixed(1)}" stroke="${C.gol}" stroke-width="2.9" stroke-linecap="round"/>`; }).join("")}`,
  luna: `<path d="M27 8.5 A13.5 13.5 0 1 0 27 31.5 A15.5 15.5 0 0 1 27 8.5 Z" fill="${C.cya}"/><circle cx="16" cy="14" r="1.6" fill="${C.dark}" opacity="0.55"/><circle cx="13" cy="21" r="1.2" fill="${C.dark}" opacity="0.45"/>`,
  "sole-nuvola": `<circle cx="14" cy="14" r="6.2" fill="${C.gol}"/>${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${(14 + Math.cos(a) * 8.2).toFixed(1)}" y1="${(14 + Math.sin(a) * 8.2).toFixed(1)}" x2="${(14 + Math.cos(a) * 11.2).toFixed(1)}" y2="${(14 + Math.sin(a) * 11.2).toFixed(1)}" stroke="${C.gol}" stroke-width="2" stroke-linecap="round"/>`; }).join("")}<path d="M15 30 a5 5 0 0 1 1-9.9 A7 7 0 0 1 29.6 21.5 A4.8 4.8 0 0 1 28.6 30 Z" fill="${C.cya}"/>`,
  nuvola: `<path d="M10.5 28 a6.5 6.5 0 0 1 1.2-12.9 A9 9 0 0 1 29 11.8 A6.2 6.2 0 0 1 27.8 28 Z" fill="${C.cya}"/>`,
  pioggia: `<path d="M11 21 a6.5 6.5 0 0 1 1.2-12.9 A9 9 0 0 1 29.4 10.8 A6.2 6.2 0 0 1 28 21 Z" fill="${C.cya}"/><line x1="14" y1="25" x2="12.4" y2="31" stroke="${C.cya}" stroke-width="2.6" stroke-linecap="round"/><line x1="20" y1="25" x2="18.4" y2="31" stroke="${C.cya}" stroke-width="2.6" stroke-linecap="round"/><line x1="26" y1="25" x2="24.4" y2="31" stroke="${C.cya}" stroke-width="2.6" stroke-linecap="round"/>`,
  vento: `<g fill="none" stroke="${C.cya}" stroke-width="3" stroke-linecap="round"><path d="M6 13 H24"/><path d="M6 20 H30 C33.5 20 33.5 25 30 25 C27 25 27 21.5 29.5 20.5"/><path d="M6 27 H21 C24.5 27 24.5 32 21 32 C18.5 32 18.5 29 20 27.8"/></g>`,
  turbolenza: `<g fill="none" stroke="${C.ros}" stroke-width="2.9" stroke-linecap="round"><path d="M5 13 H18 C21 13 21 17 18 17 H12"/><path d="M5 21 H26 C29 21 29 25 26 25 H14"/><path d="M5 29 H20 C23 29 23 33 20 33 H10"/></g>`,
  termometro: `<rect x="16" y="5" width="8" height="21" rx="4" fill="none" stroke="${C.ros}" stroke-width="2.8"/><circle cx="20" cy="30" r="6.6" fill="${C.ros}"/><rect x="18" y="16" width="4" height="12" rx="2" fill="${C.ros}"/>`,
  montagna: `<path d="M3 32 L15 12 L21 22 L26 9 L37 32 Z" fill="${C.emi}"/><path d="M15 12 L17.5 16.5 L15 19 L12.5 16 Z" fill="#EAFBF2"/><path d="M26 9 L29.5 15 L26 18 L23 13.5 Z" fill="#EAFBF2"/>`,
  ascendenza: `<g fill="none" stroke="${C.emi2}" stroke-width="3" stroke-linecap="round"><path d="M10 30 C 8 24, 12 20, 10 12 M10 12 L6.6 16 M10 12 L13.4 16"/><path d="M20 32 C 18 25, 22 21, 20 10 M20 10 L16.6 14 M20 10 L23.4 14"/><path d="M30 30 C 28 24, 32 20, 30 12 M30 12 L26.6 16 M30 12 L33.4 16"/></g>`,
  manica: `<line x1="7" y1="30" x2="7" y2="8" stroke="${C.t2}" stroke-width="2.4" stroke-linecap="round"/><path d="M9 9 L34 6 L31 12 L9 15 Z" fill="${C.amb}"/><path d="M9 15 L31 13 L33.5 19 L9 21 Z" fill="${C.tx}"/><path d="M9 21 L32 20 L34 24.5 L9 26 Z" fill="${C.amb}"/>`,
  parapendio: `<path d="M5 14 A15 11 0 0 1 35 14 L31.5 15 A11.5 8.5 0 0 0 8.5 15 Z" fill="${C.emi2}"/><line x1="12" y1="15" x2="19" y2="24" stroke="${C.emi2}" stroke-width="1.5"/><line x1="28" y1="15" x2="21" y2="24" stroke="${C.emi2}" stroke-width="1.5"/><circle cx="20" cy="26.5" r="3.2" fill="${C.emi2}"/><path d="M16.5 31.5 L20 28.5 L23.5 31.5" fill="none" stroke="${C.emi2}" stroke-width="2" stroke-linecap="round"/>`,
  casco: `<path d="M6 24 a14 12 0 0 1 28 0 l-3 3 H9 Z" fill="${C.vio}"/><rect x="6" y="25.5" width="28" height="3" rx="1.5" fill="${C.cya}"/><path d="M20 12 v-4 M14.5 13.5 l-2.5-3.5 M25.5 13.5 l2.5-3.5" stroke="${C.vio}" stroke-width="1.8" stroke-linecap="round"/>`,
  cuore: `<path d="M20 34 C 8 25, 5 17, 9 11 C 12.5 6.5, 18 8, 20 12 C 22 8, 27.5 6.5, 31 11 C 35 17, 32 25, 20 34 Z" fill="none" stroke="${C.emi2}" stroke-width="2.7"/><path d="M14 24 L18 18 L21 22 L25 15" fill="none" stroke="${C.emi2}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const iconSvg = (name, size = 40) => ICONS[name] ? `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" style="width:${size}mm;height:${size}mm;">${ICONS[name]}</svg>` : "";
/* icone utilizzate direttamente nel template (piccole, senza style inline) */
const icoInline = (name) => `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">${ICONS[name] ?? ""}</svg>`;
const icoClock = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="14" fill="none" stroke="${C.t2}" stroke-width="3"/><path d="M20 11 V20 L26 24" fill="none" stroke="${C.t2}" stroke-width="3" stroke-linecap="round"/></svg>`;
const icoClockGold = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="14" fill="none" stroke="${C.gol}" stroke-width="3.4"/><path d="M20 11 V20 L26 24" fill="none" stroke="${C.gol}" stroke-width="3.4" stroke-linecap="round"/></svg>`;
const icoCheck = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="16" fill="${C.emi}"/><path d="M11.5 20.5 L17.5 26.5 L28.5 13.5" fill="none" stroke="#06281B" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* coniglio del footer (simpatica firma) */
const rabbit = `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" style="width:6.4mm;height:6.4mm;">
  <path d="M11 13 C 9.5 8, 10.5 4, 13 4 C 15 4, 15.5 8, 14.6 12.5" fill="none" stroke="${C.emi2}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M19 12.5 C 18.6 8, 19.6 4, 21.6 4 C 24 4, 24.5 8, 23 13" fill="none" stroke="${C.emi2}" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="16.5" cy="20" r="7.6" fill="none" stroke="${C.emi2}" stroke-width="2.2"/>
  <circle cx="13.8" cy="19" r="1.25" fill="${C.emi2}"/><circle cx="19.2" cy="19" r="1.25" fill="${C.emi2}"/>
  <path d="M14.6 23.4 Q16.5 24.8 18.4 23.4" fill="none" stroke="${C.emi2}" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

/* parapendio in planata tra le stelle (hero) */
const paragliderFly = `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 34 Q60 4 108 34 L100 37 Q60 12 20 37 Z" fill="${C.emi2}"/>
  <path d="M36 15 L60 8 M60 8 L84 15 M84 15 L100 36 M36 15 L20 36" stroke="rgba(238,246,255,0.5)" stroke-width="0.9" fill="none"/>
  <line x1="26" y1="36" x2="56" y2="62" stroke="${C.tx}" stroke-width="1.1"/>
  <line x1="45" y1="32" x2="58" y2="61" stroke="${C.tx}" stroke-width="1.1"/>
  <line x1="94" y1="36" x2="64" y2="62" stroke="${C.tx}" stroke-width="1.1"/>
  <line x1="75" y1="32" x2="62" y2="61" stroke="${C.tx}" stroke-width="1.1"/>
  <circle cx="60" cy="66" r="4.6" fill="${C.tx}"/>
  <path d="M56 78 L60 70 L64 78 M57 84 L60 76 L63 84" fill="none" stroke="${C.tx}" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

/* ─────────────────────────── STELLE ─────────────────────────── */
function stars() {
  const rnd = mulberry32(20260516);
  let out = "";
  for (let i = 0; i < 150; i++) {
    const l = rnd() * 100, t = rnd() * 100, r = 0.5 + rnd() * 1.9, o = 0.16 + rnd() * 0.62;
    const c = rnd() < 0.08 ? C.gol : (rnd() < 0.18 ? C.emi2 : "#BFD9FF");
    out += `<i style="left:${l.toFixed(2)}%;top:${t.toFixed(2)}%;width:${r.toFixed(2)}px;height:${r.toFixed(2)}px;background:${c};opacity:${o.toFixed(2)};"></i>`;
  }
  for (let i = 0; i < 5; i++) {
    const l = 4 + rnd() * 92, t = 8 + rnd() * 84, s = 4 + rnd() * 5;
    out += `<i style="left:${l.toFixed(2)}%;top:${t.toFixed(2)}%;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;background:radial-gradient(circle,#FFF,transparent 70%);opacity:0.8;"></i>`;
  }
  return out;
}

/* ─────────────────────────── CALCOLI DERIVATI ─────────────────────────── */
function derive() {
  const d = {};
  /* distanze reali dei siti dal decollo principale */
  const main = (R.mappa?.siti ?? []).find((s) => s.principale);
  d.distanze = (R.mappa?.siti ?? []).filter((s) => !s.principale && s.tipo === "sito")
    .map((s) => `${s.nome} ≈ ${fmt(distKm(main, s))} km`).join(" · ");
  /* gradienti termici medi dal profilo */
  const T = R.profilo?.temperatura ?? [];
  const tAt = (q) => { const p = [...T].sort((a, b) => a.q - b.q); if (!p.length) return null;
    if (q <= p[0].q) return p[0].t; if (q >= p[p.length - 1].q) return p[p.length - 1].t;
    for (let i = 0; i < p.length - 1; i++) if (q >= p[i].q && q <= p[i + 1].q) return p[i].t + (p[i + 1].t - p[i].t) * (q - p[i].q) / (p[i + 1].q - p[i].q); };
  d.gradBasso = tAt && tAt(0) !== null ? ((tAt(0) - tAt(2000)) / 2000) * 100 : null;
  d.gradAlto = tAt && tAt(4000) !== null ? ((tAt(2000) - tAt(4000)) / 2000) * 100 : null;
  /* spread T–Td (quanto l'aria è lontana dalla saturazione) */
  const sp = (R.profilo?.temperatura ?? []).map((p, i) => ({ q: p.q, s: p.t - (R.profilo.rugiada?.[i]?.t ?? p.t) }));
  if (sp.length) {
    const min = sp.reduce((m, x) => (x.s < m.s ? x : m), sp[0]);
    d.spreadMin = min.s; d.spreadQuota = fmt(min.q);
  }
  /* vento: prevalente, massimo, incremento medio */
  const V = R.ventoLivelli ?? [];
  if (V.length) {
    const counts = {}; V.forEach((v) => { counts[v.dir] = (counts[v.dir] ?? 0) + 1; });
    d.prevalente = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const mx = V.reduce((m, v) => (v.kmh > m.kmh ? v : m), V[0]);
    d.ventoMax = mx; d.ventoMin = V.reduce((m, v) => (v.kmh < m.kmh ? v : m), V[0]);
    d.ventoStep = V.length > 1 ? (mx.kmh - d.ventoMin.kmh) / (V.length - 1) : 0;
  }
  /* escursione termica giornaliera (dal grafico andamento) */
  const temps = (R.andamento?.ore ?? []).map((o) => num(o.temp)).filter((x) => !isNaN(x));
  d.escursione = temps.length ? Math.max(...temps) - Math.min(...temps) : null;
  /* picco cumuli */
  const CU = R.cumuli?.ore ?? [];
  if (CU.length) d.cumuliPicco = CU.reduce((m, c) => (c.percent > m.percent ? c : m), CU[0]);
  return d;
}
const D = derive();
const dchip = (html, cls = "") => `<span class="d-chip ${cls}">${html}</span>`;

/* direzioni → azimuth (gradi, 0=N) per la rotazione della freccia di flusso */
const DIR_DEG = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
const windColor = (k) => (k < 10 ? C.cya : k < 20 ? C.emi : k < 30 ? C.gol : C.ros);

/* ═══════════════════════════ SEZIONI ═══════════════════════════ */
function statsTiles() {
  const list = R.riepilogo;
  if (!Array.isArray(list) || !list.length) return NONDISP("Riepilogo non disponibile");
  return list.map((s) => {
    const val = s.suffisso !== undefined ? `${esc(s.valore)}<small>${esc(s.suffisso)}</small>` : esc(s.valore);
    const second = s.seconda ? `<div class="s-2nd">${esc(s.seconda)}</div>` : "";
    return `<div class="stat"><div class="s-ico">${iconSvg(s.icona)}</div><div class="s-val">${val}</div>${second}<div class="s-lb">${nl2br(s.etichetta)}</div></div>`;
  }).join("\n");
}

function svgAndamento() {
  const ore = R.andamento?.ore ?? [];
  if (!ore.length) return NONDISP("Previsioni orarie non disponibili");
  const W = 640, H = 46, x0 = 62, x1 = 600, yTop = 11, yBase = 24;
  const temps = ore.map((o) => num(o.temp));
  const lo = Math.min(...temps), hi = Math.max(...temps);
  const X = (i) => x0 + (i * (x1 - x0)) / Math.max(ore.length - 1, 1);
  const Y = (t) => yBase - ((t - (lo - 0.8)) / ((hi + 0.8) - (lo - 0.8))) * (yBase - yTop);
  const pts = ore.map((o, i) => ({ x: X(i), y: Y(num(o.temp)) }));
  /* curva morbida (catmull-rom → bezier) tra i punti REALI */
  let pth = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    pth += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  const area = `${pth} L${pts[pts.length - 1].x.toFixed(1)} ${yBase + 0.5} L${pts[0].x.toFixed(1)} ${yBase + 0.5} Z`;
  const stazioni = ore.map((o, i) => `
    <text x="${pts[i].x.toFixed(1)}" y="${(pts[i].y - 4.6).toFixed(1)}" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="9.6" fill="${C.tx}" style="paint-order:stroke;stroke:rgba(5,11,24,0.85);stroke-width:2.6px;">${esc(o.temp)}</text>
    <circle cx="${pts[i].x.toFixed(1)}" cy="${pts[i].y.toFixed(1)}" r="2.7" fill="${C.emi2}" stroke="rgba(5,11,24,0.9)" stroke-width="1.1"/>
    <line x1="${pts[i].x.toFixed(1)}" y1="${yBase + 1.5}" x2="${pts[i].x.toFixed(1)}" y2="${yBase + 3}" stroke="rgba(125,211,252,0.35)" stroke-width="1"/>
    <g transform="translate(${(pts[i].x - 6).toFixed(1)},${(yBase + 3.5).toFixed(1)}) scale(0.30)">${ICONS[o.icona] ?? ""}</g>
    <text x="${pts[i].x.toFixed(1)}" y="${(yBase + 20).toFixed(1)}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="8.2" fill="${C.t2}">${esc(o.ora)}</text>`).join("\n");
  const escChip = D.escursione !== null ? `
    <g><rect x="2" y="3" width="104" height="12.4" rx="6" fill="rgba(52,211,153,0.12)" stroke="rgba(52,211,153,0.4)" stroke-width="0.8"/>
    <text x="54" y="11.6" text-anchor="middle" font-family="Inter" font-weight="700" font-size="8.2" fill="${C.emi2}">Escursione: ${fmt(D.escursione)}°C</text></g>` : "";
  return `<svg class="svg-andamento" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id="agArea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.emi}" stop-opacity="0.34"/><stop offset="1" stop-color="${C.emi}" stop-opacity="0"/></linearGradient></defs>
    <line x1="${x0 - 26}" y1="${yBase}" x2="${x1 + 14}" y2="${yBase}" stroke="rgba(125,211,252,0.3)" stroke-width="1"/>
    <path d="${area}" fill="url(#agArea)"/>
    <path d="${pth}" fill="none" stroke="${C.emi2}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${pth}" fill="none" stroke="#FFFFFF" stroke-width="0.7" stroke-opacity="0.55" stroke-linejoin="round"/>
    ${stazioni}${escChip}
  </svg>`;
}

/* ── MAPPA DEL VENTO (geografia reale dai coordinate del club) ── */
function svgMappa() {
  const M = R.mappa;
  if (!M?.siti?.length || !M?.area) return NONDISP("Mappa non disponibile");
  const W = 470, H = 210;
  const mx0 = 62, mx1 = 284, my0 = 8, my1 = 200;
  const { latN, latS, lonW, lonE } = M.area;
  const midLat = (latN + latS) / 2;
  const kmLon = (lonE - lonW) * 111.32 * Math.cos(midLat * Math.PI / 180);
  const kmLat = (latN - latS) * 110.57;
  const s = Math.min((mx1 - mx0) / kmLon, (my1 - my0) / kmLat);   // px per km — scala onesta
  const X = (lon) => mx0 + (lon - lonW) * 111.32 * Math.cos(midLat * Math.PI / 180) * s;
  const Y = (lat) => my1 - (lat - latS) * 110.57 * s;
  const main = M.siti.find((x) => x.principale);

  /* rilievo decorativo: creste e valle (solo illustrazione, non dati) */
  const contorni = [0, 1, 2].map((k) => {
    const o = k * 14;
    return `<path d="M${mx0 - 30 + o} ${my0 + 40 + o * 0.6} C ${mx0 + 20 + o} ${my0 + 10 + o}, ${mx0 + 52 + o} ${my0 + 58 + o}, ${mx0 + 26 + o} ${my0 + 120 + o * 0.8} S ${mx0 + 40 + o} ${my1 - 20}, ${mx0 - 26 + o} ${my1}" fill="none" stroke="rgba(125,211,252,${0.13 - k * 0.03})" stroke-width="1"/>`;
  }).join("");
  const creste = `<path d="M${mx0} ${my0 + 10} C ${mx0 + 34} ${my0 + 44}, ${mx0 + 18} ${my0 + 96}, ${mx0 + 44} ${my1 - 18} L${mx0} ${my1 - 6} Z" fill="rgba(52,211,153,0.07)"/>
    <path d="M${mx0 + 46} ${my0} C ${mx0 + 88} ${my0 + 30}, ${mx0 + 74} ${my0 + 84}, ${mx0 + 104} ${my0 + 130} C ${mx0 + 120} ${my0 + 160}, ${mx0 + 100} ${my1 - 26}, ${mx0 + 118} ${my1} L${mx0 + 52} ${my1} C ${mx0 + 30} ${my1 - 44}, ${mx0 + 62} ${my0 + 92}, ${mx0 + 46} ${my0} Z" fill="rgba(52,211,153,0.05)"/>`;
  const valle = `<path d="M${X(7.06)} ${Y(44.74)} C ${X(7.34)} ${Y(44.72)}, ${X(7.55)} ${Y(44.62)}, ${X(7.76)} ${Y(44.42)} S ${X(7.94)} ${Y(44.26)}, ${X(8.05)} ${Y(44.16)}" fill="none" stroke="rgba(125,211,252,0.13)" stroke-width="26" stroke-linecap="round"/>`;
  /* linee di flusso WNW → ESE (solo orientamento, velocità nella colonna dx) */
  const flow = [0, 1, 2, 3].map((k) => {
    const yA = my0 + 24 + k * 44, yB = yA + 30;
    return `<path d="M${mx0 + 6} ${yA} C ${mx0 + 70} ${yA + 10}, ${mx0 + 130} ${yB - 6}, ${mx1 - 4} ${yB}" fill="none" stroke="rgba(125,211,252,0.42)" stroke-width="1.7" marker-end="url(#mArw)"/>`;
  }).join("");

  /* siti: coordinate reali + distanza reale dal decollo */
  const siti = M.siti.map((st) => {
    const x = X(st.lon), y = Y(st.lat);
    const dFrom = main && !st.principale ? distKm(main, st) : null;
    const l2 = st.tipo === "vetta" ? (st.elev ? esc(st.elev) : "") : (dFrom !== null ? `≈ ${fmt(dFrom)} km` : "");
    const txtAnchor = x > mx1 - 66 ? "end" : "start";
    const tx = txtAnchor === "end" ? x - 7 : x + 7;
    const lab = st.principale
      ? `<text x="${tx}" y="${y - 8}" text-anchor="${txtAnchor}" font-family="Montserrat" font-weight="800" font-size="11" fill="${C.gol}" style="paint-order:stroke;stroke:rgba(5,11,24,0.9);stroke-width:3px;">${esc(st.nome.toUpperCase())}</text>
         <text x="${tx}" y="${y + 3.5}" text-anchor="${txtAnchor}" font-family="Inter" font-weight="700" font-size="8.4" fill="${C.t2}" style="paint-order:stroke;stroke:rgba(5,11,24,0.9);stroke-width:2.6px;">decollo principale</text>`
      : `<text x="${tx}" y="${y - 6.5}" text-anchor="${txtAnchor}" font-family="Montserrat" font-weight="700" font-size="10" fill="${C.tx}" style="paint-order:stroke;stroke:rgba(5,11,24,0.9);stroke-width:2.8px;">${esc(st.nome)}${l2 ? `</text><text x="${tx}" y="${y + 4}" text-anchor="${txtAnchor}" font-family="Inter" font-weight="600" font-size="8.2" fill="${C.cya}" style="paint-order:stroke;stroke:rgba(5,11,24,0.9);stroke-width:2.6px;">${l2}` : ""}</text>`;
    const dot = st.principale
      ? `<circle cx="${x}" cy="${y}" r="10.5" fill="none" stroke="${C.gol}" stroke-width="1" opacity="0.55"/><circle cx="${x}" cy="${y}" r="5.6" fill="${C.gol}" stroke="rgba(5,11,24,0.85)" stroke-width="1.4"/>`
      : `<circle cx="${x}" cy="${y}" r="3.6" fill="${st.tipo === "vetta" ? C.vio : "#FFFFFF"}" stroke="rgba(5,11,24,0.85)" stroke-width="1.2"/>`;
    return `${dot}${lab}`;
  }).join("\n");

  /* colonna destra: vento in quota, scala km/h, metadati */
  const dir = M.ventoDir ?? "—", kmh = M.ventoKmh ?? null;
  const rot = DIR_DEG[dir] !== undefined ? DIR_DEG[dir] + 180 : 0;
  const barX = 424, barY0 = 60, barY1 = 180, barW = 17;
  const stops = [[0, "#38BDF8"], [0.33, C.emi], [0.58, C.gol], [0.8, C.amb], [1, C.ros]].map(([o, c]) => `<stop offset="${o * 100}%" stop-color="${c}"/>`).join("");
  const ticks = [];
  for (let v = 0; v <= (M.scalaMax ?? 60); v += 15) {
    const y = barY1 - (v / (M.scalaMax ?? 60)) * (barY1 - barY0);
    ticks.push(`<line x1="${barX + barW}" y1="${y}" x2="${barX + barW + 3.6}" y2="${y}" stroke="${C.t3}" stroke-width="1"/>
      <text x="${barX + barW + 5.6}" y="${y + 2.8}" font-size="8.4" fill="${C.t2}" font-family="Inter" font-weight="600">${v}</text>`);
  }
  /* colonna sinistra: nord + scala 20 km */
  const km20 = 20 * s;
  return `<svg class="svg-mappa" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="mBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B1B33"/><stop offset="0.55" stop-color="#0D2340"/><stop offset="1" stop-color="#0A1E36"/></linearGradient>
      <linearGradient id="mKmh" x1="0" y1="1" x2="0" y2="0">${stops}</linearGradient>
      <marker id="mArw" viewBox="0 0 10 10" refX="6.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="rgba(125,211,252,0.85)"/></marker>
      <clipPath id="mClip"><rect x="${mx0}" y="${my0}" width="${mx1 - mx0}" height="${my1 - my0}" rx="7"/></clipPath>
    </defs>
    <rect x="${mx0}" y="${my0}" width="${mx1 - mx0}" height="${my1 - my0}" rx="7" fill="url(#mBg)" stroke="rgba(125,211,252,0.22)" stroke-width="1"/>
    <g clip-path="url(#mClip)">${contorni}${creste}${valle}${flow}
      <text x="${X(7.55)}" y="${Y(44.66) + 4}" font-family="Inter" font-style="italic" font-weight="700" font-size="12.5" fill="rgba(125,211,252,0.55)">${esc(M.valle ?? "")}</text>
      <text x="${mx0 + 10}" y="${my1 - 8}" font-family="Inter" font-weight="600" font-size="7.6" fill="rgba(125,211,252,0.5)">rilievo illustrativo · ${esc(M.quota ?? "2.000 m")}</text>
    </g>
    ${siti}
    <!-- colonna sinistra: bussola + scala km reale -->
    <g transform="translate(28,56)"><circle r="17" fill="rgba(10,20,40,0.6)" stroke="rgba(125,211,252,0.3)" stroke-width="1"/>
      <path d="M0 -12 L4.6 8 L0 3.6 L-4.6 8 Z" fill="${C.tx}"/><text x="0" y="-19.5" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="9.5" fill="${C.tx}">N</text></g>
    <g transform="translate(6,186)">
      <line x1="0" y1="0" x2="${km20.toFixed(1)}" y2="0" stroke="${C.tx}" stroke-width="2.2"/>
      <line x1="0" y1="-3.4" x2="0" y2="3.4" stroke="${C.tx}" stroke-width="2.2"/><line x1="${km20.toFixed(1)}" y1="-3.4" x2="${km20.toFixed(1)}" y2="3.4" stroke="${C.tx}" stroke-width="2.2"/>
      <text x="${(km20 / 2).toFixed(1)}" y="-5" text-anchor="middle" font-size="8.4" fill="${C.t2}" font-family="Inter" font-weight="600">20 km</text></g>
    <!-- colonna destra: vento in quota -->
    <g transform="translate(318,14)">
      <rect x="0" y="0" width="152" height="44" rx="7" fill="rgba(52,211,153,0.1)" stroke="rgba(52,211,153,0.38)" stroke-width="1"/>
      <g transform="translate(24,22) rotate(${rot.toFixed(1)})"><path d="M0 -13 L6 9 L0 4.6 L-6 9 Z" fill="${C.emi2}"/></g>
      <text x="44" y="17" font-family="Montserrat" font-weight="800" font-size="14.5" fill="${C.tx}">${kmh !== null ? esc(String(kmh)) : "?"} km/h</text>
      <text x="44" y="30" font-family="Inter" font-weight="600" font-size="8.8" fill="${C.t2}">da ${esc(dir)} · a ${esc(M.quota ?? "2.000 m")}</text>
      <text x="44" y="39.5" font-family="Inter" font-weight="500" font-size="7.6" fill="${C.t3}">freccia = verso del flusso</text>
    </g>
    <g transform="translate(352,${barY0 - 12})"><rect width="34" height="12" rx="4" fill="rgba(10,20,40,0.85)"/><text x="17" y="8.8" text-anchor="middle" font-size="8.4" fill="${C.t2}" font-family="Montserrat" font-weight="700">km/h</text></g>
    <rect x="${barX}" y="${barY0}" width="${barW}" height="${barY1 - barY0}" rx="4" fill="url(#mKmh)" stroke="rgba(238,246,255,0.5)" stroke-width="1"/>
    ${ticks.join("\n")}
    <text x="466" y="192" text-anchor="end" font-size="8" fill="${C.t3}" font-family="Inter" font-weight="600">Modello: ${esc(M.modello ?? "—")}</text>
    <text x="466" y="202" text-anchor="end" font-size="8" fill="${C.t3}" font-family="Inter" font-weight="600">Validità: ${esc(M.validita ?? "—")}</text>
  </svg>`;
}

/* ── PROFILO TERMO E STRATI ── */
function svgProfilo() {
  const P = R.profilo;
  if (!P?.temperatura?.length) return NONDISP("Profilo termico non disponibile");
  const W = 470, H = 205;
  const px0 = 34, px1 = 330, py0 = 180, py1 = 22;
  const X = (t) => px0 + ((t - P.xMin) / (P.xMax - P.xMin)) * (px1 - px0);
  const Y = (q) => py0 - (q / P.yMax) * (py0 - py1);
  const line = (pts) => pts.map((p, i) => `${i === 0 ? "M" : "L"}${X(p.t).toFixed(1)} ${Y(p.q).toFixed(1)}`).join(" ");
  const qTicks = [0, 1000, 2000, 3000, 4000].map((q) => `
    <line x1="${px0}" y1="${Y(q)}" x2="${px1}" y2="${Y(q)}" stroke="rgba(125,211,252,0.12)" stroke-width="0.9"/>
    <text x="${px0 - 4.5}" y="${Y(q) + 2.8}" text-anchor="end" font-size="8.2" fill="${C.t3}" font-family="Inter" font-weight="600">${q === 0 ? "0" : fmt(q)}</text>`).join("\n");
  const tTicks = [-10, 0, 10, 20, 30].map((t) => `
    <text x="${X(t)}" y="${py0 + 9.5}" text-anchor="middle" font-size="8.4" fill="${t >= 20 ? C.ros : C.t2}" font-family="Inter" font-weight="700">${t}</text>`).join("\n");
  const ptLbl = (p, col, dy = -4.4) => `<text x="${X(p.t) + 5}" y="${Y(p.q) + dy}" font-size="8.4" fill="${col}" font-family="Montserrat" font-weight="700" style="paint-order:stroke;stroke:rgba(5,11,24,0.85);stroke-width:2.4px;">${fmt(p.t)}°</text>`;
  const tPts = P.temperatura.map((p) => `<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.q).toFixed(1)}" r="2.9" fill="${C.gol}" stroke="rgba(5,11,24,0.9)" stroke-width="1"/>${ptLbl(p, C.gol)}`).join("\n");
  const dPts = (P.rugiada ?? []).map((p) => `<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.q).toFixed(1)}" r="2.3" fill="${C.cya}" stroke="rgba(5,11,24,0.9)" stroke-width="1"/>`).join("\n");
  const zx = X(0);
  /* colonna destra: note dal report + zero termico */
  const notaBox = (txt, y, h, col, bg, bd) => {
    const lines = String(txt).split("\n");
    return `<rect x="340" y="${y}" width="126" height="${h}" rx="6" fill="${bg}" stroke="${bd}" stroke-width="1"/>` +
      lines.map((l, i) => `<text x="347" y="${y + 11.5 + i * 9.6}" font-size="8.4" fill="${col}" font-family="Inter" font-weight="600">${esc(l)}</text>`).join("");
  };
  return `<svg class="svg-profilo" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id="pfArea" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.amb}" stop-opacity="0.30"/><stop offset="1" stop-color="${C.gol}" stop-opacity="0.06"/></linearGradient></defs>
    <rect x="${px0}" y="${Y(P.zonaBassaFinoA ?? 1300)}" width="${px1 - px0}" height="${py0 - Y(P.zonaBassaFinoA ?? 1300)}" fill="rgba(251,191,36,0.07)"/>
    <rect x="${px0}" y="${py1}" width="${px1 - px0}" height="${Y(P.zonaAltaDa ?? 2200) - py1}" fill="rgba(125,211,252,0.075)"/>
    ${qTicks}
    <path d="${line(P.temperatura)} L${X(P.temperatura[P.temperatura.length - 1].t).toFixed(1)} ${py0} L${X(P.temperatura[0].t).toFixed(1)} ${py0} Z" fill="url(#pfArea)"/>
    ${P.rugiada?.length ? `<path d="${line(P.rugiada)}" fill="none" stroke="${C.cya}" stroke-width="2.1" stroke-dasharray="5 3.4" stroke-linejoin="round"/>` + dPts : ""}
    <path d="${line(P.temperatura)}" fill="none" stroke="${C.gol}" stroke-width="2.7" stroke-linejoin="round"/>
    ${tPts}
    <line x1="${px0}" y1="${Y(P.zeroTermico)}" x2="${px1}" y2="${Y(P.zeroTermico)}" stroke="${C.emi}" stroke-width="1.4" stroke-dasharray="7 4" opacity="0.9"/>
    ${tTicks}
    <text x="${px0 - 24}" y="${py1 - 8}" font-size="8.6" fill="${C.t3}" font-family="Inter" font-weight="700">Quota (m)</text>
    <text x="${px1}" y="${py0 + 20}" text-anchor="end" font-size="8.6" fill="${C.t3}" font-family="Inter" font-weight="700">Temperatura (°C)</text>
    <g font-family="Inter" font-weight="600" font-size="8.2">
      <line x1="70" y1="10" x2="84" y2="10" stroke="${C.gol}" stroke-width="2.6"/><text x="88" y="12.6" fill="${C.t2}">Temperatura</text>
      ${P.rugiada?.length ? `<line x1="156" y1="10" x2="170" y2="10" stroke="${C.cya}" stroke-width="2.6" stroke-dasharray="5 3.2"/><text x="174" y="12.6" fill="${C.t2}">Punto di rugiada</text>` : ""}
    </g>
    <g font-family="Inter" font-weight="600" font-size="8">
      <text x="${px0 + 5}" y="${Y(P.zonaBassaFinoA ?? 1300) - 4}" fill="rgba(251,191,36,0.75)">strati bassi (calore)</text>
      <text x="${px0 + 5}" y="${Y(P.zonaAltaDa ?? 2200) - 4}" fill="rgba(125,211,252,0.75)">strati alti</text>
    </g>
    ${notaBox(P.nota1 ?? "", 24, 22, C.t2, "rgba(125,211,252,0.08)", "rgba(125,211,252,0.3)")}
    ${notaBox(P.nota2 ?? "", 52, 30, C.t2, "rgba(251,191,36,0.08)", "rgba(251,191,36,0.3)")}
    ${notaBox(`Zero termico\n${fmt(P.zeroTermico)} m`, 88, 22, C.emi2, "rgba(52,211,153,0.1)", "rgba(52,211,153,0.4)")}
    <line x1="${zx}" y1="${py0}" x2="${zx}" y2="${py1}" stroke="rgba(238,246,255,0.3)" stroke-width="1"/>
  </svg>`;
}

function profiloDerive() {
  const out = [];
  if (D.gradBasso !== null) out.push(dchip(`Gradiente <em>0 → 2.000 m</em>: ${fmt(D.gradBasso, 2)} °C/100 m`, "y"));
  if (D.gradAlto !== null) out.push(dchip(`<em>2.000 → 4.000 m</em>: ${fmt(D.gradAlto, 2)} °C/100 m`, "y"));
  if (D.spreadMin !== undefined) out.push(dchip(`Spread T–Td minimo ≈ ${fmt(D.spreadMin)}° a ${D.spreadQuota} m`, "g"));
  if (R.profilo?.zeroTermico) out.push(dchip(`Zero termico: <em>${fmt(R.profilo.zeroTermico)} m</em>`));
  return out.join("\n") || NONDISP();
}

function indiciRows() {
  const list = R.indici;
  if (!Array.isArray(list) || !list.length) return NONDISP("Indici non disponibili");
  const segCls = (lv) => (lv === 1 ? "on1" : lv === 2 ? "on2" : "on3");
  return list.map((it) => {
    const lv = Math.max(0, Math.min(3, it.livello ?? 0));
    const segs = [0, 1, 2].map((k) => `<b class="${k < lv ? segCls(lv) : ""}"></b>`).join("");
    return `<div class="i-row"><span class="i-v">${esc(it.voce)}</span><span class="i-seg">${segs}</span><span class="i-n">${lv}/3</span></div>`;
  }).join("\n");
}

function termicheTiles() {
  const list = R.termiche;
  if (!Array.isArray(list) || !list.length) return NONDISP();
  return list.map((t) => `
    <div class="t-tile"><div class="t-ico">${iconSvg(t.icona)}</div>
      <div><div class="t-lb">${esc(t.etichetta)}</div><div class="t-vl">${esc(t.valore)}</div>${t.nota ? `<div class="t-nt">${esc(t.nota)}</div>` : ""}</div>
    </div>`).join("\n");
}

function ventoRows() {
  const V = R.ventoLivelli;
  if (!Array.isArray(V) || !V.length) return NONDISP("Vento ai livelli non disponibile");
  const KMAX = Math.max(30, ...V.map((v) => v.kmh));
  const arrow = (deg, col) => `<svg class="v-ar" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(${deg.toFixed(1)} 20 20)"><path d="M20 5 L27 27 L20 22.4 L13 27 Z" fill="${col}"/></g></svg>`;
  const rows = V.map((v) => {
    const deg = (DIR_DEG[v.dir] ?? 0) + 180;
    const col = windColor(v.kmh);
    return `<div class="v-row"><span class="v-q">${esc(v.quota)}</span>${arrow(deg, col)}<span class="v-d">da ${esc(v.dir)}</span>
      <span class="v-track"><span class="v-fill" style="width:${Math.max(4, (v.kmh / KMAX) * 100).toFixed(1)}%;background:linear-gradient(90deg, ${col}66, ${col});"></span></span>
      <span class="v-k">${esc(String(v.kmh))} <small>km/h</small></span></div>`;
  }).join("\n");
  return rows;
}

function ventoDerive() {
  const out = [];
  if (D.prevalente) out.push(dchip(`Prevalente: <em>${esc(D.prevalente)}</em>`));
  if (D.ventoMax && D.ventoMin) out.push(dchip(`Massimo: <em>${fmt(D.ventoMax.kmh)} km/h a ${esc(D.ventoMax.quota)}</em> (+${fmt(D.ventoStep, 1)} per livello)`, "y"));
  return out.join("\n") || NONDISP();
}

function crossPunti() {
  const list = R.cross?.punti;
  if (!Array.isArray(list) || !list.length) return NONDISP();
  return list.map((p) => `<div class="c-pt"><span class="c-ck">${icoCheck}</span><div class="c-tx">${esc(p)}</div></div>`).join("\n");
}

function cumuliTiles() {
  const list = R.cumuli?.ore;
  if (!Array.isArray(list) || !list.length) return NONDISP("Probabilità cumuli non disponibile");
  const ring = (pct) => {
    const r = 10.6, circ = 2 * Math.PI * r, col = pct < 30 ? C.cya : pct < 60 ? C.gol : C.ros;
    return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <circle cx="15" cy="15" r="${r}" fill="rgba(5,11,24,0.55)" stroke="rgba(255,255,255,0.28)" stroke-width="3.4"/>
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
  if (!D.cumuliPicco) return "";
  return `Picco di probabilità: <em>${fmt(D.cumuliPicco.percent)}%</em> alle <em>${esc(D.cumuliPicco.ora)}</em> — calcolato sui ${fmt(R.cumuli.ore.length)} valori orari del report`;
}

function consigliRows() {
  const list = R.consigli;
  if (!Array.isArray(list) || !list.length) return NONDISP();
  return list.map((c) => `<div class="k-row"><span class="k-ico">${iconSvg(c.icona)}</span><div class="k-tx">${esc(c.testo)}</div></div>`).join("\n");
}

/* ═══════════════════════════ COMPOSIZIONE ═══════════════════════════ */
const TPL = fs.readFileSync(path.join(ROOT, "template.html"), "utf8");
const tokens = {
  "{{STARS}}": stars(),
  "{{HERO_IMG}}": esc(R.foto?.hero ?? ""),
  "{{SLOGAN}}": esc(R.brand?.slogan ?? ""),
  "{{TAGLINE}}": esc(R.brand?.tagline ?? ""),
  "{{LOCALITA}}": esc(R.localita ?? "—"),
  "{{DATA}}": esc(R.data ?? "—"),
  "{{AGGIORNAMENTO}}": esc(R.aggiornamento ?? "—"),
  "{{ICONA_CLOCK}}": icoClock,
  "{{PARAPENDIO_SILUETTA}}": paragliderFly,
  "{{ICONA_PARAPENDIO_V}}": icoInline("parapendio"),
  "{{ICONA_CLOCK_G}}": icoClockGold,
  "{{LOGO_RABBIT}}": rabbit,
  "{{STATS_TILES}}": safe(statsTiles, "riepilogo"),
  "{{VERDETTO_TITOLO}}": nl2br(R.verdetto?.titolo ?? ""),
  "{{VERDETTO_TESTO}}": esc(R.verdetto?.testo ?? ""),
  "{{SVG_ANDAMENTO}}": safe(svgAndamento, "andamento"),
  "{{ANDAMENTO_TESTO}}": esc(R.andamento?.testo ?? ""),
  "{{MAPPA_TITOLO}}": esc(R.mappa?.titolo ?? "MAPPA DEL VENTO"),
  "{{SVG_MAPPA}}": safe(svgMappa, "mappa"),
  "{{DISTANZE_NOTE}}": esc(D.distanze || "—"),
  "{{PROFILO_TITOLO}}": esc(R.profilo?.titolo ?? "PROFILO TERMO E STRATI"),
  "{{SVG_PROFILO}}": safe(svgProfilo, "profilo"),
  "{{PROFILO_DERIVE}}": safe(profiloDerive, "profilo-derive"),
  "{{INDICI_ROWS}}": safe(indiciRows, "indici"),
  "{{TERMICHE_TILES}}": safe(termicheTiles, "termiche"),
  "{{VENTO_ROWS}}": safe(ventoRows, "ventoLivelli"),
  "{{VENTO_DERIVE}}": safe(ventoDerive, "vento-derive"),
  "{{CROSS_PUNTI}}": safe(crossPunti, "cross"),
  "{{CROSS_FINESTRA_LABEL}}": nl2br(R.cross?.finestraEtichetta ?? ""),
  "{{CROSS_FINESTRA}}": esc(R.cross?.finestra ?? "—"),
  "{{CUMULI_TITOLO}}": esc(R.cumuli?.titolo ?? "PROBABILITÀ DI CUMULI"),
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
