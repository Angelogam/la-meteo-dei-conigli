# Template locandine «ALBA» — La Meteo dei Conigli (v3)

Modello grafico riutilizzabile per tutte le future locandine meteorologiche
del club. Edizione «Alba», umanizzata: carta calda, foto grandi, poche parole
semplici. Risponde solo alle domande che un pilota si pone davvero — esco o
resto a casa? a che ora? rischio cumuli? Nessun dato inventato: tutto
provviene da `report.json` (l'unico valore calcolato è il picco dei cumuli,
etichettato come tale).

## Struttura

```
locandina-template/
├── generate.mjs      ← il generatore (dati → locandina)
├── template.html     ← design system «Alba» (CSS + struttura)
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

## Sezioni (poco, ma ciò che conta)

| Sezione | Dati dal report | Derivati calcolati dal codice |
|---|---|---|
| Hero | brand, località, data, aggiornamento | — |
| Verdetto | `verdetto` | — |
| I numeri del giorno (5 tile) | `riepilogo` | — |
| Venti in quota (barre a gradini) | `ventoLivelli` (dal decollo verso l'alto, fino alla quota massima del modello) | freccia orientata verso dove il vento soffia (dir + 180°), altezza barre ∝ km/h |
| La giornata, ora per ora | `andamento.ore` + testo | — |
| La giornata termica (curva oraria) | `andamento.ore` (temperature), `termiche` (inizio, massima, quota base, forza), `riepilogo` (zero termico) | banda dell'attività termica (inizio → fine massima), callout «arrivo in base» con icona |
| Se sogni il cross (3 punti chiave + finestra) | `cross` (primi 3 punti) | — |
| I cumuli (6 foto con anelli %) | `cumuli.ore` + foto cieli reali | picco |
| Buono a sapersi (5 consigli) | `consigli` | — |

Se una sezione non ha dati, mostra «Dato non disponibile per questo report»:
mai campi vuoti, mai valori inventati.

## Fonti

- Coordinate dei siti: `src/data/club-sites.json` (dati reali del club).
- Ricerca foto: `assets/search-*.json` (query e URL sorgente, licenze da verificare prima dell'uso commerciale).
- Fonti meteo indicate nel report (`brand.fonti`).
