"use client";

/**
 * RadarMappa — visualizzazione termica e pioggia per il decollo:
 * Usa i dati del modello Open-Meteo per mostrare temperature e probabilità
 * di pioggia in una mappa interattiva. Pan/zoom a drag e bottoni.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import "./radar-mappa.css";

interface ThermalMapData {
  lat: number;
  lon: number;
  temp: number;
  prec_prob: number;
  wind: number;
  timestamp: string;
}

const LEGENDA = [
  { c: "#6bd68f", t: "lieve" },
  { c: "#4fc3e8", t: "moderata" },
  { c: "#f6d94d", t: "forte" },
  { c: "#f28c3b", t: "molto forte" },
  { c: "#e34a4a", t: "temporale" },
];

const TILE = 256;

const lonToWorld = (lon: number, z: number): number => ((lon + 180) / 360) * TILE * 2 ** z;
const latToWorld = (lat: number, z: number): number => {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z;
};

export default function RadarMappa({ lat, lon, nome, quota }: { lat: number; lon: number; nome: string; quota: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const centerRef = useRef({ x: lonToWorld(lon, 8), y: latToWorld(lat, 8), z: 8 });
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const [data, setData] = useState<ThermalMapData[]>([]);
  const [stato, setStato] = useState<"load" | "ok" | "err">("load");
  const [, setTick] = useState(0);
  const redrawRef = useRef<() => void>(() => {});

  // Fetch dati meteo per la mappa
  useEffect(() => {
    let alive = true;
    const fetchData = async () => {
      try {
        const r = await fetch(`/api/open-meteo?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,precipitation,precipitation_probability,windspeed_10m&forecast_days=1&timezone=Europe%2FRome&wind_speed_unit=kmh`);
        if (!r.ok) throw new Error(`Status ${r.status}`);
        const json = await r.json();
        
        const hours = json.hourly?.time ?? [];
        const temps = json.hourly?.temperature_2m ?? [];
        const probs = json.hourly?.precipitation_probability ?? [];
        const winds = json.hourly?.windspeed_10m ?? [];
        
        const mapData: ThermalMapData[] = hours.map((t: string, i: number) => ({
          lat: lat,
          lon: lon,
          temp: temps[i] ?? 15,
          prec_prob: probs[i] ?? 0,
          wind: winds[i] ?? 10,
          timestamp: t,
        }));
        
        if (alive) {
          setData(mapData);
          setStato("ok");
        }
      } catch {
        if (alive) setStato("err");
      }
    };
    fetchData();
    
    const interval = setInterval(fetchData, 300000); // Aggiorna ogni 5 min
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [lat, lon]);

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    const box = boxRef.current;
    if (!cv || !box) return;
    
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = box.clientWidth, h = box.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#12233a";
    ctx.fillRect(0, 0, w, h);
    
    const { x: cx, y: cy, z } = centerRef.current;
    const left = cx - w / 2, top = cy - h / 2;
    const world = TILE * 2 ** z;
    
    // Disegna una griglia semplice per la mappa
    const cols = 10, rows = 6;
    const cellW = world / cols;
    const cellH = world / rows;
    
    for (let i = 0; i <= cols; i++) {
      const x = Math.round(left + i * cellW - cx + w / 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    
    for (let j = 0; j <= rows; j++) {
      const y = Math.round(top + j * cellH - cy + h / 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    
    // Disegna il marker del decollo
    const px = cx - left, py = cy - top;
    if (px > -20 && py > -20 && px < w + 20 && py < h + 20) {
      const pulse = (Date.now() % 2100) / 2100;
      ctx.beginPath();
      ctx.arc(px, py, 8 + pulse * 16, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(251, 191, 36, ${(0.35 * (1 - pulse)).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#f59e0b";
      ctx.strokeStyle = "#fff7dd";
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
    }
    
    // Mostra dati meteo
    const currentData = data[0];
    if (currentData) {
      ctx.fillStyle = "#fff";
      ctx.font = "12px sans-serif";
      ctx.fillText(`T: ${Math.round(currentData.temp)}°`, 10, 20);
      ctx.fillText(`π: ${currentData.prec_prob}%`, 10, 35);
      ctx.fillText(`V: ${Math.round(currentData.wind)} km/h`, 10, 50);
    }
  }, [data]);

  redrawRef.current = draw;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    
    const ro = new ResizeObserver(() => redrawRef.current());
    if (boxRef.current) ro.observe(boxRef.current);
    
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = window.requestAnimationFrame(loop);
      if (t - last < 50) return;
      last = t;
      redrawRef.current();
    };
    raf = window.requestAnimationFrame(loop);
    
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current = { x: e.clientX, y: e.clientY };
    
    const c = centerRef.current;
    const world = TILE * 2 ** c.z;
    c.x = Math.max(0, Math.min(world, c.x - dx));
    c.y = Math.max(TILE, Math.min(world - TILE, c.y - dy));
    redrawRef.current();
  };
  
  const onPointerUp = () => { dragRef.current = null; };

  const zoomBy = (d: number) => {
    const c = centerRef.current;
    const nz = Math.max(5, Math.min(10, c.z + d));
    if (nz === c.z) return;
    c.x = (c.x / (TILE * 2 ** c.z)) * (TILE * 2 ** nz);
    c.y = (c.y / (TILE * 2 ** c.z)) * (TILE * 2 ** nz);
    c.z = nz;
    redrawRef.current();
  };

  // Aggiornamento dati
  useEffect(() => {
    // Non serve animazione, solo refresh dei dati
  }, []);

  if (stato === "err") return null;

  return (
    <div className="radar-box" data-testid="radar-temporali">
      <div className="radar-top" aria-hidden="true">
        <span className="radar-top-k">{nome} • Quota {quota}m</span>
        <span className="radar-top-bar">{LEGENDA.map((l) => <i key={l.c} style={{ background: l.c }} />)}</span>
        <span className="radar-top-t">{LEGENDA.map((l) => <em key={l.c}>{l.t}</em>)}</span>
      </div>
      <div className="radar-mapwrap">
        <div
          ref={boxRef}
          className="radar-map"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{ cursor: dragRef.current ? "grabbing" : "grab", touchAction: "none" }}
        >
          <canvas ref={canvasRef} className="radar-canvas" />
        </div>
        <div className="radar-zoom">
          <button type="button" onClick={() => zoomBy(1)} title="Zoom avanti" aria-label="Zoom avanti">+</button>
          <button type="button" onClick={() => zoomBy(-1)} title="Zoom indietro" aria-label="Zoom indietro">−</button>
        </div>
        {stato === "load" && <div className="radar-veil">Caricamento dati meteo…</div>}
        {stato === "ok" && (
          <>
            <div className="radar-when">
              <span className="radar-when-time">{data[0]?.timestamp ?? "—"}</span>
              <span className="radar-attr">dati Open-Meteo • trascina per spostare • +/- per zoom</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}