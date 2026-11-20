// Prüft die Verdrahtung ohne echte KI: eine Attrappe liefert feste, gültige Antworten.
import { erzeugeFall, SZENEN } from "./pipeline.mjs";
import { baueHtml } from "./heft-html.mjs";

const N = 6;
const eingabe = { thema: "Herrenhaus", stimmung: "spannend", alter: "gemischt", schwierigkeit: "mittel", sprache: "Deutsch",
  gaeste: Array.from({ length: N }, (_, i) => ({ name: "Gast " + (i + 1) })) };
const ids = Array.from({ length: N }, (_, i) => "F" + (i + 1));
const kern = { titel: "T", schauplatz: "S", anlass: "A", einleitung: "E", opfer: { name: "Otto Opfer", wer: "Hausherr" },
  tat: { zeit: "22 Uhr", ort: "Keller", waffe: "Flasche", hergang: "h" }, taeter: "F2", motiv: "Geld",
  zeitleiste: Array.from({ length: 10 }, (_, i) => ({ zeit: `2${i % 4}:00`, was: "etwas" })),
  figuren: ids.map((id, i) => ({ id, name: ["Anna Albers", "Bernd Bauer", "Clara Conrad", "Dieter Dahl", "Eva Ernst", "Fritz Falk"][i], geschlecht: i % 2 ? "m" : "w",
    beruf: "x", bezug: "Nichte", auftreten: "x", kostuem: { einfach: "x", aufwendig: "y" }, motiv: "m", geheimnis: "s", alibi: "a", wahrheit: "w", wissen_start: "ws" })) };
// 12 Stücke: jede Figur bringt 2, jede wird von 4 belastet, der Täter nicht öfter als andere
const beweise = Array.from({ length: 12 }, (_, i) => {
  const runde = Math.floor(i / 3) + 1, von = ids[i % N];
  const ziel = [ids[(i + 1) % N], ids[(i + 2) % N]];
  return { id: "B" + (i + 1), runde, name: "Stück " + (i + 1), gebracht_von: von, fundort: "Kamin", text: "Wortlaut", zeigt_auf: ziel,
    entscheidend: i === 11, verbindet_mit: i === 11 ? "B2" : "" };
});
const szenenPlan = SZENEN.map((s) => ({ runde: s.runde, szene: s.szene, worum: "w",
  beweise: s.runde === 1 ? (s.szene === 2 ? ["B1", "B2", "B3"] : []) : beweise.filter((b) => b.runde === s.runde).filter((_, j) => (s.szene === 1 ? j === 0 : j > 0)).map((b) => b.id) }));
const enthuellungen = ids.flatMap((f) => [{ figur: f, runde: 3, szene: 2, wegen: "B4", was: "gibt etwas zu" }, { figur: f, runde: 4, szene: 2, wegen: "B5", was: "noch etwas" }]);
const plan = { beweise, enthuellungen, szenen: szenenPlan, aufloesung: "Auflösung. ".repeat(40) };

const szene = (prompt) => {
  const s = SZENEN.find((x) => prompt.includes(`Szene ${x.szene} von Runde ${x.runde}`));
  const p = szenenPlan.find((x) => x.runde === s.runde && x.szene === s.szene);
  const zeilen = Array.from({ length: 26 }, (_, i) => ({ figur: ids[i % N], text: `Zeile ${i + 1} in Szene ${s.key}, und dazu noch ein paar Wörter, damit die Zeile lang genug für die Prüfung ist.`, beweis: "" }));
  for (const b of p.beweise) { const z = zeilen.findIndex((z, i) => z.figur === beweise.find((x) => x.id === b).gebracht_von && !z.beweis && i > 2); zeilen[z].beweis = b; }
  return { auftakt: "Der Gang wird serviert.", zeilen, leitfragen: ["a?", "b?", "c?"] };
};
const heft = (taeter) => ({ innenseite: "i", runden: [1, 2, 3, 4].map((nr) => ({ nr, wissen: "w", verschweigen: "v",
  pflichtfragen: [1, 1, 2, 2].map((szene) => ({ szene, frage: "Frage?" })), nur_auf_nachfrage: [{ wenn: "fragt", dann: "sagst" }, { wenn: "fragt", dann: "sagst" }],
  ...(nr === 3 ? { du_bist_es: taeter ? "Du bist der Mörder. " + "So ist es passiert und niemand darf es merken. ".repeat(3) : "" } : {}) })),
  plaedoyer: { verteidigung: "Ich verteidige mich. ".repeat(10), anstoesse: ["a", "b", "c"] } });

const fall = await erzeugeFall(eingabe, async (p, was) => JSON.stringify(
  was === "kern" ? kern : was === "beweise" ? plan : was === "enthuellungen" ? { enthuellungen } : was.startsWith("szene") ? szene(p) : was.startsWith("lektorat") ? { aenderungen: [{ nr: 1, text: "Geändert." }] } : heft(was === "heft F2")), console.log);
console.assert(Object.keys(fall.szenen).length === 8, "Es fehlen Szenen");
console.assert(fall.szenen["1.1"].zeilen[0].text === "Geändert.", "Lektorat wurde nicht übernommen");
console.assert(fall.spoiler.length === 0, "Spoiler-Prüfung schlägt falsch an: " + fall.spoiler);
const html = baueHtml({ modell: "attrappe", verbrauch: { aufrufe: 0, sekunden: 0, neuronen: 0 }, ...fall });
console.assert(html.includes("Zeile 3 in Szene 4.2") && html.includes("Du bist der Mörder."), "HTML falsch");
console.log("Selbsttest in Ordnung");
