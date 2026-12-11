// User settings shared between devices: GET returns {items:{key:{v,t}}};
// POST {items:{key:{v}}} saves the given keys (v = string from localStorage, or null = removed).
// The server sets t (its own clock), so devices with wrong clocks still agree on what is newest.
import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";
import { checkKey, json, preflight } from "../shared/common.mts";

const KEYS = ["pvplaner.settings", "pvplaner.defaults", "pvplaner.btpl", "pvplaner.breg"];
const DOC = "prefs";
type Items = Record<string, { v: string | null; t: number }>;

export default async (req: Request) => {
  if (req.method === "OPTIONS") return preflight();
  const store = getStore({ name: "pvplaner-prefs", consistency: "strong" });
  const load = async () => ((await store.get(DOC, { type: "json" })) as Items | null) || {};
  if (req.method === "GET") return json({ items: await load() });
  if (req.method !== "POST") return json({ error: "Методът не се поддържа." }, 405);

  const bad = checkKey(req);
  if (bad) return bad;
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Невалиден JSON." }, 400); }
  const inp = body && typeof body.items === "object" && body.items ? body.items : null;
  if (!inp) return json({ error: "Липсват данни." }, 400);
  const items = await load();
  const now = Date.now(), done: Record<string, number> = {};
  for (const [k, x] of Object.entries(inp as Record<string, any>)) {
    if (!KEYS.includes(k)) return json({ error: "Непознат ключ: " + k }, 400);
    const v = x && typeof x.v === "string" ? x.v : null;
    if (v !== null && v.length > 300_000) return json({ error: "Записът е твърде голям: " + k }, 413);
    items[k] = { v, t: now };
    done[k] = now;
  }
  await store.setJSON(DOC, items);
  return json({ ok: true, items: done });
};

export const config: Config = { path: "/api/prefs" };
