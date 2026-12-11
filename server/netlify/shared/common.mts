import { readFileSync } from "node:fs";
import { join } from "node:path";

// Shared helpers for the PV Planer server functions.
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,X-PV-Key",
  "Access-Control-Max-Age": "86400",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Writes need the X-PV-Key header to match the PV_WRITE_KEY environment variable.
 *  Returns an error response, or null when the key is fine. */
export function checkKey(req: Request): Response | null {
  const want = Netlify.env.get("PV_WRITE_KEY") || "";
  if (!want) return json({ error: "Записът на сървъра е изключен (няма зададен ключ)." }, 503);
  const got = req.headers.get("x-pv-key") || "";
  if (!safeEqual(got, want)) return json({ error: "Грешен или липсващ ключ за запис." }, 401);
  return null;
}

/** One-time seed: netlify/seed/seed.json is added to the deploy only (never to git).
 *  It holds {lib:{...}, proj:[{id,name,...,state}]} from the backup. */
export function readSeed(): any | null {
  const tries = [join(process.cwd(), "netlify/seed/seed.json"), "/var/task/netlify/seed/seed.json"];
  for (const p of tries) {
    try { return JSON.parse(readFileSync(p, "utf8")); } catch {}
  }
  return null;
}
