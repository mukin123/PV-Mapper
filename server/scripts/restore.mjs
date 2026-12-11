// Loads a backup (lib.json + proj-*.json, as made on 2026-12-11) into the server.
// Usage: PV_WRITE_KEY=... node scripts/restore.mjs <backup-folder> [https://pv-planer.netlify.app]
import { readFileSync, readdirSync } from "node:fs";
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

const lib = JSON.parse(readFileSync(join(dir, "lib.json"), "utf8"));
let n = 0;
for (const [type, items] of Object.entries(lib)) {
  for (const item of items || []) {
    await post("/api/lib", { type, item, restore: true });
    n++;
  }
}
console.log(`Library: ${n} items restored`);

for (const f of readdirSync(dir).filter((f) => /^proj-p.+\.json$/.test(f)).sort()) {
  const p = JSON.parse(readFileSync(join(dir, f), "utf8"));
  const { state, ...meta } = p;
  const j = await post("/api/proj", { ...meta, state, restore: true });
  console.log(`Project ${p.name}: ${j.meta.id}`);
}
