// Loads a backup into the server. The backup is either a folder (lib.json + proj-*.json, as made on 2026-12-11)
// or one nightly backup file (pv-planer-backup-YYYY-MM-DD.json, from GET /api/backup?date=...).
// Usage: PV_WRITE_KEY=... node scripts/restore.mjs <backup-folder-or-file> [https://pv-planer.netlify.app]
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const base = (process.argv[3] || "https://pv-planer.netlify.app").replace(/\/$/, "");
const key = process.env.PV_WRITE_KEY;
if (!dir || !key) {
  console.error("Usage: PV_WRITE_KEY=... node scripts/restore.mjs <backup-folder> [base-url]");
  process.exit(1);
}

async function post(path, body) {
  const r = await fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-PV-Key": key },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} ${r.status} ${j.error || ""}`);
  return j;
}

const isFile = statSync(dir).isFile();
const snap = isFile ? JSON.parse(readFileSync(dir, "utf8")) : null;
const lib = snap ? snap.lib || {} : JSON.parse(readFileSync(join(dir, "lib.json"), "utf8"));
let n = 0;
for (const [type, items] of Object.entries(lib)) {
  for (const item of items || []) {
    await post("/api/lib", { type, item, restore: true });
    n++;
  }
}
console.log(`Library: ${n} items restored`);

const projects = snap
  ? snap.proj || []
  : readdirSync(dir).filter((f) => /^proj-p.+\.json$/.test(f)).sort().map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
for (const p of projects) {
  const { state, ...meta } = p;
  const j = await post("/api/proj", { ...meta, state, restore: true });
  console.log(`Project ${p.name}: ${j.meta.id}`);
}

if (snap && snap.prefs && Object.keys(snap.prefs).length) {
  const items = {};
  for (const [k, x] of Object.entries(snap.prefs)) items[k] = { v: x && typeof x.v === "string" ? x.v : null };
  await post("/api/prefs", { items });
  console.log(`Settings: ${Object.keys(items).length} restored`);
}
