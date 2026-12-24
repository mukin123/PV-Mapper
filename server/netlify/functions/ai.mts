// AI analysis of a project: the page sends a compact summary of the results, this function asks Claude
// for mistakes and optimisation tips (in Bulgarian) and returns plain text.
// Needs the write key (X-PV-Key) and one provider key in env (the key stays on the server): GEMINI_API_KEY (Google, has a free tier)
// or ANTHROPIC_API_KEY. Gemini is used when both are set. Optional AI_MODEL overrides the default model.
import type { Config } from "@netlify/functions";
import { checkKey, json, preflight } from "../shared/common.mts";

const SYSTEM = `Ти си опитен инженер по фотоволтаични и BESS проекти (предпроектно проучване, България, Румъния, Унгария).
Получаваш обобщение на резултатите от PV Планер: режим на монтаж, мощност, добив, loss tree, автоматични проверки.
Обобщението е за един подобект. modeName е видът монтаж; всички норми зависят от него.
Всяка проверка в checks има status (ok / warn / bad) и norm – нормалния диапазон ЗА ТОЗИ монтаж, изчислен от приложението. Приемай тези диапазони за меродавни:
- не наричай грешка или нереалистична стойност със status ok и не прилагай норми от друг вид монтаж (напр. GCR 0,35–0,45 и 1 MWp/ха са за южни редове, не за изток–запад, където GCR 0,45–0,85 и 0,7–1,8 MWp/ха са нормални);
- при status warn стойността е до 10 % извън диапазона (или леко повишена) – опиши я като леко отклонение, не като невъзможна.
Задача: кратко и конкретно, подчертай (1) ГРЕШКИ И РИСКОВЕ и (2) ПРЕПОРЪКИ ЗА ОПТИМИЗАЦИЯ – какво да се промени, с ориентировъчен ефект с числа, когато е възможно. Отчитай компромисите (напр. по-нисък DC/AC намалява клипинга, но може да оскъпи проекта). Ако няма съществени проблеми, кажи го, без да измисляш такива.
Използвай само подадените данни, не измисляй липсващи стойности; ако нещо не може да се прецени, кажи го.
Формат: два раздела с точно тези заглавия на отделен ред: "Грешки и рискове:" и "Препоръки:". Под всяко – списък, всеки ред започва с "- ". Без markdown, без други заглавия. Най-много 6 реда на раздел.`;

// The provider's own explanation, so a refusal (quota, billing, bad key) can be told apart. Never contains our key.
async function why(r: Response): Promise<string> {
  try {
    const d: any = await r.json();
    const m = String(d?.error?.message || "").replace(/\s+/g, " ").slice(0, 200);
    return m ? ": " + m : "";
  } catch { return ""; }
}

// Newest Flash models this key can use, asked from Google when the usual names stop working.
async function listFlash(key: string): Promise<string[]> {
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { headers: { "x-goog-api-key": key } });
    if (!r.ok) return [];
    const d: any = await r.json();
    const ver = (n: string) => Number(n.split("-")[1]) || 0;
    return ((d.models || []) as any[])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter((n) => /^gemini-[0-9.]+-flash(-lite)?$/.test(n))
      .sort((a, b) => ver(b) - ver(a) || a.length - b.length)
      .slice(0, 4);
  } catch { return []; }
}

export default async (req: Request) => {
  if (req.method === "OPTIONS") return preflight();
  if (req.method !== "POST") return json({ error: "Методът не се поддържа." }, 405);
  const bad = checkKey(req);
  if (bad) return bad;
  const gKey = Netlify.env.get("GEMINI_API_KEY") || "", aKey = Netlify.env.get("ANTHROPIC_API_KEY") || "";
  if (!gKey && !aKey) return json({ error: "AI анализът не е включен (няма ключ на сървъра)." }, 503);
  const raw = await req.text();
  if (raw.length > 30_000) return json({ error: "Обобщението е твърде голямо." }, 413);
  let body: any;
  try { body = JSON.parse(raw); } catch { return json({ error: "Невалиден JSON." }, 400); }
  if (!body || typeof body.summary !== "object" || !body.summary) return json({ error: "Липсва обобщение." }, 400);
  const en = body.summary.lang === "en";
  const system = SYSTEM + (en ? "\nWrite the whole answer in English only. Use exactly these headings: \"Errors and risks:\" and \"Recommendations:\"." : "\nПиши изцяло на български, без английски думи.");
  const prompt = "Обобщение на проекта (JSON):\n" + JSON.stringify(body.summary);
  const override = Netlify.env.get("AI_MODEL") || "";
  let text = "", model = "";
  try {
    if (gKey) {
      // The "-latest" names follow Google's newest models. If they fail (retired, free limit, overload),
      // try the light one and then whatever Flash models Google lists for this key.
      const models = override ? [override] : ["gemini-flash-latest", "gemini-flash-lite-latest"];
      let r!: Response, listed = !!override;
      for (let i = 0; i < models.length; i++) {
        model = models[i];
        r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
          method: "POST",
          headers: { "x-goog-api-key": gKey, "content-type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            // thinking tokens count towards the limit, so leave room for the answer
            generationConfig: { maxOutputTokens: 8000 },
          }),
        });
        if (![404, 429, 503].includes(r.status)) break;
        if (i === models.length - 1 && !listed) {
          listed = true;
          models.push(...(await listFlash(gKey)).filter((m) => !models.includes(m)));
        }
      }
      if (!r.ok) return json({ error: "AI услугата (Gemini) върна грешка (" + r.status + (r.status === 429 ? ", лимитът е изчерпан, опитай по-късно" : "") + ")" + (await why(r)) }, 502);
      const d: any = await r.json();
      text = ((d.candidates?.[0]?.content?.parts || []) as any[]).map((c) => c.text || "").join("\n").trim();
    } else {
      model = override || "claude-sonnet-5-6";
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": aKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: 1500, system: system, messages: [{ role: "user", content: prompt }] }),
      });
      if (!r.ok) return json({ error: "AI услугата (Anthropic) върна грешка (" + r.status + (r.status === 402 ? ", няма кредит; провери дали е сложена променлива GEMINI_API_KEY" : "") + ")" + (await why(r)) }, 502);
      const d: any = await r.json();
      text = ((d.content || []) as any[]).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
    }
  } catch { return json({ error: "Няма връзка с AI услугата." }, 502); }
  if (!text) return json({ error: "Празен отговор от AI." }, 502);
  return json({ text, model });
};

export const config: Config = { path: "/api/ai" };
