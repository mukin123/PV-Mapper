// Backups (all need the write key in X-PV-Key):
//   GET              list of backups [{date, nProj, size, t}], newest first
//   GET ?date=YYYY-MM-DD  the backup file itself (download)
//   POST             make a backup now (same as the nightly one)
import type { Config } from "@netlify/functions";
import { checkKey, json, preflight } from "../shared/common.mts";
import { backupStore, runBackup } from "../shared/backup.mts";

export default async (req: Request) => {
  if (req.method === "OPTIONS") return preflight();
  const bad = checkKey(req);
  if (bad) return bad;
  const store = backupStore();

  if (req.method === "POST") return json({ ok: true, ...(await runBackup()) });
  if (req.method !== "GET") return json({ error: "Методът не се поддържа." }, 405);

  const date = new URL(req.url).searchParams.get("date") || "";
  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: "Невалидна дата." }, 400);
    const body = await store.get(date, { type: "text" });
    if (body === null) return json({ error: "Няма копие за тази дата." }, 404);
    return new Response(body, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="pv-planer-backup-${date}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }
  const { blobs } = await store.list();
  const out = [];
  for (const b of blobs.filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.key))) {
    const m = await store.getMetadata(b.key);
    out.push({ date: b.key, ...(m?.metadata || {}) });
  }
  out.sort((a, b) => (a.date < b.date ? 1 : -1));
  return json(out);
};

export const config: Config = { path: "/api/backup" };
