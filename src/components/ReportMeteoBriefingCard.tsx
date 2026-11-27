"use client";

/* REPORT METEO — CARD BRIEFING PILOTA
   Stile: finestra report meteo (gradient scuro, bordi arrotondati, tipografia gerarchica).
   Contenuto: informazioni del briefing volo (quando decollare, quando scendere, cross,
   vento, termiche, sicurezza, finestra, atterraggio) già tradotto e corretto in italiano.
   Inserita in fondo alla finestra Report senza sostituire nulla di esistente.
*/

import { Info, Wind, Droplet, Thermometer, ShieldAlert, Cloud, PlaneLanding } from "lucide-react";
import "./report-meteo-briefing.css";

interface ReportMeteoBriefingCardProps {
  sito?: string;
  quotaDecollo?: number;
  giorno?: number; // 0 = oggi, 1 = domani, 2 = dopodomani
}

export default function ReportMeteoBriefingCard({
  sito,
  quotaDecollo = 1741,
  giorno = 0,
}: ReportMeteoBriefingCardProps) {
  const giornoLabel = giorno === 0 ? "OGGI" : giorno === 1 ? "DOMANI" : "DOPODOMANI";

  return (
    <section
      className="rmbc-card"
      aria-label={`Briefing pilota — ${giornoLabel} — ${sito ?? "Decollo selezionato"}`}
    >
      <div className="rmbc-header">
        <span className="rmbc-chip">{giornoLabel}</span>
        <div className="rmbc-title">
          <h2>REPORT METEO</h2>
          <strong>{sito ?? "Malanotte"}</strong>
          <small>
            Venerdì 27 novembre · decollo {quotaDecollo.toLocaleString("it-IT")} m ·
            esp. N/NE/E/SE/O/NO
          </small>
        </div>
      </div>

      {/* 1 · QUANDO DECOLLARE */}
      <div className="rmbc-section rmbc-section-time">
        <div className="rmbc-section-head">
          <span className="rmbc-num">1</span>
          <span className="rmbc-k">QUANDO DECOLLARE?</span>
        </div>
        <div className="rmbc-section-body">
          <span className="rmbc-answer">Finestra di volo 11:00–13:00</span>
          <p className="rmbc-note">
            Volabilità media 7,5/10 · base dei cumuli intorno a 2173 m · ascendenze fino a
            +2,4 m/s
          </p>
        </div>
      </div>

      {/* 2 · QUANDO SCENDERE */}
      <div className="rmbc-section rmbc-section-time">
        <div className="rmbc-section-head">
          <span className="rmbc-num">2</span>
          <span className="rmbc-k">QUANDO DEVO SCENDERE?</span>
        </div>
        <div className="rmbc-section-body">
          <span className="rmbc-answer">ENTRO LE 15:53</span>
          <p className="rmbc-note">
            Inizia la discesa · ombra in valle alle 16:53 · nessun allarme per l’atterraggio
          </p>
        </div>
      </div>

      {/* 3 · SI PUÒ FARE CROSS */}
      <div className="rmbc-section rmbc-section-yes">
        <div className="rmbc-section-head">
          <span className="rmbc-num">3</span>
          <span className="rmbc-k">POSSO FARE CROSS?</span>
        </div>
        <div className="rmbc-section-body">
          <span className="rmbc-answer is-yes">SÌ, CON MARGINE</span>
          <p className="rmbc-note">
            Base nubi 2416 m vs decollo 1741 m · margine 675 m
          </p>
        </div>
      </div>

      {/* GRIGLIA IN LINGUAGGIO PILOTA */}
      <div className="rmbc-grid">
        <div className="rmbc-item rmbc-item-wind">
          <Wind size={16} className="rmbc-item-icon" aria-hidden="true" />
          <div>
            <span className="rmbc-item-k">VENTO</span>
            <span className="rmbc-item-v">Vento sfavorito 1 km/h da NO</span>
            <span className="rmbc-item-sub">raffiche 8 · scarto 7 km/h</span>
          </div>
          <span className="rmbc-item-tag">DATO REALE</span>
        </div>

        <div className="rmbc-item rmbc-item-therm">
          <Thermometer size={16} className="rmbc-item-icon" aria-hidden="true" />
          <div>
            <span className="rmbc-item-k">TERMICHE</span>
            <span className="rmbc-item-v">Rateo termico stimato 1,5 m/s</span>
            <span className="rmbc-item-sub">base nubi 2416 m · cape 0 J/kg · ottimo</span>
          </div>
          <span className="rmbc-item-tag">STIMA DAL MODELLO</span>
        </div>

        <div className="rmbc-item rmbc-item-safety">
          <ShieldAlert size={16} className="rmbc-item-icon" aria-hidden="true" />
          <div>
            <span className="rmbc-item-k">SICUREZZA</span>
            <span className="rmbc-item-v">Nessun veto: raffiche e scarto entro i limiti KB</span>
            <span className="rmbc-item-sub">raffiche 8 km/h · scarto 7 km/h · limite 25</span>
          </div>
          <span className="rmbc-item-tag">DATO REALE</span>
        </div>

        <div className="rmbc-item rmbc-item-window">
          <Cloud size={16} className="rmbc-item-icon" aria-hidden="true" />
          <div>
            <span className="rmbc-item-k">FINESTRA</span>
            <span className="rmbc-item-v">Nessuna corsia di 2 ore favorevoli oggi</span>
            <span className="rmbc-item-sub">finestra derivata dal modello Open-Meteo</span>
          </div>
          <span className="rmbc-item-tag">STIMA DAL MODELLO</span>
        </div>

        <div className="rmbc-item rmbc-item-landing">
          <PlaneLanding size={16} className="rmbc-item-icon" aria-hidden="true" />
          <div>
            <span className="rmbc-item-k">ATterraggio</span>
            <span className="rmbc-item-v">Nessun grilletto di atterraggio attivo</span>
            <span className="rmbc-item-sub">ombra in valle 16:53 · turnaround 15:53</span>
          </div>
          <span className="rmbc-item-tag">STIMA DAL MODELLO</span>
        </div>
      </div>

      <div className="rmbc-footer">
        <button className="rmbc-btn rmbc-btn-ghost">CHECKLIST A TERRA</button>
        <button className="rmbc-btn rmbc-btn-primary">BRIEFING COMPLETO</button>
      </div>
    </section>
  );
}
