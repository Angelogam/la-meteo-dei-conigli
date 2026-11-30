#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
   GENERATORE LOCANDINE «LA METEO DEI CONIGLI» — modello definitivo
   Uso:  node generate.mjs [report.json]
   Legge il report, riempie template.html e produce in out/:
     - locandina.png      (PNG 300 DPI, A4)
     - locandina-A4.pdf   (PDF vettoriale, A4)
     - locandina-A3.pdf   (PDF vettoriale, A3 per la stampa)
   Nessun dato inventato: tutto ciò che compare proviene dal report JSON.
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

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nl2br = (s) => esc(s).replace(/\n/g, "<br>");
const navy = "#123B6D", blue = "#2F80ED", gold = "#F7C948", green = "#27AE60", muted = "#5A6B82";

/* Sezione senza dati: si segnala, non si inventa nulla (modello dati §5). */
const NONDISP = (msg) => `<div style="flex:1;display:flex;align-items:center;justify-content:center;font-size:2.7mm;font-weight:600;color:${muted};text-align:center;padding:2mm;">${esc(msg ?? "Dato non disponibile per questo report")}</div>`;

/* ─────────────────────────── ICONE VETTORIALI ─────────────────────────── */
function icon(name) {
  const wrap = (vb, body) => `<svg viewBox="0 0 ${vb} ${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  switch (name) {
    case "sole": return wrap(40, `<circle cx="20" cy="20" r="8.4" fill="#F5B942"/>
      ${Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;const x1=20+Math.cos(a)*11,y1=20+Math.sin(a)*11,x2=20+Math.cos(a)*15.5,y2=20+Math.sin(a)*15.5;return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#F5B942" stroke-width="3" stroke-linecap="round"/>`}).join("")}`);
    case "termometro": return wrap(40, `<rect x="16" y="6" width="8" height="20" rx="4" fill="none" stroke="#E23B3B" stroke-width="3"/><circle cx="20" cy="30" r="7" fill="#E23B3B"/><rect x="18" y="16" width="4" height="13" rx="2" fill="#E23B3B"/>`);
    case "montagna": return wrap(40, `<path d="M3 32 L15 12 L21 22 L26 9 L37 32 Z" fill="#2F80ED"/><path d="M15 12 L17.5 16.5 L15 19 L12.5 16 Z" fill="#fff"/><path d="M26 9 L29.5 15 L26 18 L23 13.5 Z" fill="#fff"/><path d="M3 32 L15 12 L21 22 L26 9 L37 32" fill="none" stroke="#123B6D" stroke-width="2" stroke-linejoin="round"/>`);
    case "vento": return wrap(40, `<g fill="none" stroke="#2F80ED" stroke-width="3" stroke-linecap="round">
      <path d="M6 13 H24"/><path d="M6 20 H30 C33.5 20 33.5 25 30 25 C27 25 27 21.5 29.5 20.5"/>
      <path d="M6 27 H21 C24.5 27 24.5 32 21 32 C18.5 32 18.5 29 20 27.8"/></g>`);
    case "pioggia": return wrap(40, `<path d="M11 22 a6.5 6.5 0 0 1 1.2-12.9 A9 9 0 0 1 29.4 11.8 A6.2 6.2 0 0 1 28 22 Z" fill="#2F80ED"/>
      <line x1="14" y1="26" x2="12.4" y2="31" stroke="#2F80ED" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="20" y1="26" x2="18.4" y2="31" stroke="#2F80ED" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="26" y1="26" x2="24.4" y2="31" stroke="#2F80ED" stroke-width="2.6" stroke-linecap="round"/>`);
    case "sole-nuvola": return wrap(40, `<circle cx="14" cy="14" r="6.4" fill="#F5B942"/>
      ${Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;const x1=14+Math.cos(a)*8.4,y1=14+Math.sin(a)*8.4,x2=14+Math.cos(a)*11.4,y2=14+Math.sin(a)*11.4;return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#F5B942" stroke-width="2.2" stroke-linecap="round"/>`}).join("")}
      <path d="M15 30 a5 5 0 0 1 1-9.9 A7 7 0 0 1 29.6 21.5 A4.8 4.8 0 0 1 28.6 30 Z" fill="#7FA9D9"/>`);
    case "luna": return wrap(40, `<path d="M27 8.5 A13.5 13.5 0 1 0 27 31.5 A15.5 15.5 0 0 1 27 8.5 Z" fill="#1F4E8C"/>`);
    case "ascendenza": return wrap(40, `<g fill="none" stroke="#2F80ED" stroke-width="3" stroke-linecap="round">
      <path d="M10 30 C 8 24, 12 20, 10 12 M10 12 L6.6 16 M10 12 L13.4 16"/>
      <path d="M20 32 C 18 25, 22 21, 20 10 M20 10 L16.6 14 M20 10 L23.4 14"/>
      <path d="M30 30 C 28 24, 32 20, 30 12 M30 12 L26.6 16 M30 12 L33.4 16"/></g>`);
    case "manica": return wrap(40, `<line x1="7" y1="30" x2="7" y2="8" stroke="#123B6D" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M9 9 L34 6 L31 12 L9 15 Z" fill="#E23B3B"/>
      <path d="M9 15 L31 13 L33.5 19 L9 21 Z" fill="#fff" stroke="#E23B3B" stroke-width="1.6"/>
      <path d="M9 21 L32 20 L34 24.5 L9 26 Z" fill="#E23B3B"/>`);
    case "parapendio": return wrap(40, `<path d="M5 14 A15 11 0 0 1 35 14 L31.5 15 A11.5 8.5 0 0 0 8.5 15 Z" fill="#123B6D"/>
      <line x1="12" y1="15" x2="19" y2="24" stroke="#123B6D" stroke-width="1.6"/><line x1="28" y1="15" x2="21" y2="24" stroke="#123B6D" stroke-width="1.6"/>
      <circle cx="20" cy="26.5" r="3.4" fill="#123B6D"/><path d="M16.5 31.5 L20 28.5 L23.5 31.5" fill="none" stroke="#123B6D" stroke-width="2" stroke-linecap="round"/>`);
    case "turbolenza": return wrap(40, `<g fill="none" stroke="#123B6D" stroke-width="2.8" stroke-linecap="round">
      <path d="M5 13 H18 C21 13 21 17 18 17 H12"/><path d="M5 21 H26 C29 21 29 25 26 25 H14"/>
      <path d="M5 29 H20 C23 29 23 33 20 33 H10"/></g>`);
    case "nuvola": return wrap(40, `<path d="M10.5 28 a6.5 6.5 0 0 1 1.2-12.9 A9 9 0 0 1 29 11.8 A6.2 6.2 0 0 1 27.8 28 Z" fill="#123B6D"/>`);
    case "casco": return wrap(40, `<path d="M6 24 a14 12 0 0 1 28 0 l-3 3 H9 Z" fill="#123B6D"/>
      <rect x="6" y="25.5" width="28" height="3" rx="1.5" fill="#2F80ED"/>
      <path d="M20 12 v-4 M14.5 13.5 l-2.5-3.5 M25.5 13.5 l2.5-3.5" stroke="#123B6D" stroke-width="1.8" stroke-linecap="round"/>`);
    case "cuore": return wrap(40, `<path d="M20 34 C 8 25, 5 17, 9 11 C 12.5 6.5, 18 8, 20 12 C 22 8, 27.5 6.5, 31 11 C 35 17, 32 25, 20 34 Z" fill="none" stroke="#123B6D" stroke-width="2.8"/>
      <path d="M14 24 L18 18 L21 22 L25 15" fill="none" stroke="#123B6D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
    default: return "";
  }
}

/* ─────────────────────────── LOGO ─────────────────────────── */
function logoHeader() {
  return `<svg viewBox="0 0 200 64" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 44 L30 16 L40 30 L48 18 L64 44 Z" fill="#163E74"/>
    <path d="M30 16 L34.5 23 L30 27 L25.5 21.5 Z" fill="#fff"/>
    <path d="M48 18 L52.5 25 L48 29 L44 23 Z" fill="#fff"/>
    <path d="M52 14 A14 10 0 0 1 76 18" fill="none" stroke="#F0803C" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M6 47 C 22 41, 46 41, 66 47" fill="none" stroke="#2F80ED" stroke-width="5" stroke-linecap="round"/>
    <text x="72" y="26" font-family="Montserrat" font-weight="900" font-size="17.5" fill="#163E74" letter-spacing="0.5">LA METEO</text>
    <text x="72" y="45" font-family="Montserrat" font-weight="900" font-size="17.5" fill="#163E74" letter-spacing="0.5">DEI CONIGLI</text>
    <text x="73" y="58" font-family="Inter" font-weight="600" font-style="italic" font-size="9.5" fill="#2F5A93">Previsioni per chi vola</text>
  </svg>`;
}
function logoFooter() {
  return `<svg viewBox="0 0 134 46" xmlns="http://www.w3.org/2000/svg" style="width:38mm;height:13mm;display:block;margin:0 auto;">
    <path d="M4 30 L20 12 L27 21 L32 14 L43 30 Z" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M20 12 L22.8 16.6 L20 19.4 L17.4 15.8 Z" fill="#fff"/>
    <path d="M32 14 L35 19 L32 21.6 L29.4 17.6 Z" fill="#fff"/>
    <path d="M35 10 A10 7.5 0 0 1 53 13" fill="none" stroke="#F7C948" stroke-width="3.6" stroke-linecap="round"/>
    <text x="58" y="21" font-family="Montserrat" font-weight="800" font-size="11" fill="#fff" letter-spacing="0.6">LA METEO</text>
    <text x="58" y="34" font-family="Montserrat" font-weight="800" font-size="11" fill="#fff" letter-spacing="0.6">DEI CONIGLI</text>
  </svg>
  <div class="tg">${esc(R.brand.tagline)}</div>`;
}

/* ─────────────────────────── FRAMMENTI ─────────────────────────── */
function statsTiles() {
  return R.riepilogo.map((s) => {
    const val = s.suffisso !== undefined ? `${esc(s.valore)}<small>${esc(s.suffisso)}</small>` : esc(s.valore);
    const seconda = s.seconda ? `<div class="lbl" style="margin-top:0.8mm;font-size:2.9mm;">${esc(s.seconda)}</div><div class="lbl" style="margin-top:0.4mm;font-size:2.3mm;color:${muted};">${nl2br(s.etichetta)}</div>` : `<div class="lbl">${nl2br(s.etichetta)}</div>`;
    return `<div class="stat"><div class="main">${icon(s.icona)}<div class="val">${val}</div></div>${seconda}</div>`;
  }).join("\n");
}

function oreRow() {
  if (!R.andamento.ore?.length) return NONDISP("Previsioni orarie non disponibili");
  return R.andamento.ore.map((o) =>
    `<div class="ore-col"><div class="h">${esc(o.ora)}</div><div class="ico">${icon(o.icona)}</div><div class="t">${esc(o.temp)}</div></div>`
  ).join("\n");
}

function indiciRows() {
  if (!R.indici?.length) return NONDISP("Indici non disponibili");
  return R.indici.map((it) => {
    const dots = [0, 1, 2].map((k) => `<i class="${k < it.livello ? (it.livello === 1 && k === 0 ? "mid" : "on") : "off"}"></i>`).join("");
    return `<div class="row"><span class="v">${esc(it.voce)}</span><span class="dots">${dots}</span></div>`;
  }).join("\n");
}

function termicheTiles() {
  if (!R.termiche?.length) return NONDISP();
  return R.termiche.map((t) =>
    `<div class="tile"><div class="ico">${icon(t.icona)}</div><div class="lb">${esc(t.etichetta)}</div><div class="vl">${esc(t.valore)}</div>${t.nota ? `<div class="nt">${esc(t.nota)}</div>` : ""}</div>`
  ).join("\n");
}

function ventoCols() {
  const arrow = `<svg class="ar" viewBox="0 0 20 20"><path d="M4 4 L15 15 M15 6.5 L15 15 L6.5 15" fill="none" stroke="#123B6D" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (!R.ventoLivelli?.length) return NONDISP();
  return R.ventoLivelli.map((v) =>
    `<div class="col"><div class="q">${esc(v.quota)}</div>${arrow}<div class="d">${esc(v.dir)}</div><div class="k">${esc(v.kmh)} km/h</div></div>`
  ).join("\n");
}

function crossPunti() {
  const ck = `<svg class="ck" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9.5" fill="#27AE60"/><path d="M5.5 10.3 L8.8 13.6 L14.8 6.6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (!R.cross.punti?.length) return NONDISP();
  return R.cross.punti.map((p) => `<div class="pt">${ck}<div class="tx">${esc(p)}</div></div>`).join("\n");
}

function cumuliTiles() {
  if (!R.cumuli.ore?.length) return NONDISP();
  return R.cumuli.ore.map((c) => {
    const u = R.foto.cieli[c.foto] ?? "";
    return `<div class="tile"><div class="foto" style="background-image:url('${u}'); background-position:${c.zoom}; background-size:175% auto;"></div>
      <div class="dati"><div class="h">${esc(c.ora)}</div><div class="p">${esc(c.percent)}%</div></div></div>`;
  }).join("\n");
}

function consigliRows() {
  if (!R.consigli?.length) return NONDISP();
  return R.consigli.map((c) =>
    `<div class="row"><div class="ic">${icon(c.icona)}</div><div class="tx">${esc(c.testo)}</div></div>`
  ).join("\n");
}

/* ─────────────────────────── MAPPA DEL VENTO (SVG) ─────────────────────────── */
function svgMappa() {
  const M = R.mappa;
  const W = 494, H = 425;
  const { latN, latS, lonW, lonE } = M.area;
  const X = (lon) => ((lon - lonW) / (lonE - lonW)) * W;
  const Y = (lat) => ((latN - lat) / (latN - latS)) * H;
  const kmX = ((lonE - lonW) * 111 * Math.cos(((latN + latS) / 2) * Math.PI / 180)) / W; // km per px orizzontale

  /* rilievo: creste alpine a ovest/nord, valle diagonale, colline verde */
  const creste = [
    "M0 0 L26 0 L20 34 L34 62 L22 88 L36 120 L18 150 L30 186 L12 220 L0 208 Z",
    "M26 0 L60 6 L48 40 L58 74 L40 108 L52 140 L36 176 L46 210 L28 240 L18 220 L30 186 L36 120 L22 88 L34 62 L20 34 Z",
    "M60 6 L86 16 L72 52 L82 92 L60 128 L70 166 L52 210 L62 250 L40 276 L28 240 L46 210 L36 176 L52 140 L40 108 L58 74 L48 40 Z",
    "M0 208 L12 220 L28 240 L40 276 L54 312 L44 348 L54 386 L38 420 L20 400 L0 380 Z",
  ];
  /* nevi sulle vette principali (Monviso a O): cappelli triangolari con base a zigzag */
  const cap = (x, y) => `M${x - 6} ${y + 12} L${x} ${y} L${x + 6} ${y + 12} L${x + 3} ${y + 8.5} L${x} ${y + 11} L${x - 3} ${y + 8.5} Z`;
  const nevi = [cap(26, 22), cap(53, 28), cap(77, 40), cap(39, 52)];
  /* chilometri→px per streamline: vento WNW → flusso verso ESE */
  const flow = [];
  for (let i = 0; i < 10; i++) {
    const y0 = 30 + i * 39 + (i % 3) * 7;
    const d = `M-20 ${y0} C 80 ${y0 - 18}, 160 ${y0 + 20}, 240 ${y0 + 2} S 420 ${y0 - 14}, 530 ${y0 + 22}`;
    flow.push(`<path d="${d}" fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="2.1" marker-end="url(#arw)"/>`);
  }
  /* pozze di vento azzurre in valle (come nel riferimento) */
  const pozze = [
    `<ellipse cx="185" cy="235" rx="46" ry="24" fill="rgba(70,150,200,0.35)"/>`,
    `<ellipse cx="300" cy="285" rx="56" ry="30" fill="rgba(70,150,200,0.30)"/>`,
    `<ellipse cx="130" cy="305" rx="40" ry="22" fill="rgba(70,150,200,0.28)"/>`,
    `<ellipse cx="410" cy="310" rx="52" ry="28" fill="rgba(70,150,200,0.26)"/>`,
  ];
  /* boschi puntinati */
  let boschi = "";
  for (let i = 0; i < 110; i++) {
    const x = (i * 97) % 470 + 8, y = (i * 53) % 400 + 10;
    if (Math.hypot(x - 240, y - 280) < 55) continue; // libera la valle
    boschi += `<circle cx="${x}" cy="${y}" r="2.6" fill="rgba(24,80,45,0.5)"/>`;
  }
  /* valle po: nastro chiaro diagonale da Monviso alla pianura (asse reale della valle) */
  const valle = `<path d="M${X(7.05)} ${Y(44.72)} C ${X(7.3)} ${Y(44.74)}, ${X(7.5)} ${Y(44.66)}, ${X(7.7)} ${Y(44.48)} S ${X(7.88)} ${Y(44.32)}, ${X(7.98)} ${Y(44.24)}" fill="none" stroke="rgba(228,238,222,0.42)" stroke-width="36" stroke-linecap="round"/>`;

  /* barra km/h verticale (0 in basso → 60 in alto) */
  const barX = W - 64, barY0 = 42, barY1 = 286, barW = 20;
  const stops = [[0, "#2B6CB0"], [0.33, "#27AE60"], [0.58, "#F2C94C"], [0.75, "#F2994A"], [0.92, "#EB5757"], [1, "#C0392B"]];
  const grad = stops.map(([o, c]) => `<stop offset="${o * 100}%" stop-color="${c}"/>`).join("");
  const ticks = [];
  for (let v = 0; v <= M.scalaMax; v += 10) {
    const y = barY1 - (v / M.scalaMax) * (barY1 - barY0);
    ticks.push(`<line x1="${barX + barW}" y1="${y}" x2="${barX + barW + 4}" y2="${y}" stroke="#fff" stroke-width="1.4"/>
      <text x="${barX + barW + 7}" y="${y + 3.2}" font-size="10.5" fill="#fff" font-family="Inter" font-weight="600">${v}</text>`);
  }

  /* siti con coordinate reali dal report */
  const sitiSvg = M.siti.map((s) => {
    const x = X(s.lon), y = Y(s.lat);
    const col = s.principale ? "#F7C948" : "#FFFFFF";
    const lbl = s.tipo === "vetta" ? [s.nome, s.elev] : [s.nome];
    const anchor = x > W - 80 ? "end" : (s.nome === "Monte viso" ? "start" : "start");
    const tx = anchor === "end" ? x - 9 : x + 9;
    const lines = lbl.map((t, i) => `<tspan x="${tx}" dy="${i === 0 ? 0 : 12}">${esc(t)}</tspan>`).join("");
    return `<circle cx="${x}" cy="${y}" r="${s.principale ? 5.5 : 4.5}" fill="${col}" stroke="rgba(9,32,64,0.55)" stroke-width="1.2"/>
      <text x="${tx}" y="${y - 6}" font-family="Montserrat" font-weight="700" font-size="11.5" fill="#fff" text-anchor="${anchor}" style="paint-order:stroke; stroke:rgba(9,32,64,0.75); stroke-width:2.6px;">${lines}</text>`;
  }).join("\n");

  const tenKm = 10 / kmX; // px per 10 km
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="terreno" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3E7D4E"/><stop offset="0.55" stop-color="#2E6B3E"/><stop offset="1" stop-color="#245B37"/></linearGradient>
      <linearGradient id="kmhBar" x1="0" y1="1" x2="0" y2="0">${grad}</linearGradient>
      <marker id="arw" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 Z" fill="rgba(255,255,255,0.9)"/>
      </marker>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#terreno)"/>
    ${creste.map((d) => `<path d="${d}" fill="#35703F"/>`).join("\n")}
    ${nevi.map((d) => `<path d="${d}" fill="rgba(255,255,255,0.85)"/>`).join("\n")}
    ${pozze.join("\n")}
    ${valle}
    ${boschi}
    ${flow.join("\n")}
    ${sitiSvg}
    <text x="${X(7.52)}" y="${Y(44.70)}" font-family="Inter" font-style="italic" font-weight="700" font-size="16" fill="rgba(255,255,255,0.95)" style="paint-order:stroke; stroke:rgba(9,32,64,0.5); stroke-width:3px;">${esc(M.valle)}</text>
    <rect x="${barX - 6}" y="${barY0 - 16}" width="${barW + 12}" height="16" rx="4" fill="#123B6D"/>
    <text x="${barX + 4}" y="${barY0 - 4}" font-size="10.5" fill="#fff" font-family="Montserrat" font-weight="800">km/h</text>
    <rect x="${barX}" y="${barY0}" width="${barW}" height="${barY1 - barY0}" rx="3" fill="url(#kmhBar)" stroke="rgba(255,255,255,0.85)" stroke-width="1.2"/>
    ${ticks.join("\n")}
    <g transform="translate(26,${H - 52})">
      <path d="M0 -14 L7 6 L0 1 L-7 6 Z" fill="#fff"/>
      <text x="0" y="20" font-family="Montserrat" font-weight="800" font-size="13" fill="#fff" text-anchor="middle">N</text>
    </g>
    <g transform="translate(58,${H - 26})">
      <line x1="0" y1="0" x2="${tenKm}" y2="0" stroke="#fff" stroke-width="2.6"/>
      <line x1="0" y1="-4" x2="0" y2="4" stroke="#fff" stroke-width="2.6"/>
      <line x1="${tenKm}" y1="-4" x2="${tenKm}" y2="4" stroke="#fff" stroke-width="2.6"/>
      <text x="${tenKm / 2}" y="-7" font-size="10.5" fill="#fff" text-anchor="middle" font-family="Inter" font-weight="600">10 km</text>
    </g>
    <text x="${W - 8}" y="${H - 34}" text-anchor="end" font-size="10" fill="#fff" font-family="Inter" font-weight="600" style="paint-order:stroke; stroke:rgba(9,32,64,0.6); stroke-width:2.4px;">Modello: ${esc(M.modello)}</text>
    <text x="${W - 8}" y="${H - 20}" text-anchor="end" font-size="10" fill="#fff" font-family="Inter" font-weight="600" style="paint-order:stroke; stroke:rgba(9,32,64,0.6); stroke-width:2.4px;">Validità: ${esc(M.validita)}</text>
  </svg>`;
}

/* ─────────────────────────── PROFILO TERMO (SVG) ─────────────────────────── */
function svgProfilo() {
  const P = R.profilo;
  const W = 460, H = 95;
  const px0 = 30, px1 = 330;           // °C da xMin a xMax
  const py0 = 84, py1 = 16;            // 0 m in basso, yMax in alto
  const X = (t) => px0 + ((t - P.xMin) / (P.xMax - P.xMin)) * (px1 - px0);
  const Y = (q) => py0 - (q / P.yMax) * (py0 - py1);
  const line = (pts) => pts.map((p, i) => `${i === 0 ? "M" : "L"}${X(p.t).toFixed(1)} ${Y(p.q).toFixed(1)}`).join(" ");
  const areaT = [...P.temperatura].reverse();
  const area = `${line(P.temperatura)} L${X(areaT[0].t).toFixed(1)} ${Y(areaT[0].q).toFixed(1)} ${areaT.slice(1).map((p) => `L${X(p.t).toFixed(1)} ${Y(p.q).toFixed(1)}`).join(" ")} Z`;
  const qTicks = [0, 1000, 2000, 3000, 4000].map((q) =>
    `<line x1="${px0}" y1="${Y(q)}" x2="${px1}" y2="${Y(q)}" stroke="#E4EAF2" stroke-width="1"/>
     <text x="${px0 - 4}" y="${Y(q) + 2.6}" text-anchor="end" font-size="7" fill="${navy}" font-family="Inter" font-weight="600">${q === 0 ? "0" : q.toLocaleString("it-IT")}</text>`).join("\n");
  const tTicks = [-10, 0, 10, 20, 30].map((t) =>
    `<text x="${X(t)}" y="${py0 + 8.5}" text-anchor="middle" font-size="7.4" fill="${[20, 30].includes(t) ? "#E23B3B" : navy}" font-family="Inter" font-weight="700">${t}</text>`).join("\n");
  const zx = X(0), zy = Y(P.zeroTermico);
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
    <rect x="${px0}" y="${Y(P.zonaBassaFinoA)}" width="${px1 - px0}" height="${py0 - Y(P.zonaBassaFinoA)}" fill="#CDEBD2" opacity="0.75"/>
    <rect x="${px0}" y="${py1}" width="${px1 - px0}" height="${Y(P.zonaAltaDa) - py1}" fill="#BBD7EE" opacity="0.65"/>
    ${qTicks}
    <path d="${area}" fill="#A9E2B4" opacity="0.4"/>
    <path d="${line(P.temperatura)}" fill="none" stroke="#E23B3B" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="${line(P.rugiada)}" fill="none" stroke="#2F80ED" stroke-width="2.4" stroke-linejoin="round"/>
    ${tTicks}
    <text x="${px0 - 24}" y="${py1 - 4}" font-size="7.4" fill="${navy}" font-family="Inter" font-weight="700">Quota (m)</text>
    <g font-family="Inter" font-weight="600" font-size="7.4" fill="${navy}">
      <line x1="66" y1="6" x2="80" y2="6" stroke="#E23B3B" stroke-width="2.4"/>
      <text x="84" y="8.6">Temperatura (°C)</text>
      <line x1="166" y1="6" x2="180" y2="6" stroke="#2F80ED" stroke-width="2.4"/>
      <text x="184" y="8.6">Punto di rugiada (°C)</text>
    </g>
    <g transform="translate(${Math.min(zx + 8, px1 - 96)},${Math.max(zy - 8, 18)})">
      <rect width="92" height="15" rx="4" fill="#fff" stroke="#C9D4E4"/>
      <text x="46" y="10.5" text-anchor="middle" font-size="8.2" fill="${navy}" font-family="Montserrat" font-weight="800">Zero termico ${P.zeroTermico.toLocaleString("it-IT")} m</text>
    </g>
    <g font-family="Inter" font-weight="700" font-size="8" fill="${navy}">
      <rect x="338" y="14" width="118" height="22" rx="3" fill="#F2F6FB"/>
      <text x="344" y="23">${esc(P.nota1.split("\n")[0])}</text>
      <text x="344" y="32">${esc(P.nota1.split("\n")[1] ?? "")}</text>
      <rect x="338" y="46" width="118" height="30" rx="3" fill="#F2F6FB"/>
      <text x="344" y="56">${esc(P.nota2.split("\n")[0])}</text>
      <text x="344" y="65">${esc(P.nota2.split("\n")[1] ?? "")}</text>
    </g>
  </svg>`;
}

/* ─────────────────────────── COMPOSIZIONE ─────────────────────────── */
const T = fs.readFileSync(path.join(ROOT, "template.html"), "utf8");
const tokens = {
  "{{LOCALITA}}": esc(R.localita),
  "{{DATA}}": esc(R.data),
  "{{SLOGAN}}": esc(R.brand.slogan),
  
  "{{LOGO}}": logoHeader(),
  "{{STATS_TILES}}": statsTiles(),
  "{{VERDETTO_TITOLO}}": nl2br(R.verdetto.titolo),
  "{{VERDETTO_TESTO}}": esc(R.verdetto.testo),
  "{{ORE_ROW}}": oreRow(),
  "{{ANDAMENTO_TESTO}}": esc(R.andamento.testo),
  "{{MAPPA_TITOLO}}": esc(R.mappa.titolo),
  "{{SVG_MAPPA}}": svgMappa(),
  "{{PROFILO_TITOLO}}": esc(R.profilo.titolo),
  "{{SVG_PROFILO}}": svgProfilo(),
  "{{INDICI_ROWS}}": indiciRows(),
  "{{TERMICHE_TILES}}": termicheTiles(),
  "{{VENTO_COLS}}": ventoCols(),
  "{{CROSS_PUNTI}}": crossPunti(),
  "{{CROSS_BADGE_L1}}": esc(R.cross.finestraEtichetta),
  "{{CROSS_FINESTRA}}": esc(R.cross.finestra),
  "{{CUMULI_TILES}}": cumuliTiles(),
  "{{CONSIGLI_ROWS}}": consigliRows(),
  "{{FOOTER_SLOGAN}}": esc(R.brand.footerSlogan),
  "{{FOTO_HERO}}": R.foto.hero,
  "{{FOTO_VALLE}}": R.foto.valle,
  "{{LOGO_FOOT}}": logoFooter(),
  "{{CREDITO_FOOT}}": `<div class="credit">${esc(R.brand.fonti)} · Aggiornato: ${esc(R.aggiornamento)}</div>`,
};
let html = T;
for (const [k, v] of Object.entries(tokens)) html = html.split(k).join(v);
/* base assoluta: font e foto risolvono rispetto alla cartella del template,
   anche se l'HTML compilato viene scritto in out/ */
html = html.replace("<head>", `<head>\n<base href="file://${ROOT}/">`);
const leftover = html.match(/\{\{[A-Z_]+\}\}/g);
if (leftover) { console.error("Token non riempiti:", leftover); process.exit(1); }
const a4 = path.join(OUT, "locandina.html");
fs.writeFileSync(a4, html);
const a3 = path.join(OUT, "locandina-A3.html");
fs.writeFileSync(a3, html.replace('<div class="page" id="page">', '<div class="page a3zoom" id="page">').replace("@page { size: A4; margin: 0; }", "@page { size: A3; margin: 0; }"));

/* ─────────────────────────── CHROMIUM ─────────────────────────── */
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

function run(args) { execFileSync(chrome, [...baseArgs, ...args], { stdio: ["ignore", "pipe", "pipe"], timeout: 120000 }); }

/* PNG 300 DPI: viewport più alto della pagina (quirk di headless con device
   scale factor), poi ritaglio esatto A4: 2481×3509 px = 300 DPI */
run(["--force-device-scale-factor=3.125", "--window-size=794,1250", `--screenshot=${path.join(OUT, "locandina-full.png")}`, `file://${a4}`]);
try {
  execFileSync("python3", ["-c", `
from PIL import Image
im = Image.open(${JSON.stringify(path.join(OUT, "locandina-full.png"))})
im.crop((0, 0, 2481, 3509)).save(${JSON.stringify(path.join(OUT, "locandina.png"))})
print("PNG ritagliato a 2481x3509 (A4 300 DPI)")
`], { timeout: 60000 });
  fs.unlinkSync(path.join(OUT, "locandina-full.png"));
} catch (e) {
  fs.renameSync(path.join(OUT, "locandina-full.png"), path.join(OUT, "locandina.png"));
  console.log("PIL non disponibile: PNG non ritagliato (richiede python3 + Pillow)");
}

/* PDF A4 vettoriale */
const pdfA4 = path.join(OUT, "locandina-A4.pdf");
run(["--no-pdf-header-footer", `--print-to-pdf=${pdfA4}`, `file://${a4}`]);

/* PDF A3 vettoriale (stesso layout, scalato √2) */
const pdfA3 = path.join(OUT, "locandina-A3.pdf");
run(["--no-pdf-header-footer", `--print-to-pdf=${pdfA3}`, `file://${a3}`]);

/* verifica dimensioni PNG (header IHDR) */
function pngSize(p) {
  const b = fs.readFileSync(p);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
const png = pngSize(path.join(OUT, "locandina.png"));
console.log("PNG:", png.w, "x", png.h, "(atteso ≈2481×3509 = 300 DPI A4)");
for (const f of ["locandina.png", "locandina-A4.pdf", "locandina-A3.pdf"]) {
  const st = fs.statSync(path.join(OUT, f));
  console.log(f, (st.size / 1024 / 1024).toFixed(2), "MB");
}
