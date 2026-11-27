"use client";

/* BRIEFING NOTTE — card del decollo selezionato (layout della foto di
   riferimento 27/11): titolo "BRIEFING NOTTE — <DECOLLO>" con esito
   GO/ATTESA/NO-GO in alto a destra, poi le sezioni CONDIZIONI,
   PROSSIME 12 ORE e PUNTI DI ATTERRAGGIO.
   - Tutti i testi in italiano corretto (niente "grilletto di atterraggio").
   - Dati reali del modello già caricato in dashboard (hourly + daily)
     e della banca dati dei decolli: la card si aggiorna da sola quando
     l'utente cambia decollo o giorno. */

import { dirName } from "@/utils/dirName";
import type { HourData } from "@/types/meteo";
import type { Decollo } from "@/data/decolli";

/** Solo i campi che la card usa dalle giornate arricchite della dashboard. */
type GiornataEnrichita = { sunrise?: string | null; sunset?: string | null };

/** Estrae "HH:MM" da un ISO Open-Meteo (es. "2026-11-27T16:53"). */
function hhmm(valore: string | null | undefined): string | null {
  if (!valore) return null;
  const m = valore.match(/(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : null;
}

function intervalloKm(ore: HourData[], preleva: (h: HourData) => number | null | undefined): { min: number; max: number } | null {
  const valori = ore.map(preleva).filter((v): v is number => typeof v === "number");
  if (valori.length === 0) return null;
  return { min: Math.min(...valori), max: Math.max(...valori) };
}

function etichettaVento(max: number): string {
  if (max < 5) return "calmo e stabile";
  if (max < 12) return "debole e stabile";
  if (max < 25) return "moderato";
  return "forte";
}

/** Stabilità su scala 5 punti dal CAPE notturno: 5/5 = aria molto stabile. */
function stabilitaNotturna(capeMax: number | null): { etichetta: string; scala: string } | null {
  if (capeMax == null) return null;
  if (capeMax < 50) return { etichetta: "forte", scala: "5/5" };
  if (capeMax < 150) return { etichetta: "buona", scala: "4/5" };
  if (capeMax < 400) return { etichetta: "media", scala: "3/5" };
  if (capeMax < 800) return { etichetta: "debole", scala: "2/5" };
  return { etichetta: "molto debole", scala: "1/5" };
}

interface BriefingNotteCardProps {
  site: Decollo;
  /** 0 = oggi, 1 = domani, … (stesso selettore della pagina). */
  giorno: number;
  /** Ore complete del modello Open-Meteo (già caricate dalla dashboard). */
  hourly: HourData[];
  /** Giornate arricchite (alba/tramonto) della dashboard. */
  daily: GiornataEnrichita[];
}

export default function BriefingNotteCard({ site, giorno, hourly, daily }: BriefingNotteCardProps) {
  const nome = (site.site_name || site.name || "Decollo").toUpperCase();

  // Orario della notte: dal tramonto del giorno scelto all'alba del giorno dopo
  // (se i valori orari non sono disponibili si usa la caduta 18:00 – 06:00).
  const tramonto = hhmm(daily[giorno]?.sunset ?? null) ?? "18:00";
  const alba = hhmm(daily[giorno + 1]?.sunrise ?? null) ?? "06:00";

  // Ore notturne del modello: sera del giorno scelto + mattina del giorno dopo.
  const riferimento = new Date();
  riferimento.setDate(riferimento.getDate() + giorno);
  const chiaveSera = riferimento.toDateString();
  const chiaveMattina = new Date(riferimento.getTime() + 86_400_000).toDateString();
  const oreNotturne = hourly.filter((h) => {
    if (!(h.time instanceof Date)) return false;
    const data = h.time.toDateString();
    const ora = h.time.getHours();
    return (data === chiaveSera && ora >= 18) || (data === chiaveMattina && ora <= 6);
  });

  const versante = intervalloKm(oreNotturne, (h) => h.windSpeed850);
  const valle = intervalloKm(oreNotturne, (h) => h.windSpeed);

  // Direzione dominante (settore di 45°) tra le ore notturne.
  const conteggi = new Map<string, number>();
  for (const h of oreNotturne) {
    if (typeof h.windDir !== "number") continue;
    const settore = dirName(h.windDir);
    conteggi.set(settore, (conteggi.get(settore) ?? 0) + 1);
  }
  const direzioneDominante =
    conteggi.size > 0 ? [...conteggi.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;

  // Allarmi della notte: pioggia prevista e raffiche elevate.
  const pioggiaMm = Number(
    oreNotturne.reduce((totale, h) => totale + (h.precipitation ?? 0), 0).toFixed(1),
  );
  const raffiche = oreNotturne
    .map((h) => h.windGusts)
    .filter((g): g is number => typeof g === "number");
  const maxRaffiche = raffiche.length > 0 ? Math.max(...raffiche) : valle?.max ?? null;

  const allarmi: string[] = [];
  if (pioggiaMm > 0.3) allarmi.push(`pioggia: ${pioggiaMm} mm previsti in notturna`);
  if (maxRaffiche != null && maxRaffiche >= 20)
    allarmi.push(`raffiche fino a ${Math.round(maxRaffiche)} km/h`);

  // Stabilità dalla massa d'aria notturna (CAPE massimo della notte).
  const capes = oreNotturne
    .map((h) => h.cape)
    .filter((c): c is number => typeof c === "number");
  const stabilita = stabilitaNotturna(capes.length > 0 ? Math.max(...capes) : null);

  // Esito: notturna serena = GO, avvisi = ATTESA, pericoli forti = NO-GO.
  const pericoloForte = (pioggiaMm >= 2 || (maxRaffiche ?? 0) >= 30) && allarmi.length > 0;
  const esito: "GO" | "ATTESA" | "NO-GO" =
    allarmi.length === 0 ? "GO" : pericoloForte ? "NO-GO" : "ATTESA";
  const badgeClassi =
    esito === "GO"
      ? "border-go/60 bg-go/15 text-go"
      : esito === "ATTESA"
        ? "border-attesa/60 bg-attesa/15 text-attesa"
        : "border-nogo/60 bg-nogo/15 text-nogo";

  const landing = site.landing;
  const sezione = "font-display text-[11px] font-bold uppercase tracking-[0.18em] text-attesa";
  const etichetta = "text-strumento-secondo";
  const valore = "font-mono text-xs sm:text-[13px] text-strumento-testo";

  return (
    <section
      aria-label={`Briefing notturno per ${nome}: notturna ${tramonto} – ${alba}, esito ${esito}`}
      className="overflow-hidden rounded-2xl border border-strumento-bordo bg-gradient-to-b from-strumento-panel to-strumento-bg"
    >
      {/* ── Intestazione: titolo a sinistra, esito a destra ── */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-strumento-bordo px-4 py-3 sm:px-5">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-strumento-testo sm:text-base">
          Briefing notte <span aria-hidden="true" className="text-strumento-secondo">—</span> {nome}
        </h2>
        <span
          aria-label={`Esito: ${esito}`}
          className={`rounded-lg border px-3 py-1 font-display text-sm font-bold tracking-[0.1em] ${badgeClassi}`}
        >
          {esito}
        </span>
      </header>

      <div className="space-y-4 px-4 py-4 sm:px-5">
        {/* ── CONDIZIONI ── */}
        <div>
          <h3 className={`mb-2 ${sezione}`}>Condizioni</h3>
          <ul className="space-y-1.5 text-sm">
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Tramonto:</span>
              <span className={valore}>{tramonto}</span>
            </li>
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Vento sul versante:</span>
              <span className={valore}>
                {versante != null
                  ? `${Math.round(versante.min)}–${Math.round(versante.max)} km/h, ${etichettaVento(versante.max)}`
                  : "dato non disponibile"}
              </span>
            </li>
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Vento in valle:</span>
              <span className={valore}>
                {valle != null
                  ? `${Math.round(valle.min)}–${Math.round(valle.max)} km/h${
                      direzioneDominante != null ? `, da ${direzioneDominante}` : ""
                    }`
                  : "dato non disponibile"}
              </span>
            </li>
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Stabilità:</span>
              <span className={valore}>
                {stabilita != null
                  ? `${stabilita.etichetta} (${stabilita.scala})`
                  : "dato non disponibile"}
              </span>
            </li>
          </ul>
        </div>

        {/* ── PROSSIME 12 ORE ── */}
        <div>
          <h3 className={`mb-2 ${sezione}`}>Prossime 12 ore</h3>
          <ul className="space-y-1.5 text-sm">
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Notturna:</span>
              <span className={valore}>
                {tramonto} – alba {alba}
              </span>
            </li>
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Allarmi:</span>
              <span className={valore}>
                {allarmi.length === 0 ? "nessun allarme attivo" : allarmi.join(" · ")}
              </span>
            </li>
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Vento notturno:</span>
              <span className={valore}>
                {valle != null
                  ? `in valle ${Math.round(valle.max)} km/h max${
                      maxRaffiche != null ? `, raffiche ${Math.round(maxRaffiche)} km/h` : ""
                    }`
                  : "dato non disponibile"}
              </span>
            </li>
          </ul>
        </div>

        {/* ── PUNTI DI ATTERRAGGIO ── */}
        <div>
          <h3 className={`mb-2 ${sezione}`}>Punti di atterraggio</h3>
          <ul className="space-y-1.5 text-sm">
            {landing ? (
              <>
                <li className="flex flex-wrap items-baseline gap-x-2">
                  <span aria-hidden="true" className="text-attesa">•</span>
                  <span className={etichetta}>Atterraggio di riferimento:</span>
                  <span className={valore}>
                    {landing.name} ({landing.quota_m.toLocaleString("it-IT")} m)
                  </span>
                </li>
                {site.dislivello != null && (
                  <li className="flex flex-wrap items-baseline gap-x-2">
                    <span aria-hidden="true" className="text-attesa">•</span>
                    <span className={etichetta}>Dislivello:</span>
                    <span className={valore}>~{site.dislivello.toLocaleString("it-IT")} m</span>
                  </li>
                )}
              </>
            ) : (
              <li className="flex flex-wrap items-baseline gap-x-2">
                <span aria-hidden="true" className="text-nogo">•</span>
                <span className={etichetta}>Atterraggio:</span>
                <span className={`${valore} text-nogo`}>
                  non mappato: verificare in loco prima del volo
                </span>
              </li>
            )}
            <li className="flex flex-wrap items-baseline gap-x-2">
              <span aria-hidden="true" className="text-attesa">•</span>
              <span className={etichetta}>Esposizioni praticabili:</span>
              <span className={valore}>{site.orientation || "n/d"}</span>
            </li>
          </ul>
        </div>

        <p className="border-t border-strumento-bordo pt-3 text-xs leading-relaxed text-strumento-secondo">
          Notturna indicativa dal tramonto all'alba locale del giorno successivo. I valori
          sono stimati dal modello Open-Meteo e servono da supporto alla decisione: la
          valutazione finale spetta al pilota.
        </p>
      </div>
    </section>
  );
}