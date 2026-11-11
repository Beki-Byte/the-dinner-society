// Prüft die Verdrahtung ohne echte KI: eine Attrappe liefert feste Antworten.
import { erzeugeFall } from "./pipeline.mjs";
import { baueHtml } from "./heft-html.mjs";
const eingabe = { thema: "Herrenhaus", stimmung: "spannend", alter: "gemischt", schwierigkeit: "mittel", sprache: "Deutsch",
  gaeste: [{ name: "A" }, { name: "B" }, { name: "C" }] };
const fig = (i) => ({ id: "F" + i, name: "Figur" + i, beruf: "x", bezug: "Nichte", auftreten: "x", kostuem: { einfach: "x", aufwendig: "y" },
  motiv: "m", gelegenheit: "g", geheimnis: "s", wissen: { r1: "a", r2: "b", r3: "c" } });
const gerippe = { titel: "T", schauplatz: "S", anlass: "A", einleitung: "E", opfer: { name: "O", wer: "w" },
  tat: { zeit: "z", ort: "o", waffe: "w", hergang: "h" }, taeter: "F2", motiv: "m", figuren: [fig(1), fig(2), fig(3)],
  beweise: [1, 2, 3].map((r) => ({ id: "B" + r, runde: r, name: "n", text: "t", gebracht_von: "F3", fundort: "f", zeigt_auf: ["F1", "F2"], entscheidend: r === 3 })), aufloesung: "x" };
const drehbuch = { runden: [1, 2, 3].map((nr) => ({ nr, zeilen: Array.from({ length: 12 }, (_, i) => ({ figur: "F" + (i % 3 + 1), text: `Zeile ${i + 1} in Runde ${nr}`, beweis: i === 2 ? "B" + nr : "" })) })) };
const heft = (taeter) => ({ innenseite: "i", runden: [1, 2, 3].map((nr) => ({ nr, wissen: "w", fragen: ["f"],
  zugeben: "z", verschweigen: "v", ...(nr === 3 ? { du_bist_es: taeter ? "Du bist der Mörder. " + "So ist es passiert und niemand darf es merken. ".repeat(2) : "" } : {}) })) });
const fall = await erzeugeFall(eingabe, async (p, was) => JSON.stringify(was === "gerippe" ? gerippe : was === "drehbuch" || was === "lektorat" ? drehbuch : heft(was === "heft F2")), console.log);
console.assert(fall.dialog.length === 3 && fall.dialog[0].zeilen.length === 12, "Dialog falsch");
console.assert(fall.dialog[0].zeilen[2].beweis?.id === "B1", "Beweis hängt nicht an der Zeile");
console.assert(fall.spoiler.length === 0, "Spoiler-Prüfung schlägt falsch an");
console.assert(baueHtml({ modell: "attrappe", verbrauch: { aufrufe: 0, sekunden: 0 }, ...fall }).includes("Zeile 3 in Runde 1"), "HTML falsch");
console.log("Selbsttest in Ordnung");
