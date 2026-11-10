// KI-Test: erzeugt einen Probefall über Cloudflare Workers AI (REST) und speichert ihn.
// Aufruf: node ki/lauf.mjs [modell] [ausgabeordner]
// Zugang: entweder Network-Secret für api.cloudflare.com (Header Authorization)
// oder Umgebungsvariable CLOUDFLARE_API_TOKEN. Konto-ID: CLOUDFLARE_ACCOUNT_ID oder automatisch.
import { writeFile, mkdir } from "node:fs/promises";
import { erzeugeFall } from "./pipeline.mjs";
import { baueHtml } from "./heft-html.mjs";

const API = "https://api.cloudflare.com/client/v4";
const modell = process.argv[2] || "@cf/openai/gpt-oss-120b";
const ziel = process.argv[3] || "ausgabe";
const kopf = { "Content-Type": "application/json" };
if (process.env.CLOUDFLARE_API_TOKEN) kopf.Authorization = "Bearer " + process.env.CLOUDFLARE_API_TOKEN;

async function cf(pfad, body) {
  const r = await fetch(API + pfad, { method: body ? "POST" : "GET", headers: kopf, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(`${r.status} ${pfad}: ${JSON.stringify(j.errors || j).slice(0, 300)}`);
  return j.result;
}

let konto = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!konto) konto = (await cf("/accounts"))[0]?.id;
if (!konto) throw new Error("Keine Cloudflare-Konto-ID gefunden");

const verbrauch = { aufrufe: 0, eingabe: 0, ausgabe: 0, sekunden: 0 };

// Holt den Antworttext aus den verschiedenen Antwortformen der Modelle
function textAus(res) {
  if (typeof res?.response === "string") return res.response;
  if (res?.response && typeof res.response === "object") return JSON.stringify(res.response);
  if (res?.choices?.[0]?.message?.content) return res.choices[0].message.content;
  for (const o of res?.output || []) for (const c of o.content || []) if (c.type === "output_text") return c.text;
  throw new Error("Unbekanntes Antwortformat: " + JSON.stringify(res).slice(0, 300));
}

async function callModel(prompt, was) {
  const t = Date.now();
  const body = modell.includes("gpt-oss")
    ? { input: [{ role: "user", content: prompt }], reasoning: { effort: "low" } }
    : { messages: [{ role: "user", content: prompt }], max_tokens: 6000, temperature: 0.8 };
  const res = await cf(`/accounts/${konto}/ai/run/${modell}`, body);
  verbrauch.aufrufe++;
  verbrauch.sekunden += (Date.now() - t) / 1000;
  const u = res.usage || {};
  verbrauch.eingabe += u.prompt_tokens || u.input_tokens || 0;
  verbrauch.ausgabe += u.completion_tokens || u.output_tokens || 0;
  console.log(`  ${was}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  return textAus(res);
}

const eingabe = {
  thema: "Ein Familienfest in einem alten Weingut an der Mosel, Herbst 1958",
  stimmung: "spannend mit etwas Humor",
  alter: "Erwachsene, 25 bis 35",
  schwierigkeit: "mittel",
  sprache: "Deutsch",
  wuensche: "Stilvoll, ein bisschen Old Money. Keine Schusswaffen.",
  gaeste: ["Gast 1", "Gast 2", "Gast 3", "Gast 4", "Gast 5", "Gast 6"].map((name) => ({ name })),
};

console.log("Modell:", modell);
const fall = await erzeugeFall(eingabe, callModel, (m) => console.log(m));
await mkdir(ziel, { recursive: true });
const name = modell.split("/").pop();
await writeFile(`${ziel}/fall-${name}.json`, JSON.stringify({ modell, eingabe, verbrauch, ...fall }, null, 2));
await writeFile(`${ziel}/fall-${name}.html`, baueHtml({ modell, verbrauch, ...fall }));
console.log("Verbrauch:", JSON.stringify(verbrauch));
console.log("Gespeichert in", ziel);
