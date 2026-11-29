# Costituzione del Progetto: La Meteo dei Conigli

## Principi Fondamentali

### 1. Dati Reali, Mai Inventati
- Ogni numero mostrato all'utente deve provenire da fonti meteorologiche reali (Open-Meteo, ECMWF, ICON, MET Norway).
- Mai generare dati fittizi, interpolazioni non documentate, o valori "di comodo".
- Se un dato non è disponibile, mostrare "—" o "n/d", mai un valore inventato.

### 2. Lingua Italiana Semplice
- Tutti i testi visibili all'utente devono essere in italiano semplice e comprensibile.
- Vietato l'uso di gergo tecnico (CAPE, Lifted Index, geopotenziale, ecc.) nelle interfacce utente.
- I termini tecnici vanno tradotti in concetti comprensibili (es. "energia dell'aria" invece di "CAPE").

### 3. Coerenza dei Dati
- Il verdetto meteo (BELLO/PIOVE/INCERTO) deve essere sempre coerente con i numeri a fianco.
- Mai scrivere "BELLO" se la probabilità di pioggia è alta.
- Le frasi di valutazione devono tornare sempre con i dati numerici.

### 4. Sicurezza del Volo Prima di Tutto
- Nessun dato deve essere presentato in modo da creare allarmismo ingiustificato.
- I messaggi devono essere informativi, non allarmistici.
- Le soglie di volo devono essere basate su dati reali e conservatrici.

### 5. Performance e Accessibilità
- La dashboard deve essere responsive e funzionare su mobile e desktop.
- Il zoom del browser non deve essere bloccato.
- I contrasti devono rispettare WCAG AA (4.5:1 per testo normale).
- I target touch devono essere almeno 24×24 px.

### 6. Architettura
- Frontend: React 19 + Vite 8 + TypeScript
- Server: Nitro (route API in server/routes/api/)
- Mobile: Capacitor (Android/iOS)
- Deploy: Vercel
- Package manager: pnpm

### 7. Testing
- Test E2E con Playwright per le funzionalità critiche.
- Verifica visuale con check_design prima del deploy.

### 8. Convenzioni di Codice
- Componenti React in src/components/
- Pagine in src/pages/
- Logica meteo in src/utils/ e src/services/
- Stili in src/globals.css e src/open-source-layout.css
- API in server/routes/api/

## Estensioni Abilitate
- spec-kit-verify (post-implementation quality gate)
- spec-kit-cleanup (scout-rule fixes + issue triage)