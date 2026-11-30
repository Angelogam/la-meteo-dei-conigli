# Template locandine «CIELO PROFONDO» — La Meteo dei Conigli (v2)

Modello grafico riutilizzabile per tutte le future locandine meteorologiche
del club. Edizione «cielo profondo»: notte alpina, aurora smeraldo, pannelli
glass, stelle deterministiche — codice riscritto da zero rispetto alla v1.

**Principi del modello**

- Nessun dato inventato: tutto ciò che compare proviene da `report.json`.
- Le sezioni senza dati mostrano «Dato non disponibile» (mai campi vuoti).
- Design inclusivo: ogni grafico ha valori numerici e etichette di testo;
  nessuna informazione è trasmessa dal solo colore.
- I dati derivati (distanze, gradienti, spread, massimi) sono calcolati dal
  codice a partire dai dati reali del report e sempre etichettati come tali.

## Struttura

```
locandina-template/
├── generate.mjs      ← il generatore (dati → locandina, calcoli derivati, SVG)
├── template.html     ← design system «cielo profondo» (CSS + struttura)
├── report.json       ← I DATI del report del giorno (l'unico file da compilare)
├── fonts/            ← Montserrat, Inter, Dancing Script (Google Fonts, OFL)
├── assets/           ← foto reali del club + fonti di ricerca (search-*.json)
└── out/              ← output generato (PNG 300 DPI, PDF A4, PDF A3)
```

## Uso

1. Compila `report.json` con i dati del giorno (stessa struttura dell'esempio).
2. Lancia `node generate.mjs` → produce in `out/`:
   - `locandina.png` (300 DPI, 2481×3509 = A4)
   - `locandina-A4.pdf` (vettoriale)
   - `locandina-A3.pdf` (vettoriale, per la stampa grande)

Requisiti: Node 18+, Chromium in `~/.cache/ms-playwright` (headless), Pillow
per il ritaglio PNG.

## Sezioni della locandina

| # | Sezione | Dati dal report | Derivati calcolati dal codice |
|---|---------|-----------------|-------------------------------|
| — | Hero | brand, località, data, aggiornamento | — |
| — | Riepilogo (5 tile) | `riepilogo` | — |
| — | Verdetto | `verdetto` | — |
| 01 | Andamento della giornata | `andamento.ore` + testo | escursione termica (°C) |
| 02 | Mappa del vento a 2.000 m | `mappa.siti` (coordinate reali del club) | distanze reali haversine dal decollo, scala km vera |
| 03 | Profilo termo e strati | `profilo` (T + punto di rugiada) | gradienti medi °C/100 m, spread T–Td minimo |
| 04 | Indici per il volo | `indici` (scala 1–3, con legenda) | — |
| 05 | Termiche del giorno | `termiche` | — |
| 06 | Vento ai livelli | `ventoLivelli` (500 → 3.000 m) | direzione prevalente, massimo, incremento per livello |
| 07 | Condizioni per il cross | `cross` | — |
| 08 | Probabilità di cumuli | `cumuli.ore` + foto cieli reali | picco di probabilità |
| 09 | Consigli del giorno | `consigli` | — |

La mappa usa una proiezione equirettangolare con correzione di latitudine:
la barra «20 km» è nella scala reale dell'area cartografata.

## Fonti

- Coordinate dei siti: `src/data/club-sites.json` (dati reali del club).
- Ricerca foto: `assets/search-*.json` (query e URL sorgente, licenze da verificare prima dell'uso commerciale).
- Fonti meteo indicate nel report (`brand.fonti`).
