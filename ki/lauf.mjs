// KI-Test: erzeugt einen Probefall über Cloudflare Workers AI (REST) und speichert ihn.
// Aufruf: node ki/lauf.mjs [modell] [ausgabeordner]
// Zugang: entweder Network-Secret für api.cloudflare.com (Header Authorization)
// oder Umgebungsvariable CLOUDFLARE_API_TOKEN. Konto-ID: CLOUDFLARE_ACCOUNT_ID oder automatisch.
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { erzeugeFall } from "./pipeline.mjs";
import { baueHtml } from "./heft-html.mjs";
import { baueDruck } from "./beweise-druck.mjs";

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

const verbrauch = { aufrufe: 0, eingabe: 0, ausgabe: 0, neuronen: 0, sekunden: 0 };

const verbrauchNeu = () => ({ eingabe: 0, ausgabe: 0, neuronen: 0 });

// Die Antwort wird Stück für Stück gelesen (Stream). Lange Antworten brechen sonst nach 30 Sekunden ab.
async function stream(pfad, body) {
  const r = await fetch(API + pfad, { method: "POST", headers: kopf, body: JSON.stringify({ ...body, stream: true }) });
  if (!r.ok) throw new Error(`${r.status} ${pfad}: ${(await r.text()).slice(0, 200)}`);
  let text = "", rest = "", u = verbrauchNeu();
  const dec = new TextDecoder();
  for await (const stueck of r.body) {
    rest += dec.decode(stueck, { stream: true });
    const zeilen = rest.split("\n");
    rest = zeilen.pop();
    for (const z of zeilen) {
      if (!z.startsWith("data: ") || z.includes("[DONE]")) continue;
      let d; try { d = JSON.parse(z.slice(6)); } catch { continue; }
      const delta = d.choices?.[0]?.delta?.content;
      if (typeof delta === "string") text += delta;
      // Die letzte Zeile ohne "choices" trägt die Summe des Verbrauchs
      if (!d.choices && d.usage) u = { eingabe: d.usage.prompt_tokens || 0, ausgabe: d.usage.completion_tokens || 0, neuronen: d.usage.neurons || 0 };
    }
  }
  return { text, u };
}

async function callModel(prompt, was) {
  const t = Date.now();
  let antwort;
  for (let versuch = 1; ; versuch++) {
    try {
      antwort = await stream(`/accounts/${konto}/ai/run/${modell}`, { messages: [{ role: "user", content: prompt }], max_tokens: 16000, temperature: 0.8, reasoning_effort: (["kern", "beweise"].includes(was) || was.startsWith("szene")) ? (process.env.DENKEN || "medium") : "low" });
      break;
    } catch (e) { if (versuch >= 3) throw e; }
  }
  verbrauch.aufrufe++;
  verbrauch.sekunden += (Date.now() - t) / 1000;
  verbrauch.eingabe += antwort.u.eingabe;
  verbrauch.ausgabe += antwort.u.ausgabe;
  verbrauch.neuronen += antwort.u.neuronen;
  console.log(`  ${was}: ${((Date.now() - t) / 1000).toFixed(1)} s, ${Math.round(antwort.u.neuronen)} Neuronen, ${antwort.u.ausgabe} Tokens (Summe ${Math.round(verbrauch.neuronen)})`);
  return antwort.text;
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
await mkdir(ziel, { recursive: true });
const name = modell.split("/").pop() + (process.env.LAUF ? "-" + process.env.LAUF : "");
// Fertige Teilschritte landen in einer Datei. Bricht ein Lauf ab, macht der nächste dort weiter.
const merkDatei = `${ziel}/teile-${name}.json`;
const teile = await readFile(merkDatei, "utf8").then(JSON.parse).catch(() => ({}));
const speicher = { lade: (was) => teile[was], merke: async (was, wert) => { teile[was] = wert; await writeFile(merkDatei, JSON.stringify(teile)); } };
const fall = await erzeugeFall(eingabe, callModel, (m) => console.log(m), speicher);
await writeFile(`${ziel}/fall-${name}.json`, JSON.stringify({ modell, eingabe, verbrauch, ...fall }, null, 2));
await writeFile(`${ziel}/fall-${name}.html`, baueHtml({ modell, verbrauch, ...fall }));
await writeFile(`${ziel}/beweise-${name}.html`, baueDruck(fall));
console.log("Verbrauch:", JSON.stringify(verbrauch));
console.log("Gespeichert in", ziel);
