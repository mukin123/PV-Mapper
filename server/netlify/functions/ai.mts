// AI analysis of a project: the page sends a compact summary of the results, this function asks Claude
// for mistakes and optimisation tips (in Bulgarian) and returns plain text.
// Needs env ANTHROPIC_API_KEY (the key stays on the server) and the write key (X-PV-Key), because every call costs money.
import type { Config } from "@netlify/functions";
import { checkKey, json, preflight } from "../shared/common.mts";

const SYSTEM = `Ти си опитен инженер по фотоволтаични и BESS проекти (предпроектно проучване, България, Румъния, Унгария).
Получаваш обобщение на резултатите от PV Планер: режим на монтаж, мощност, добив, loss tree, автоматични проверки.
Задача: на български, кратко и конкретно, подчертай (1) ГРЕШКИ И РИСКОВЕ – неща, които изглеждат неправилни или нереалистични, и (2) ПРЕПОРЪКИ ЗА ОПТИМИЗАЦИЯ – какво да се промени, с ориентировъчен ефект с числа, когато е възможно.
Използвай само подадените данни, не измисляй липсващи стойности; ако нещо не може да се прецени, кажи го.
Формат: два раздела с точно тези заглавия на отделен ред: "Грешки и рискове:" и "Препоръки:". Под всяко – списък, всеки ред започва с "- ". Без markdown, без други заглавия. Най-много 6 реда на раздел.`;

export default async (req: Request) => {
  if (req.method === "OPTIONS") return preflight();
  if (req.method !== "POST") return json({ error: "Методът не се поддържа." }, 405);
  const bad = checkKey(req);
  if (bad) return bad;
  const apiKey = Netlify.env.get("ANTHROPIC_API_KEY") || "";
  if (!apiKey) return json({ error: "AI анализът не е включен (няма ANTHROPIC_API_KEY на сървъра)." }, 503);
  const raw = await req.text();
  if (raw.length > 30_000) return json({ error: "Обобщението е твърде голямо." }, 413);
  let body: any;
  try { body = JSON.parse(raw); } catch { return json({ error: "Невалиден JSON." }, 400); }
  if (!body || typeof body.summary !== "object" || !body.summary) return json({ error: "Липсва обобщение." }, 400);
  const model = Netlify.env.get("AI_MODEL") || "claude-sonnet-5-6";
  let r: Response;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model, max_tokens: 1500, system: SYSTEM,
        messages: [{ role: "user", content: "Обобщение на проекта (JSON):\n" + JSON.stringify(body.summary) }],
      }),
    });
  } catch { return json({ error: "Няма връзка с AI услугата." }, 502); }
  if (!r.ok) return json({ error: "AI услугата върна грешка (" + r.status + ")." }, 502);
  const d: any = await r.json();
  const text = ((d.content || []) as any[]).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
  if (!text) return json({ error: "Празен отговор от AI." }, 502);
  return json({ text, model });
};

export const config: Config = { path: "/api/ai" };
