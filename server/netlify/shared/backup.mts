// Backups: a full copy of the library, projects and shared settings, kept in the Blobs store
// "pvplaner-backup" under the date (YYYY-MM-DD). The last KEEP copies are kept.
import { getStore } from "@netlify/blobs";

export const KEEP = 30;
export const backupStore = () => getStore({ name: "pvplaner-backup", consistency: "strong" });

/** Reads everything the app stores on the server. Same shape as the seed file: {lib, proj:[{...meta, state}], prefs}. */
export async function snapshot() {
  const lib = (await getStore({ name: "pvplaner-lib", consistency: "strong" }).get("library", { type: "json" })) || {};
  const ps = getStore({ name: "pvplaner-proj", consistency: "strong" });
  const index = ((await ps.get("index", { type: "json" })) as any[] | null) || [];
  const proj: any[] = [];
  for (const meta of index) {
    const state = await ps.get("p/" + meta.id, { type: "json" });
    if (state) proj.push({ ...meta, state });
  }
  const prefs = (await getStore({ name: "pvplaner-prefs", consistency: "strong" }).get("prefs", { type: "json" })) || {};
  return { app: "pv-planer-backup", v: 1, t: Date.now(), lib, proj, prefs };
}

/** Makes today's backup and removes the oldest ones. Returns {date, nProj, size, removed}. */
export async function runBackup(now = new Date()) {
  const date = now.toISOString().slice(0, 10);
  const snap = await snapshot();
  const body = JSON.stringify(snap);
  const store = backupStore();
  await store.set(date, body, { metadata: { nProj: snap.proj.length, size: body.length, t: snap.t } });
  const { blobs } = await store.list();
  const old = blobs.map((b) => b.key).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().slice(KEEP);
  for (const k of old) await store.delete(k);
  return { date, nProj: snap.proj.length, size: body.length, removed: old };
}
