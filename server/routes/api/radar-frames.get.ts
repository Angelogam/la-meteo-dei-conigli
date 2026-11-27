import { defineHandler } from "nitro";
import { createError, setHeader } from "nitro/h3";

/**
 * Proxy server-side della lista frame RainViewer (weather-maps.json):
 * in ambiente sandbox le richieste esterne dirette dal browser possono
 * essere bloccate (egress/CORS) e la card radar si nasconderebbe; il proxy
 * same-origin garantisce il JSON pulito. Cache breve: i frame radar
 * cambiano ogni ~10 minuti. Un primo tentativo può fallire per il
 * dual-stack IPv6/IPv4 del runtime: si riprova una volta prima di dare
 * errore (stessa logica di /api/map-tile).
 */
const RAINVIEWER_URL = "https://api.rainviewer.com/public/weather-maps.json";
const TIMEOUT_MS = 10_000;
const UA = "LaMeteoDeiConigli/1.0 (carta dei temporali per piloti di volo libero)";

export default defineHandler(async (event) => {
  let res: Response | null = null;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(RAINVIEWER_URL, {
        signal: ctrl.signal,
        headers: { "User-Agent": UA, Accept: "application/json" },
      });
      if (!r.ok) throw new Error(`RainViewer ${r.status}`);
      res = r;
    } catch (e) {
      lastErr = e;
      res = null;
    } finally {
      clearTimeout(timer);
    }
  }
  if (!res) {
    throw createError({
      statusCode: 502,
      statusMessage: "RainViewer non raggiungibile",
      message: String(lastErr ?? "ultimo tentativo fallito"),
    });
  }

  const body = await res.text();
  setHeader(event, "Content-Type", "application/json");
  setHeader(event, "Cache-Control", "public, max-age=300");
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" },
  });
});
