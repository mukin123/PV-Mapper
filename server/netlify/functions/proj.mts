// Shared projects: GET lists them, GET ?id= returns one, POST {name,state,kwp,lat,lng}
// saves (same name = overwrite, keeps the id), DELETE ?id= removes one.
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { checkKey, json, preflight, readSeed } from "../shared/common.mts";

type Meta = { id: string; name: string; t: number; sys: string; kwp: number | null; lat: number | null; lng: number | null };
const INDEX = "index";
const newId = () => "p" + Math.random().toString(36).slice(2, 9);
const validId = (id: unknown): id is string => typeof id === "string" && /^p[a-z0-9]{3,20}$/.test(id);
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);

export default async (req: Request) => {
  if (req.method === "OPTIONS") return preflight();
  const store = getStore({ name: "pvplaner-proj", consistency: "strong" });
  const id = new URL(req.url).searchParams.get("id") || "";
  let index = (await store.get(INDEX, { type: "json" })) as Meta[] | null;
  if (index === null) {
    // Empty store: fill it once from the backup seed, if the deploy has one.
    index = [];
    const seed = readSeed()?.proj;
    if (Array.isArray(seed) && seed.length) {
      for (const { state, ...meta } of seed) {
        if (!validId(meta.id) || !state) continue;
        await store.setJSON("p/" + meta.id, state);
        index.push(meta as Meta);
      }
      await store.setJSON(INDEX, index);
    }
  }

  if (req.method === "GET") {
    if (!id) return json(index);
    const meta = index.find((m) => m.id === id);
    const state = meta && validId(id) ? await store.get("p/" + id, { type: "json" }) : null;
    if (!meta || !state) return json({ error: "Проектът не е намерен." }, 404);
    return json({ ...meta, state });
  }

  const bad = checkKey(req);
  if (bad) return bad;

  if (req.method === "DELETE") {
    if (!index.some((m) => m.id === id)) return json({ error: "Проектът не е намерен." }, 404);
    await store.delete("p/" + id);
    await store.setJSON(INDEX, index.filter((m) => m.id !== id));
    return json({ ok: true });
  }

  if (req.method !== "POST") return json({ error: "Методът не се поддържа." }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Невалиден JSON." }, 400); }
  const name = String(body?.name || "").trim().slice(0, 200);
  if (!name || !body.state || typeof body.state !== "object") return json({ error: "Липсва име или данни." }, 400);
  if (JSON.stringify(body.state).length > 4_500_000) return json({ error: "Проектът е твърде голям." }, 413);

  const old = index.find((m) => m.name.toLowerCase() === name.toLowerCase());
  // A restore from backup passes restore:true with the original id and time; normal saves don't.
  const keepId = body.restore && validId(body.id) && !index.some((m) => m.id === body.id);
  const pid = old ? old.id : keepId ? body.id : newId();
  const meta: Meta = {
    id: pid,
    name,
    t: (body.restore && num(body.t)) || Date.now(),
    sys: String(body.sys || body.state.sys || "utility"),
    kwp: num(body.kwp),
    lat: num(body.lat),
    lng: num(body.lng),
  };
  await store.setJSON("p/" + pid, body.state);
  await store.setJSON(INDEX, index.filter((m) => m.id !== pid).concat(meta));
  return json({ ok: true, meta });
};

export const config: Config = { path: "/api/proj" };
