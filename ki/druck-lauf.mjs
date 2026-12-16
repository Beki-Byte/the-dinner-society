// Erzeugt für einen fertigen Fall nur die druckbaren Beweisstücke nach und baut die Druckseite.
// Aufruf: node ki/druck-lauf.mjs <teile-datei> <ziel.html> [modell]
import { readFile, writeFile } from "node:fs/promises";
import { SZENEN, erzeugeSchriftstuecke } from "./pipeline.mjs";
import { baueDruck } from "./beweise-druck.mjs";

const [datei, ziel, modell = "@cf/google/gemma-4-26b-a4b-it"] = process.argv.slice(2);
const API = "https://api.cloudflare.com/client/v4", konto = process.env.CLOUDFLARE_ACCOUNT_ID;
const kopf = { "Content-Type": "application/json" };
if (process.env.CLOUDFLARE_API_TOKEN) kopf.Authorization = "Bearer " + process.env.CLOUDFLARE_API_TOKEN;
const t = JSON.parse(await readFile(datei, "utf8"));
const g = { ...t.kern, ...t.beweise, ...t.enthuellungen };
const szenen = {};
for (const s of SZENEN) if (t["szene " + s.key]) {
  const sc = structuredClone(t["szene " + s.key]);
  for (const a of t["lektorat " + s.key]?.aenderungen || []) if (sc.zeilen[a.nr - 1] && a.text) sc.zeilen[a.nr - 1].text = a.text;
  szenen[s.key] = sc;
}
let neuronen = 0;
async function callModel(prompt, was) {
  const t0 = Date.now();
  const r = await fetch(`${API}/accounts/${konto}/ai/run/${modell}`, { method: "POST", headers: kopf, body: JSON.stringify({ messages: [{ role: "user", content: prompt }], max_tokens: 12000, temperature: 0.8, reasoning_effort: "low", stream: true }) });
  if (!r.ok) throw new Error(`${r.status}: ${(await r.text()).slice(0, 200)}`);
  let text = "", rest = "", n = 0;
  const dec = new TextDecoder();
  for await (const st of r.body) {
    rest += dec.decode(st, { stream: true });
    const zz = rest.split("\n"); rest = zz.pop();
    for (const z of zz) {
      if (!z.startsWith("data: ") || z.includes("[DONE]")) continue;
      let d; try { d = JSON.parse(z.slice(6)); } catch { continue; }
      const c = d.choices?.[0]?.delta?.content; if (typeof c === "string") text += c;
      if (!d.choices && d.usage) n = d.usage.neurons || 0;
    }
  }
  neuronen += n;
  console.log(`  ${was}: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${Math.round(n)} Neuronen`);
  return text;
}
const speicher = { lade: (w) => t[w], merke: async (w, v) => { t[w] = v; await writeFile(datei, JSON.stringify(t)); } };
const { schriftstuecke, offen } = await erzeugeSchriftstuecke(g, { sprache: "Deutsch", thema: process.env.THEMA || t.kern.schauplatz }, szenen, callModel, console.log, speicher);
await writeFile(ziel, baueDruck({ gerippe: g, schriftstuecke }));
console.log("Offen:", offen.join("; ") || "nichts", "| Neuronen:", Math.round(neuronen));
