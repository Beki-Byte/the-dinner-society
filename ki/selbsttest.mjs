// Prüft die Verdrahtung ohne echte KI: eine Attrappe liefert feste Antworten.
import { erzeugeFall } from "./pipeline.mjs";
const eingabe = { thema: "Herrenhaus", stimmung: "spannend", alter: "gemischt", schwierigkeit: "mittel", sprache: "Deutsch",
  gaeste: [{ name: "A" }, { name: "B" }, { name: "C" }] };
const fig = (i) => ({ id: "F" + i, name: "Figur" + i, beruf: "x", bezug: "Nichte", auftreten: "x", kostuem: { einfach: "x", aufwendig: "y" },
  motiv: "m", gelegenheit: "g", geheimnis: "s", wissen: { r1: "a", r2: "b", r3: "c" } });
const gerippe = { titel: "T", schauplatz: "S", anlass: "A", einleitung: "E", opfer: { name: "O", wer: "w" },
  tat: { zeit: "z", ort: "o", waffe: "w", hergang: "h" }, taeter: "F2", motiv: "m", figuren: [fig(1), fig(2), fig(3)],
  beweise: [1, 2, 3].map((r) => ({ id: "B" + r, runde: r, name: "n", text: "t", gebracht_von: "F3", fundort: "f", zeigt_auf: ["F1", "F2"], entscheidend: r === 3 })), aufloesung: "x" };
const heft = (taeter) => ({ innenseite: "i", runden: [1, 2, 3].map((nr) => ({ nr, wissen: "w", saetze: ["s1 R" + nr, "s2 R" + nr], beweis_satz: "b", fragen: ["f"],
  zugeben: "z", verschweigen: "v", ...(nr === 3 ? { du_bist_es: taeter ? "Du warst es. " + "So ist es passiert und niemand darf es merken. ".repeat(2) : "" } : {}) })) });
const fall = await erzeugeFall(eingabe, async (p, was) => JSON.stringify(was === "gerippe" ? gerippe : heft(was === "heft F2")), console.log);
console.assert(fall.dialog.length === 3 && fall.dialog[0].zeilen.length === 6, "Dialog falsch");
console.assert(fall.spoiler.length === 0, "Spoiler-Prüfung schlägt falsch an");
console.log("Selbsttest in Ordnung:", fall.dialog[1].zeilen.map((z) => z.name).join(" > "));
