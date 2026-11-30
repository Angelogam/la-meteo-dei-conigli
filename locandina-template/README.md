# Template definitivo locandine — La Meteo dei Conigli

Modello grafico riutilizzabile per tutte le future locandine meteorologiche
del club, identico al modello approvato («Rocca di Montoso», formato A4
verticale). La webcam non esiste più: nessuna finestra webcam nel template
e nessun campo nel report.

## Struttura

```
locandina-template/
├── generate.mjs      ← il generatore (dati → locandina)
├── template.html     ← layout grafico (pannelli, colori, tipografia)
├── report.json       ← I DATI del report del giorno (l'unico file da compilare)
├── fonts/            ← Montserrat, Inter, Dancing Script (Google Fonts, OFL)
├── assets/           ← foto reali (hero, valle, 3 cieli per i cumuli)
└── out/              ← output generato (PNG + PDF A4 + PDF A3)
```

## Generare una nuova locandina (3 passi)

1. **Compila `report.json`** con i dati del nuovo report (vedi sotto).
2. **Metti le foto** in `assets/` e aggiorna i percorsi in `report.json`
   → `foto.hero` (panorama alpino, formato orizzontale ≥ 1600 px),
   `foto.valle` (valle verde per il piede), `foto.cieli` (3 foto di cielo:
   `clear` = azzurro quasi limpido, `few` = cumuli sparsi, `cumulus` = cumulo
   pronunciato). Usa **fotografie reali**: le immagini generato-non-lo-so non
   vanno bene, il modello richiede foto autentiche.
3. **Lancia:**

```bash
node generate.mjs
# oppure con un report diverso:
node generate.mjs percorso/al/report.json
```

Output in `out/`:

| file | uso |
|---|---|
| `locandina.png` | PNG 2481×3509 px = **A4 a 300 DPI** (social, messaggistica) |
| `locandina-A4.pdf` | PDF **vettoriale A4** (stampa digitale, testi nitidi) |
| `locandina-A3.pdf` | PDF **vettoriale A3** (stampa grande, layout identico scalato √2) |

## Compilare report.json

Tutti i campi sono nel file di esempio (`report.json` = locandina demo
«Rocca di Montoso – 16/05/2026»). Regole fondamentali:

- **Mai inventare dati**: metti solo valori presenti nel report del giorno.
- **Se una sezione non ha dati**, lascia l'array vuoto (`[]`): la card mostra
  «Dato non disponibile per questo report» in modo ordinato, senza buchi.
- **Coordinate dei siti**: usa lat/lon reali (nel repo sono in
  `src/data/club-sites.json`). La mappa proietta le posizioni in modo onesto
  con scala 10 km reale; `area` definisce il riquadro geografico
  (`latN/latS/lonW/lonE`) — includi tutti i siti elencati.
- `mappa.ventoDir` + `mappa.ventoKmh` orientano le linee di flusso
  (WNW = flusso da nord-ovest verso sud-est).
- `profilo.temperatura` / `profilo.rugiada`: punti (quota m, °C) del report;
  `zeroTermico` disegna il badge «Zero termico … m».
- `indici.livello`: 0–3 (3 = verde pieno, 1 = ambra, 0 = tutto grigio).
- `cumuli.ore[].zoom`: posizione del ritaglio di cielo nella tessera
  (es. `"70% 65%"`); `foto` sceglie tra `clear/few/cumulus`.
- Verifica sempre che località, data e validità del modello corrispondano al
  report: quelle scritte sono quelle pubblicate.

## Requisiti tecnici

- **Node ≥ 18** e un Chromium: lo script cerca automaticamente il browser di
  Playwright in `~/.cache/ms-playwright` (se assente:
  `npx playwright install chromium` oppure installa `@playwright/test`).
- **python3 + Pillow** per il ritaglio del PNG a 300 DPI (senza, il PNG resta
  dell'altezza della finestra: ritaglia i primi 3509 px a mano).
- Font inclusi in `fonts/` (SIL Open Font License): nessuna installazione.

## Icone e grafica

Tutte le icone (sole, termometro, montagna, vento, pioggia, manica a vento,
parapendio, casco…), la mappa del vento, il profilo termico e i loghi sono
**SVG vettoriali generati dal codice** in `generate.mjs`: nitidi a qualsiasi
risoluzione e coerenti tra le locandine. Le fotografie sono le uniche immagini
bitmap e vanno sostituite ad ogni nuovo report con foto reali del sito.
