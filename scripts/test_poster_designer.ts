/* Verifica visuale della locandina «Designer» (29/11):
   dati REALI da Open-Meteo per un decollo vero, SVG pagina 1 su /tmp/render.
   In bun: fetch relativo rediretto al server statico dei font, niente canvas
   (le foto passano come data-URL lette dal disco). */
import { computeLocandinaData, buildLocandinaSVG, loadLocandinaAssets, type LocandinaInput } from "../src/utils/PosterGenerator";
import { fetchPrevisioniGiornaliere } from "../src/services/openMeteoService";
import { fetchSounding } from "../src/utils/sounding";
import { generateForecast } from "../src/utils/ForecastAnalyzer";

const PORT = 4599;
const PROD = "https://la-meteo-dei-conigli.vercel.app";
const origFetch = globalThis.fetch.bind(globalThis);
(globalThis as any).fetch = (input: any, init?: any) => {
  const url = typeof input === "string" ? input : input?.url ?? "";
  if (typeof url === "string") {
    /* il proxy meteo di produzione: dati reali senza 429 dal sandbox */
    if (url.startsWith("/api/")) return origFetch(`${PROD}${url}`, init);
    if (url.includes("api.open-meteo.com")) return origFetch(`${PROD}/api/open-meteo?${url.split("?")[1] ?? ""}`, init);
    if (url.startsWith("/")) return origFetch(`http://127.0.0.1:${PORT}${url}`, init);
  }
  return origFetch(input as any, init);
};

const SITE = { name: "Rocca di Montoso", elev: 1572, lat: 44.5626, lon: 7.1811, province: "Cuneo" };

/* la prima chiamata (cache upstream fredda) sfora il timeout di 8 s del client:
   si riprova — dal secondo giro la cache Open-Meteo risponde in tempi brevi */
let data: Awaited<ReturnType<typeof fetchPrevisioniGiornaliere>> | null = null;
for (let i = 0; i < 5 && (!data || data.hourly.length === 0); i++) {
  console.log(`tentativo ${i + 1}…`);
  data = await fetchPrevisioniGiornaliere(SITE.lat, SITE.lon).catch(() => null);
  if (!data || data.hourly.length === 0) await new Promise((r) => setTimeout(r, 2500));
}
if (!data || data.hourly.length === 0) throw new Error("dati non disponibili dal proxy");
const sounding = await fetchSounding(SITE.lat, SITE.lon, SITE.elev, 0).catch(() => null);
console.log("ore scaricate:", data.hourly.length, "| sounding:", sounding?.source ?? "nessuno");

const today = new Date();
today.setHours(12, 0, 0, 0);
const dayHourly = data.hourly.filter((h) => h.time.getDate() === today.getDate() && h.time.getMonth() === today.getMonth());
const analysis = generateForecast(SITE.name, data.current, dayHourly.length ? dayHourly : data.hourly, data.daily.length ? [data.daily[0]] : data.daily);

const input: LocandinaInput = {
  siteName: SITE.name,
  province: SITE.province,
  date: today,
  elevation: SITE.elev,
  current: data.current,
  hourly: data.hourly,
  daily: {
    tempMax: data.daily[0]?.tempMax,
    temperatureMax: data.daily[0]?.temperatureMax,
    uvIndexMax: data.daily[0]?.uvIndexMax,
    sunrise: data.daily[0]?.sunrise,
    sunset: data.daily[0]?.sunset,
  },
  report: analysis.report,
  probabilities: analysis.probabilities,
  sounding,
};

/* i font devono finire in ASSET_CACHE (pageSvg li legge da lì) */
await loadLocandinaAssets();

const photoDataUrl = async (p: string) => {
  const buf = Buffer.from(await Bun.file(p).arrayBuffer());
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
};
const bg = await photoDataUrl(new URL("../public/locandine/foto/parapendio-verde.jpg", import.meta.url).pathname);
const valley = await photoDataUrl(new URL("../public/locandine/foto/parapendio-quota.jpg", import.meta.url).pathname);

const d = computeLocandinaData(input);
console.log("zero termico:", d.zeroTermico, "| verdetto:", d.verdettoGiornata.label, d.verdettoGiornata.dots, "punti");
console.log("statVentoQuota:", d.statVentoQuota.dir, d.statVentoQuota.range, "a", d.statVentoQuota.quota, "m");
console.log("evoluzione:", d.evoluzione.map((e) => `${e.ora} ${e.temp}`).join(" · "));
console.log("windRows:", d.windRows.length, "| profilo:", d.profilo.length, "livelli", d.profiloSource);

const page1 = buildLocandinaSVG({ data: d, fonts: null, bg, valley, windgramImage: null });
await Bun.write("/tmp/render/page1.svg", page1.svg);
console.log("SVG pagina 1 scritto:", page1.svg.length, "caratteri");
