// Baut die Durchsicht-Seite aus dem Zwischenspeicher, auch wenn noch nicht alle Hefte fertig sind.
// Aufruf: node ki/teilstand.mjs <teile-datei> <ziel.html>
import { readFile, writeFile } from "node:fs/promises";
import { SZENEN, pruefeSpoiler, hinweise } from "./pipeline.mjs";
import { baueHtml } from "./heft-html.mjs";
const t = JSON.parse(await readFile(process.argv[2], "utf8"));
const g = { ...t.kern, ...t.beweise, ...t.enthuellungen };
const szenen = {};
for (const s of SZENEN) if (t["szene " + s.key]) {
  const sc = structuredClone(t["szene " + s.key]);
  for (const a of t["lektorat " + s.key]?.aenderungen || []) if (sc.zeilen[a.nr - 1] && a.text) sc.zeilen[a.nr - 1].text = a.text;
  szenen[s.key] = sc;
}
const hefte = Object.fromEntries(g.figuren.filter((f) => t["heft " + f.id]).map((f) => [f.id, t["heft " + f.id]]));
const spoiler = pruefeSpoiler(g, hefte, szenen).filter((x) => !(x.includes("fehlt") && !hefte[g.taeter]));
const fehlend = g.figuren.filter((f) => !hefte[f.id]).map((f) => f.name);
const notizen = [...hinweise(g, szenen), ...(fehlend.length ? [`Noch nicht erzeugt: Hefte von ${fehlend.join(", ")}`] : [])];
const verbrauch = t._verbrauch || { aufrufe: 0, sekunden: 0, neuronen: 0 };
await writeFile(process.argv[3], baueHtml({ modell: "@cf/google/gemma-4-26b-a4b-it", verbrauch, gerippe: g, szenen, hefte, spoiler, notizen }));
console.log(notizen.join("\n"), "\nSpoiler:", spoiler.join("; ") || "nichts");
