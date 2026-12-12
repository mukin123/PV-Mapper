// PVGIS proxy (PVGIS sends no CORS headers). Passes the app's query on to PVcalc
// with peakpower=1 and JSON output. With tool=horizon it returns the horizon
// profile (PVGIS printhorizon) instead.
import type { Config } from "@netlify/functions";
import { CORS, json, preflight } from "../shared/common.mts";

const ALLOWED = ["lat", "lon", "loss", "angle", "aspect", "inclined_axis", "inclinedaxisangle", "mountingplace", "raddatabase", "pvtechchoice"];

export default async (req: Request) => {
  if (req.method === "OPTIONS") return preflight();
  if (req.method !== "GET") return json({ error: "Методът не се поддържа." }, 405);
  const inp = new URL(req.url).searchParams;
  const lat = Number(inp.get("lat")), lon = Number(inp.get("lon"));
  if (!inp.get("lat") || !inp.get("lon") || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    return json({ error: "Невалидни координати." }, 400);
  const horizon = inp.get("tool") === "horizon";
  const q = new URLSearchParams(horizon ? { lat: String(lat), lon: String(lon), outputformat: "json" } : { peakpower: "1", outputformat: "json" });
  if (!horizon) {
    for (const k of ALLOWED) {
      const v = inp.get(k);
      if (v !== null && /^[-0-9.a-zA-Z_]{1,30}$/.test(v)) q.set(k, v);
    }
    if (!q.has("loss")) q.set("loss", "14");
  }
  let r: Response;
  try {
    r = await fetch("https://re.jrc.ec.europa.eu/api/v5_3/" + (horizon ? "printhorizon" : "PVcalc") + "?" + q.toString());
  } catch {
    return json({ error: "PVGIS не отговаря." }, 502);
  }
  return new Response(await r.text(), {
    status: r.status,
    headers: {
      ...CORS,
      "Content-Type": r.headers.get("content-type") || "application/json",
      "Cache-Control": r.ok ? "public, max-age=86400" : "no-store",
    },
  });
};

export const config: Config = { path: "/api/pvgis" };
