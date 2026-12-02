import { defineHandler, getQuery, createError, setHeader } from "nitro/h3";

/**
 * Proxy server-side delle tile mappa (basemap Esri Dark Gray e radar RainViewer):
 * il fetch avviene dal server con user-agent dedicato e il browser riceve PNG
 * della stessa origine, pulite e senza richieste cross-origin. Cache lunga per
 * la basemap, breve per il radar (frame nuovi ogni 10 minuti). Un primo tentativo
 * può fallire per il dual-stack IPv6/IPv4 del runtime: si riprova una volta prima
 * di dare errore.
 */

// Basemap: Esri Dark Gray Canvas (unico provider, Carto rimosso 27/11 perché
// richiede API key). Le tile valide sono sempre JPEG; se Arriva PNG significa
// errore "Zoom Level Not Supported" e viene scartato via content-type check.
const ESRI_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile";
const RADAR_CACHE_URL = "https://tilecache.rainviewer.com/v2/radar";
const TIMEOUT_MS = 8_000;
const UA = "LaMeteoDeiConigli/1.0 (carta dei temporali per piloti di volo libero)";

export default defineHandler(async (event) => {
  const q = getQuery(event);
  const frame = String(q.frame ?? "");
  const z = String(q.z ?? "");
  const x = String(q.x ?? "");
  const y = String(q.y ?? "");

  const zn = Number(z), xn = Number(x), yn = Number(y);
  if (!Number.isInteger(zn) || zn < 0 || zn > 13 || !Number.isInteger(xn) || xn < 0 || xn >= 2 ** zn || !Number.isInteger(yn) || yn < 0 || yn >= 2 ** zn) {
    throw createError({ statusCode: 400, statusMessage: "coordinate tile non valide" });
  }

  let url: string;
  let cache: string;
  if (frame) {
    /* 26/11: RainViewer ha ritirato gli URL col timestamp grezzo (410 Gone /
       tile di errore «Zoom Level Not Supported») — i frame si riferiscono ora
       con l'hash contenuto nel `path` dell'API (es. /v2/radar/98290113fa46).
       Si accetta solo l'hash alfanumerico minuscolo, mai un percorso libero. */
    if (!/^[a-f0-9]{8,32}$/.test(frame)) throw createError({ statusCode: 400, statusMessage: "frame radar non valido" });
    url = `${RADAR_CACHE_URL}/v2/radar/${frame}/256/${zn}/${xn}/${yn}/2/1_1.png`;
    cache = "public, max-age=300";
  } else {
    // Esri usa l'ordine z/y/x e serve JPEG
    url = `${ESRI_URL}/${zn}/${yn}/${xn}`;
    cache = "public, max-age=3600";
  }

  let res: Response | null = null;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": UA } });
      /* Esri a volte risponde 200 con l'immagine di errore «Zoom Level Not
         Supported» (PNG con trasparenza) quando l'egress è limitato: le tile
         valide del Dark Gray Base sono SEMPRE JPEG (verificato z8–z16, burst
         paralleli inclusi). Una PNG = tile di errore: non va mai servita né
         messa in cache → si scarta qui, si riprova e se persiste si risponde 502. */
      if ((r.headers.get("content-type") ?? "").includes("png")) {
        throw createError({ statusCode: 502, statusMessage: "tile di errore (png)" });
      }
      if (!r.ok) {
        throw createError({ statusCode: r.status === 404 ? 404 : 502, statusMessage: "tile non disponibile" });
      }
      res = r;
    } catch (e) {
      lastErr = e;
      res = null;
    } finally {
      clearTimeout(timer);
    }
  }
  if (!res) {
    throw lastErr ?? createError({ statusCode: 502, statusMessage: "tile non disponibile" });
  }

  const buf = await res.arrayBuffer();
  if (buf.byteLength === 0 || buf.byteLength > 2_000_000) {
    throw createError({ statusCode: 502, statusMessage: "tile anomala" });
  }
  const ctype = res.headers.get("content-type")?.includes("jpeg") ? "image/jpeg" : "image/png";
  setHeader(event, "Content-Type", ctype);
  setHeader(event, "Cache-Control", cache);
  return new Response(buf, { status: 200, headers: { "Content-Type": ctype, "Cache-Control": cache } });
});