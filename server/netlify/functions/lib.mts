// Equipment library: GET returns all types; POST {type,item} adds or replaces an item
// (same manufacturer + model), POST {type,del:true,item:{man,model}} deletes it.
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { checkKey, json, preflight, readSeed } from "../shared/common.mts";

const TYPES = ["pan", "ond", "tr", "tbl", "loss", "fin", "bat", "pcs"];
const KEY = "library";
type Item = Record<string, unknown>;
type Lib = Record<string, Item[]>;

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const same = (a: Item, b: Item) => norm(a.man) === norm(b.man) && norm(a.model) === norm(b.model);

async function load(store: ReturnType<typeof getStore>): Promise<Lib> {
  let d = (await store.get(KEY, { type: "json" })) as Lib | null;
  if (d === null) {
    // Empty store: fill it once from the backup seed, if the deploy has one.
    d = (readSeed()?.lib as Lib) || {};
    if (Object.keys(d).length) await store.setJSON(KEY, d);
  }
  for (const t of TYPES) if (!Array.isArray(d[t])) d[t] = [];
  return d;
}

export default async (req: Request) => {
  if (req.method === "OPTIONS") return preflight();
  const store = getStore({ name: "pvplaner-lib", consistency: "strong" });
  if (req.method === "GET") return json(await load(store));
  if (req.method !== "POST") return json({ error: "Методът не се поддържа." }, 405);

  const bad = checkKey(req);
  if (bad) return bad;
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Невалиден JSON." }, 400); }
  const { type, item, del } = body || {};
  if (!TYPES.includes(type)) return json({ error: "Непознат тип: " + type }, 400);
  if (!item || typeof item !== "object" || !item.model) return json({ error: "Липсва модел." }, 400);
  if (JSON.stringify(item).length > 200_000) return json({ error: "Записът е твърде голям." }, 413);

  const lib = await load(store);
  const list = lib[type].filter((x) => !same(x, item));
  if (del) {
    if (list.length === lib[type].length) return json({ error: "Няма такъв запис." }, 404);
  }
  const saved = del ? null : { ...item, t: typeof item.t === "number" && body.restore ? item.t : Date.now() };
  const updated = !del && list.length < lib[type].length;
  if (saved) list.push(saved);
  lib[type] = list;
  await store.setJSON(KEY, lib);
  // The library page uses item (to select it in the project) and updated (an existing record was replaced).
  return json(saved ? { ok: true, count: list.length, item: saved, updated } : { ok: true, count: list.length });
};

export const config: Config = { path: "/api/lib" };
