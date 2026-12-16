// The Dinner Society – das "Gehirn" (Fassung für einen ganzen Abend)
// Ablauf: Kern -> Beweise und Szenenplan -> pro Szene: Szene schreiben, Lektorat -> Rollenhefte -> Prüfen.
// Vier Runden zu den Gängen, je zwei Szenen, nach jeder Szene eine geführte Diskussion.
// Beim Kaffee: Schlussplädoyers, Abstimmung, Auflösung.
// Die KI wird über callModel(prompt, was) hereingereicht, damit derselbe Code im KI-Test
// und später in der Cloudflare Pages Function läuft.

export const RUNDEN = [
  { nr: 1, gang: "Aperitif" },
  { nr: 2, gang: "Vorspeise" },
  { nr: 3, gang: "Hauptgang" },
  { nr: 4, gang: "Dessert" },
];
export const FINALE = "Kaffee";
export const SZENEN_PRO_RUNDE = 2;
export const BEWEISE_PRO_RUNDE = 3;
// Der Täter erfährt es auf seiner Heftseite zu Beginn dieser Runde.
export const TAETER_RUNDE = 3;
const LETZTE = RUNDEN.length;
const SZENEN = RUNDEN.flatMap((r) => Array.from({ length: SZENEN_PRO_RUNDE }, (_, i) => ({ runde: r.nr, szene: i + 1, key: `${r.nr}.${i + 1}` })));

const REGELN = `Du schreibst ein Krimi-Dinner für einen privaten Abend unter Freunden.
Schreibe natürlich und konkret, wie ein guter Krimi-Autor. Keine Floskeln, keine Dreier-Aufzählungen als Slogan,
keine Emojis. Schreibe fehlerfreies Deutsch: richtige Grammatik und Artikel, keine Wortdoppelungen
(nicht "vertraute Vertraute"), keine wörtlich aus dem Englischen übersetzten Wendungen.
Antworte ausschließlich mit gültigem JSON, ohne Text davor oder danach.`;

const ABLAUF_TEXT = `Der Abend hat ${LETZTE} Runden, eine pro Gang: ${RUNDEN.map((r) => `Runde ${r.nr} ${r.gang}`).join(", ")}.
Beim ${FINALE} folgen Schlussplädoyers, Abstimmung und Auflösung. Jede Runde hat ${SZENEN_PRO_RUNDE} gespielte Szenen,
nach jeder Szene diskutiert der Tisch frei. Pro Runde kommen ${BEWEISE_PRO_RUNDE} Beweisstücke auf den Tisch.`;

/* ---------- Hilfen ---------- */
const nameVon = (g, id) => g.figuren.find((f) => f.id === id)?.name || id;
const beweisVon = (g, id) => g.beweise?.find((b) => b.id === id);

export function leseJson(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Keine JSON-Antwort");
  const roh = text.slice(a, b + 1);
  try { return JSON.parse(roh); } catch (e) {
    try { return JSON.parse(repariere(roh)); } catch { throw e; }
  }
}
// Häufigster Fehler der KI: Anführungszeichen mitten im deutschen Text ("Er sagte "nein"").
// Ein " innerhalb eines Textes, nach dem kein , : } ] folgt, wird maskiert. Zeilenumbrüche im Text auch.
function repariere(t) {
  let aus = "", inText = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inText && c === "\\") { aus += c + t[i + 1]; i++; continue; }
    if (c === '"') {
      if (!inText) { inText = true; aus += c; continue; }
      const rest = t.slice(i + 1).match(/^\s*(.)/);
      if (!rest || ",:}]".includes(rest[1])) { inText = false; aus += c; } else aus += '\\"';
      continue;
    }
    if (inText && c === "\n") { aus += "\\n"; continue; }
    aus += c;
  }
  return aus.replace(/,\s*([}\]])/g, "$1");
}

// Ein Geständnis in einer gesprochenen Zeile wäre ein Spoiler für den ganzen Tisch.
const GESTAENDNIS = /\bich\b[^.!?]*\b(get[öo]tet|ermordet|umgebracht|erschlagen|erstickt|erstochen|erw[üu]rgt|vergiftet)\b|\bich bin (der|die) (t[äa]ter|m[öo]rder)(in)?\b|\bmein(e|en|em)? (mord|tat)\b|\bich war es\b/i;
const KUERZEL = /\b[FB][1-9][0-9]?\b/;
const VERRAET_SICH = /unter welchem druck|ich musste (es|das)\b|ich hatte keine (andere )?wahl|ihr versteht (nichts|nicht)|vor dem ruin bewahren|es tut mir (so )?leid,? (dass|was) ich/i;
// Prüft Satz für Satz; "Ich habe ihn nicht getötet" ist kein Geständnis.
function gesteht(text) {
  return String(text || "").split(/(?<=[.!?])\s+/).some((satz) => GESTAENDNIS.test(satz) && !/\b(nicht|nie|niemals|kein|keine|keinen|weder)\b/i.test(satz) && !satz.trim().endsWith("?"));
}
// Ersetzt Kürzel, die der KI in den Text gerutscht sind, durch die richtigen Namen
function ohneKuerzel(g, text) {
  return String(text || "").replace(/\b([FB][1-9][0-9]?)\b/g, (k) => g.figuren.find((f) => f.id === k)?.name || g.beweise?.find((b) => b.id === k)?.name || k);
}
const vornameVon = (name) => String(name).replace(/^((Dr|Prof)\.|Frau|Herr|Baron|Baronin|Graf|Gräfin|Fürst|Fürstin|Freiherr|Freifrau|von)\s+/gi, "").split(/\s+/)[0];
const nachnameVon = (name) => String(name).trim().split(/\s+/).pop();

/* ---------- Schritt 1: der geheime Kern ---------- */
export function promptKern(eingabe) {
  const n = eingabe.gaeste.length;
  return `${REGELN}

AUFGABE: Entwirf den geheimen Kern eines Krimi-Dinners für einen ganzen Abend (2 bis 3 Stunden Spielzeit).
Thema: ${eingabe.thema}
Stimmung: ${eingabe.stimmung}
Altersgruppe: ${eingabe.alter}
Schwierigkeit: ${eingabe.schwierigkeit}
Sprache aller Texte: ${eingabe.sprache}
Besondere Wünsche: ${eingabe.wuensche || "keine"}
${ABLAUF_TEXT}
Es spielen ${n} Gäste mit. Jede Figur gehört einem Gast:
${eingabe.gaeste.map((g, i) => `- F${i + 1} für ${g.name} (Wunsch: ${g.rolle || "egal"})`).join("\n")}

REGELN:
- Das Opfer ist keine der ${n} Figuren. Genau eine Figur ist der Täter.
- Lege zuerst fest, wer das Opfer ist und warum es im Mittelpunkt steht. Jeder "bezug" beschreibt die Beziehung der
  Figur zu genau diesem Opfer. Verwandtschaft, Besitz und Testament müssen zusammenpassen: Nur wer etwas besitzt, kann es vererben.
  Verwandtschaft ist überall gleich (nicht einmal Mutter und einmal Tante). Nenne bei "opfer.wer" nur Personen, die am Tisch sitzen.
- Jede Figur hat einen vollen Namen, der zu Ort und Zeit passt, und ein eigenes Motiv. Keine zwei Motive gleichen sich.
- Jede Figur hat ein Geheimnis, das sie verdächtig macht. Bei den Unschuldigen hat es mit dem Mord nichts zu tun,
  sieht aber lange danach aus. Die Geheimnisse sind verschieden groß: Mindestens zwei Unschuldige haben etwas
  richtig Peinliches oder Strafbares zu verbergen, damit sie bis zum Schluss verdächtig bleiben.
- "alibi" ist, was die Figur zu Beginn über die Tatzeit erzählt. "wahrheit" ist, wo sie wirklich war und was sie tat.
  Bei mindestens vier Figuren weicht die Wahrheit vom Alibi ab (sie lügen aus Scham oder wegen ihres Geheimnisses).
  Höchstens drei Figuren waren in der Nähe des Tatorts, der Täter ist eine davon.
- "zeitleiste": 10 bis 14 Einträge mit genauer Uhrzeit, was an dem Abend wirklich geschah, wer wann wo war.
  Alles Spätere (Beweise, Szenen) muss dazu passen.
- "wissen_start": was die Figur zu Beginn offen erzählt (2 bis 3 Sätze).
- Titel und Einleitung verraten weder Täter noch Motiv. In keinem Text stehen Kürzel wie F1, immer die Namen.
- Kostüme: eine einfache Variante aus dem Kleiderschrank und eine aufwändigere.

FORMAT (JSON):
{"titel":"","schauplatz":"","anlass":"","einleitung":"8 bis 12 Sätze zum Vorlesen zu Beginn",
 "opfer":{"name":"","wer":""},
 "tat":{"zeit":"","ort":"","waffe":"","hergang":"nur für den Erzähler, 4 bis 6 Sätze"},
 "taeter":"F1","motiv":"",
 "zeitleiste":[{"zeit":"19:40","was":""}],
 "figuren":[{"id":"F1","name":"","geschlecht":"m oder w","beruf":"","bezug":"","auftreten":"",
   "kostuem":{"einfach":"","aufwendig":""},"motiv":"","geheimnis":"","alibi":"","wahrheit":"","wissen_start":""}]}`;
}

export function pruefeKern(k, eingabe) {
  const fehler = [];
  const ids = (k.figuren || []).map((f) => f.id);
  if (ids.length !== eingabe.gaeste.length) fehler.push("Anzahl der Figuren passt nicht zu den Gästen");
  if (!ids.includes(k.taeter)) fehler.push("Täter ist keine der Figuren");
  if (!k.opfer?.name || !k.tat?.hergang || !k.einleitung) fehler.push("Opfer, Tathergang oder Einleitung fehlt");
  if (!Array.isArray(k.zeitleiste) || k.zeitleiste.length < 8) fehler.push("Die Zeitleiste braucht mindestens 8 Einträge");
  for (const f of k.figuren || []) {
    for (const feld of ["name", "bezug", "motiv", "geheimnis", "alibi", "wahrheit", "wissen_start"]) if (!f[feld]) fehler.push(`${f.id}: ${feld} fehlt`);
  }
  if ([k.titel, k.einleitung].some((t) => KUERZEL.test(t || ""))) fehler.push("In Titel oder Einleitung steht ein Kürzel statt eines Namens");
  return fehler;
}

/* ---------- Schritt 2: Beweise, Enthüllungen und Szenenplan ---------- */
export function promptBeweise(k, eingabe) {
  const n = k.figuren.length;
  const anzahl = LETZTE * BEWEISE_PRO_RUNDE;
  return `${REGELN}

AUFGABE: Zu diesem Krimi-Dinner-Fall planst du die Beweisstücke und die Szenen.
Sprache: ${eingabe.sprache}. ${ABLAUF_TEXT}

DER FALL (geheim):
Titel: ${k.titel}. Schauplatz: ${k.schauplatz}. Anlass: ${k.anlass}.
Opfer: ${k.opfer.name}, ${k.opfer.wer}.
Tat: ${k.tat.zeit}, ${k.tat.ort}, ${k.tat.waffe}. ${k.tat.hergang}
Täter: ${k.taeter} (${nameVon(k, k.taeter)}). Motiv: ${k.motiv}
Zeitleiste: ${k.zeitleiste.map((z) => `${z.zeit} ${z.was}`).join(" | ")}
Figuren:
${k.figuren.map((f) => `${f.id} ${f.name}, ${f.beruf}. Bezug: ${f.bezug}. Motiv: ${f.motiv}. Geheimnis: ${f.geheimnis}. Erzählt als Alibi: ${f.alibi}. Wahrheit: ${f.wahrheit}`).join("\n")}

BEWEISSTÜCKE, genau ${anzahl} (B1 bis B${anzahl}), ${BEWEISE_PRO_RUNDE} pro Runde:
- Ein Beweisstück ist ein Gegenstand oder Schriftstück mit ausformuliertem Wortlaut oder genauer Beschreibung
  (Brief, Quittung, Telegramm, Foto mit Beschriftung, Fahrkarte, Fleck auf einem Ärmel). Nichts, was zur Zeit des Falls
  nicht möglich war. Niemals ein Geständnis, niemals eine Aussage, die den Täter nennt.
- Jedes Stück bringt eine Figur selbst auf den Tisch ("gebracht_von") und sagt, wo sie es fand ("fundort").
  Jede der ${n} Figuren bringt genau ${anzahl / n} Stücke. Niemand bringt ein Stück, das ihn selbst belastet.
- "zeigt_auf": wen das Stück belastet. Die Stücke der Runden 1 bis ${LETZTE - 1} belasten jeweils mindestens 2 Figuren.
  Über den Abend wird jede Figur von mindestens 3 Stücken belastet. Der Täter wird NICHT öfter belastet als der am
  stärksten belastete Unschuldige.
- In Runde ${LETZTE} liegt genau ein entscheidendes Stück ("entscheidend": true). Es nennt den Täter nicht beim Namen und
  belastet für sich allein mindestens 2 Figuren. Erst zusammen mit einem früheren Stück ("verbindet_mit": dessen Nummer)
  zeigt es auf den Täter. Die anderen Stücke in Runde ${LETZTE} belasten vor allem Unschuldige (eine falsche Fährte),
  damit die letzte Runde nicht zu leicht wird.
- Alles passt zur Zeitleiste und zur Wahrheit der Figuren.

SZENENPLAN: ${SZENEN.length} Szenen (je Runde Szene 1 und 2). Für jede Szene: worum es geht (3 bis 4 Sätze),
welche Beweisstücke darin auf den Tisch kommen.
- Runde 1, Szene 1: Kennenlernen. Jede Figur stellt sich vor, erzählt ihre Verbindung zum Opfer und ihr Alibi. Noch keine Beweise.
- Runde 1, Szene 2: die ersten Unstimmigkeiten, die Stücke der Runde 1 kommen.
- Runde 2: erste Vorwürfe. Runde 3: Geheimnisse fliegen auf, Bündnisse zerbrechen.
- Runde ${LETZTE}: Zuspitzung, endet offen vor der Abstimmung, mindestens drei Figuren sind verdächtig.
- Die ${BEWEISE_PRO_RUNDE} Stücke einer Runde verteilen sich auf ihre beiden Szenen (außer Runde 1: alle in Szene 2).

AUFLÖSUNG: 10 bis 14 Sätze für den Erzähler: wer, wie, warum, welche Kette von Beweisen den Täter überführt,
und welche falschen Fährten es gab und warum sie falsch waren.

FORMAT (JSON):
{"beweise":[{"id":"B1","runde":1,"name":"","gebracht_von":"F3","fundort":"","text":"Wortlaut oder Beschreibung zum Ausdrucken","zeigt_auf":["F1","F2"],"entscheidend":false,"verbindet_mit":""}],
 "szenen":[{"runde":1,"szene":1,"worum":"","beweise":[]}],
 "aufloesung":""}`;
}

export function pruefeBeweise(k, p) {
  const fehler = [];
  const ids = k.figuren.map((f) => f.id);
  const bw = Array.isArray(p.beweise) ? p.beweise : [];
  const anzahl = LETZTE * BEWEISE_PRO_RUNDE;
  if (bw.length !== anzahl) fehler.push(`Es müssen genau ${anzahl} Beweisstücke sein (sind ${bw.length})`);
  for (const r of RUNDEN) if (bw.filter((b) => b.runde === r.nr).length !== BEWEISE_PRO_RUNDE) fehler.push(`Runde ${r.nr} braucht genau ${BEWEISE_PRO_RUNDE} Beweisstücke`);
  for (const f of ids) {
    const gebracht = bw.filter((b) => b.gebracht_von === f).length;
    if (gebracht !== anzahl / ids.length) fehler.push(`${f} bringt ${gebracht} statt ${anzahl / ids.length} Beweisstücke`);
  }
  const belastet = Object.fromEntries(ids.map((i) => [i, 0]));
  for (const b of bw) {
    if (!ids.includes(b.gebracht_von)) fehler.push(`${b.id}: gebracht_von muss eine Figur sein`);
    if ((b.zeigt_auf || []).includes(b.gebracht_von)) fehler.push(`${b.id}: niemand bringt ein Beweisstück gegen sich selbst`);
    if (!b.fundort || !b.text || !b.name) fehler.push(`${b.id}: Name, Fundort oder Text fehlt`);
    if (b.runde < LETZTE && (b.zeigt_auf || []).length < 2) fehler.push(`${b.id}: ein Beweis aus Runde 1 bis ${LETZTE - 1} muss mindestens 2 Figuren belasten`);
    if (KUERZEL.test(`${b.name} ${b.text} ${b.fundort}`)) b.text = ohneKuerzel({ ...k, beweise: bw }, b.text), b.fundort = ohneKuerzel({ ...k, beweise: bw }, b.fundort);
    for (const z of b.zeigt_auf || []) if (z in belastet) belastet[z]++;
  }
  for (const [f, n] of Object.entries(belastet)) if (n < 3) fehler.push(`${f} wird nur von ${n} Beweisstücken belastet, mindestens 3`);
  const maxUnschuldig = Math.max(...ids.filter((i) => i !== k.taeter).map((i) => belastet[i]));
  if (belastet[k.taeter] > maxUnschuldig) fehler.push(`Der Täter wird von ${belastet[k.taeter]} Stücken belastet, mehr als jeder Unschuldige (${maxUnschuldig}); das macht es zu leicht`);
  const ent = bw.filter((b) => b.entscheidend);
  if (ent.length !== 1 || ent[0].runde !== LETZTE) fehler.push(`Es muss genau ein entscheidendes Stück geben, in Runde ${LETZTE}`);
  else {
    const e = ent[0];
    if ((e.zeigt_auf || []).length < 2) fehler.push("Das entscheidende Stück muss für sich allein mindestens 2 Figuren belasten");
    const frueher = bw.find((b) => b.id === e.verbindet_mit);
    if (!frueher || frueher.runde >= LETZTE) fehler.push("verbindet_mit des entscheidenden Stücks muss ein Stück aus einer früheren Runde sein");
    const t = nameVon(k, k.taeter);
    if (e.text.includes(t) || (e.text.includes(vornameVon(t)) && e.text.includes(nachnameVon(t)))) fehler.push("Das entscheidende Stück nennt den Täter beim Namen");
  }
  const letzte = bw.filter((b) => b.runde === LETZTE && (b.zeigt_auf || []).includes(k.taeter)).length;
  if (letzte > 2) fehler.push(`In Runde ${LETZTE} belasten ${letzte} Stücke den Täter, höchstens 2`);
  // Szenenplan
  const sz = Array.isArray(p.szenen) ? p.szenen : [];
  for (const s of SZENEN) if (!sz.find((x) => x.runde === s.runde && x.szene === s.szene && x.worum)) fehler.push(`Szene ${s.key} fehlt im Plan`);
  for (const b of bw) {
    const in_ = sz.filter((s) => (s.beweise || []).includes(b.id));
    if (in_.length !== 1 || in_[0].runde !== b.runde) fehler.push(`${b.id} muss in genau einer Szene seiner Runde ${b.runde} vorkommen`);
  }
  if ((sz.find((s) => s.runde === 1 && s.szene === 1)?.beweise || []).length) fehler.push("Runde 1, Szene 1 ist das Kennenlernen, ohne Beweisstücke");
  if (!p.aufloesung || p.aufloesung.length < 300) fehler.push("Die Auflösung fehlt oder ist zu kurz");
  return [...new Set(fehler)];
}


/* ---------- Schritt 2b: Enthüllungen ---------- */
export function promptEnthuellungen(g, eingabe) {
  const name = (id) => nameVon(g, id);
  return `${REGELN}

AUFGABE: Lege fest, was jede Figur im Lauf des Abends zugeben muss. Sprache: ${eingabe.sprache}. ${ABLAUF_TEXT}

DER FALL (geheim): Opfer: ${g.opfer.name}, ${g.opfer.wer}. Tat: ${g.tat.zeit}, ${g.tat.ort}. ${g.tat.hergang}
Täter: ${g.taeter} (${name(g.taeter)}).
Figuren:
${g.figuren.map((f) => `${f.id} ${f.name}. Geheimnis: ${f.geheimnis}. Erzählt als Alibi: ${f.alibi}. Wahrheit: ${f.wahrheit}`).join("\n")}
Beweisstücke und in welcher Szene sie auf den Tisch kommen:
${g.beweise.map((b) => { const s = g.szenen.find((x) => (x.beweise || []).includes(b.id)); return `${b.id} Runde ${s?.runde}, Szene ${s?.szene}: "${b.name}", belastet ${(b.zeigt_auf || []).join(", ")}. ${b.text}`; }).join("\n")}

REGELN:
- Jede der ${g.figuren.length} Figuren (${g.figuren.map((f) => f.id).join(", ")}) hat GENAU 2 Enthüllungen, also ${g.figuren.length * 2} Einträge.
- "runde" ist 2, 3 oder ${LETZTE} (nie 1), "szene" ist 1 oder 2.
- "wegen" nennt das Beweisstück, das die Figur zum Reden zwingt. Es kommt in einer früheren Szene oder in derselben Szene auf den Tisch.
  Am besten ein Stück, das diese Figur belastet.
- Unschuldige geben nach und nach ihr Geheimnis und ihre wahre Geschichte zur Tatzeit zu. Der Täter gibt nur Harmloses
  oder eine neue Lüge zu, nie die Tat.
- "was": 1 bis 2 Sätze, was die Figur zugibt. Namen statt Kürzel.

FORMAT (JSON):
{"enthuellungen":[{"figur":"F1","runde":2,"szene":1,"wegen":"B1","was":""}]}`;
}

export function pruefeEnthuellungen(k, p) {
  const fehler = [];
  const ids = k.figuren.map((f) => f.id);
  const bw = k.beweise;
  const pos = (runde, szene) => runde * 10 + szene;
  const bSzene = (id) => (k.szenen || []).find((s) => (s.beweise || []).includes(id));
  // Ungültige Einträge werfen wir still weg, solange jede Figur danach noch genug hat.
  const gueltig = (e) => ids.includes(e.figur) && e.was && bw.some((x) => x.id === e.wegen) && e.runde >= 2 && e.runde <= LETZTE &&
    e.szene >= 1 && e.szene <= SZENEN_PRO_RUNDE && pos(bSzene(e.wegen)?.runde, bSzene(e.wegen)?.szene) <= pos(e.runde, e.szene);
  if (Array.isArray(p.enthuellungen) && ids.every((f) => p.enthuellungen.filter((e) => e.figur === f && gueltig(e)).length >= 2)) p.enthuellungen = p.enthuellungen.filter(gueltig);
  const en = Array.isArray(p.enthuellungen) ? p.enthuellungen : [];
  for (const f of ids) if (en.filter((e) => e.figur === f).length < 2) fehler.push(`${f} braucht mindestens 2 Enthüllungen`);
  for (const e of en) {
    const b = bw.find((x) => x.id === e.wegen);
    if (!ids.includes(e.figur) || !e.was) fehler.push("Eine Enthüllung hat keine Figur oder keinen Text");
    if (!b) fehler.push(`Enthüllung von ${e.figur}: "wegen" muss ein Beweisstück sein`);
    if (!(e.runde >= 2 && e.runde <= LETZTE)) fehler.push(`Enthüllung von ${e.figur}: Runde 2 bis ${LETZTE}`);
    if (!(e.szene >= 1 && e.szene <= SZENEN_PRO_RUNDE)) fehler.push(`Enthüllung von ${e.figur}: szene muss 1 oder 2 sein`);
    const bSzene = (k.szenen || []).find((s) => (s.beweise || []).includes(e.wegen));
    if (b && bSzene && pos(bSzene.runde, bSzene.szene) > pos(e.runde, e.szene)) fehler.push(`Enthüllung von ${e.figur} kommt vor dem Beweisstück ${e.wegen}`);
    if (e.figur === k.taeter && gesteht(e.was)) fehler.push("Der Täter gesteht in einer Enthüllung");
  }
  return [...new Set(fehler)];
}

/* ---------- Schritt 3: eine Szene ---------- */
const faktenblatt = (g) => `Opfer: ${g.opfer.name}, ${g.opfer.wer}. Gefunden: ${g.tat.ort}, ${g.tat.zeit}.
${g.figuren.map((f) => `${f.id} ${f.name} (${f.geschlecht === "w" ? "Frau" : "Mann"}), ${f.beruf}. Bezug zum Opfer: ${f.bezug}. Auftreten: ${f.auftreten}. Erzählt als Alibi: ${f.alibi}`).join("\n")}`;

function bisherigeSzenen(g, szenen, bis) {
  return SZENEN.filter((s) => s.key in szenen && (s.runde * 10 + s.szene) < bis).map((s) => {
    const sc = szenen[s.key];
    return `[Runde ${s.runde}, Szene ${s.szene}]\n${sc.zeilen.map((z) => `${nameVon(g, z.figur)}: ${z.text}${z.beweis ? ` [legt ${beweisVon(g, z.beweis)?.name} hin]` : ""}`).join("\n")}`;
  }).join("\n\n");
}

export function promptSzene(g, eingabe, szenen, s, hinweis = "") {
  const plan = g.szenen.find((x) => x.runde === s.runde && x.szene === s.szene);
  const pos = s.runde * 10 + s.szene;
  const hier = (plan.beweise || []).map((id) => beweisVon(g, id));
  const liegen = g.beweise.filter((b) => { const ps = g.szenen.find((x) => (x.beweise || []).includes(b.id)); return ps && ps.runde * 10 + ps.szene < pos; });
  const enthuelltSchon = g.enthuellungen.filter((e) => e.runde * 10 + e.szene < pos);
  const enthuelltHier = g.enthuellungen.filter((e) => e.runde === s.runde && e.szene === s.szene);
  const gang = RUNDEN[s.runde - 1].gang;
  const vorher = bisherigeSzenen(g, szenen, pos);
  const rolle = s.runde === 1 && s.szene === 1
    ? `Das ist der Anfang des Abends beim ${gang}. Die Gastgeberfigur oder die älteste Figur eröffnet. Jede Figur stellt sich in ihrer
ersten Zeile mit Namen vor, sagt, was sie mit dem Opfer verband, und später, wo sie am Abend war (ihr Alibi). Bestürzung,
Erinnerungen an das Opfer, kleine Spitzen und erste Unstimmigkeiten. Noch beschuldigt niemand jemanden direkt.`
    : s.runde === LETZTE && s.szene === SZENEN_PRO_RUNDE
      ? `Das ist die letzte Szene vor Schlussplädoyers und Abstimmung. Jede Figur sagt, wen sie verdächtigt und warum.
Die Meinungen gehen auseinander: Mindestens drei verschiedene Figuren werden verdächtigt, keine Figur wird von der Mehrheit
beschuldigt, und niemand sagt, die Sache sei eindeutig. Die Szene endet offen.`
      : `Runde ${s.runde} beim ${gang}. ${s.runde === 2 ? "Erste Vorwürfe, wer belastet ist, muss sich erklären." : s.runde === 3 ? "Geheimnisse fliegen auf, Bündnisse zerbrechen." : "Zuspitzung, der Ton wird schärfer, aber alles bleibt offen."}`;
  return `${REGELN}

AUFGABE: Schreibe Szene ${s.szene} von Runde ${s.runde} (${gang}) eines Krimi-Dinners als Tischgespräch zum Vorlesen.
Sprache: ${eingabe.sprache}. Stimmung: ${eingabe.stimmung}. ${ABLAUF_TEXT}
Fall: ${g.titel}. Schauplatz: ${g.schauplatz}. Anlass: ${g.anlass}.

TATSACHEN, an die sich jede Zeile hält:
${faktenblatt(g)}

WORUM ES IN DIESER SZENE GEHT: ${plan.worum}
${rolle}

${liegen.length ? `SCHON AUF DEM TISCH (alle kennen sie):\n${liegen.map((b) => `- "${b.name}", gebracht von ${nameVon(g, b.gebracht_von)}: ${b.text}`).join("\n")}` : "Noch liegt kein Beweisstück auf dem Tisch."}
${enthuelltSchon.length ? `SCHON ZUGEGEBEN:\n${enthuelltSchon.map((e) => `- ${nameVon(g, e.figur)}: ${e.was}`).join("\n")}` : ""}

${hier.length ? `NEU IN DIESER SZENE (jedes Stück legt genau die genannte Figur hin, sie sagt dabei, wo sie es fand):\n${hier.map((b) => `- ${b.id} "${b.name}", gebracht von ${nameVon(g, b.gebracht_von)} (${b.gebracht_von}), gefunden: ${b.fundort}. Belastet: ${(b.zeigt_auf || []).map((i) => nameVon(g, i)).join(", ")}. Inhalt: ${b.text}`).join("\n")}` : "In dieser Szene kommt kein Beweisstück auf den Tisch."}
${enthuelltHier.length ? `DAS MÜSSEN FIGUREN IN DIESER SZENE ZUGEBEN (erst nachdem das Stück auf dem Tisch liegt, und erst auf Druck):\n${enthuelltHier.map((e) => `- ${nameVon(g, e.figur)}: ${e.was}`).join("\n")}` : ""}

NUR FÜR DICH, darf in keiner Zeile stehen: Täter ist ${nameVon(g, g.taeter)}. Diese Figur verhält sich wie alle anderen,
gesteht nie, verteidigt sich und lenkt ab. Niemand weiß etwas, das in dieser Szene noch nicht herausgekommen ist.
Andere Geheimnisse, die oben nicht als zugegeben stehen, bleiben geheim.

${vorher ? `DAS WURDE BISHER GESPROCHEN (knüpfe daran an, widersprich dem nicht, wiederhole es nicht):\n${vorher}\n` : ""}
${hinweis ? `Dein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
SO SOLL DIE SZENE KLINGEN:
- 25 bis 30 Zeilen. Jede der ${g.figuren.length} Figuren spricht mindestens 3 Mal.
- Ein echtes Gespräch, kein Reihum-Aufsagen. Fast jede Zeile knüpft an die davor an: antwortet, widerspricht, hakt nach,
  spricht jemanden mit Namen an. Wer gefragt wird, antwortet als Nächstes. Auch kleine Momente: jemand schenkt nach, lacht nervös, wird unterbrochen.
- Jede Zeile 2 bis 4 Sätze (im Schnitt etwa 25 Wörter), so wie Menschen am Tisch reden: mit Einzelheiten, Erinnerungen,
  Gefühlen, kleinen Seitenhieben. Keine Telegramm-Sätze wie "Ich war im Garten." Niemand spricht sich selbst mit Namen an.
- Kein Reihum: Nie sagen mehrere Figuren nacheinander dasselbe Muster auf (z. B. jeder nur "Ich bin X" oder jeder nur sein Alibi).
  Nach jeder Vorstellung oder Aussage reagiert jemand darauf, fragt nach, erinnert sich an etwas oder zweifelt.

SO KLINGT ES GUT (nur Stilbeispiel, andere Personen):
Greta: Du warst um neun noch im Weinkeller, Paul? Ich dachte, du hasst den Geruch von altem Fass.
Paul: Ich hasse ihn immer noch. Aber Onkel Ernst wollte mir unbedingt den Jahrgang zeigen, den er für die Hochzeit aufhebt, und man sagt Onkel Ernst nicht nein.
Greta: Komisch. Mir hat er erzählt, die Hochzeit findet gar nicht statt.
- Bringt eine Figur ein Beweisstück, steht in genau dieser Zeile bei "beweis" seine Nummer (z. B. "B4"), sonst "".
  Die Belasteten reagieren direkt danach.
- In den Zeilen stehen Namen, nie Kürzel wie F1 oder B4.
- "auftakt": 2 bis 3 Sätze, die der Erzähler vor der Szene vorliest (Stimmung, der Gang wird serviert). Verrät nichts Geheimes.
- "leitfragen": 3 Fragen, die der Erzähler danach in die freie Diskussion wirft. Sie richten sich an verschiedene Figuren,
  nicht nur an eine, und verraten nichts, was noch nicht herausgekommen ist.

FORMAT (JSON):
{"auftakt":"","zeilen":[{"figur":"F1","text":"","beweis":""}],"leitfragen":["","",""]}`;
}

export function pruefeSzene(g, s, sc) {
  const fehler = [];
  const plan = g.szenen.find((x) => x.runde === s.runde && x.szene === s.szene);
  const zeilen = Array.isArray(sc.zeilen) ? sc.zeilen : [];
  const ids = g.figuren.map((f) => f.id);
  // Manchmal schreibt die KI den Namen statt des Kürzels in "figur"; das bessern wir selbst aus.
  for (const z of zeilen) {
    if (!ids.includes(z.figur)) {
      const f = g.figuren.find((f) => f.name === z.figur) || g.figuren.find((f) => String(z.figur || "").includes(vornameVon(f.name)));
      if (f) z.figur = f.id;
    }
    z.text = ohneKuerzel(g, z.text);
  }
  sc.leitfragen = (sc.leitfragen || []).map((x) => ohneKuerzel(g, x));
  sc.auftakt = ohneKuerzel(g, sc.auftakt);
  if (zeilen.length < 23) fehler.push(`zu wenige Zeilen (${zeilen.length}), es müssen 25 bis 30 sein`);
  const schnitt = zeilen.reduce((a, z) => a + String(z.text || "").split(/\s+/).length, 0) / Math.max(1, zeilen.length);
  if (schnitt < 15) fehler.push(`die Zeilen sind zu knapp (im Schnitt ${Math.round(schnitt)} Wörter), schreibe 2 bis 4 Sätze pro Zeile, etwa 25 Wörter`);
  if (zeilen.length > 34) fehler.push(`zu viele Zeilen (${zeilen.length}), es müssen 25 bis 30 sein`);
  for (const id of ids) {
    const n = zeilen.filter((z) => z.figur === id).length;
    if (n < 2) fehler.push(`${nameVon(g, id)} spricht nur ${n} Mal, mindestens 3`);
  }
  if (!sc.auftakt) fehler.push("auftakt fehlt");
  if ((sc.leitfragen || []).length < 2) fehler.push("leitfragen fehlen");
  for (const z of zeilen) {
    if (!ids.includes(z.figur) || !z.text) fehler.push("Zeile ohne Figur oder Text");
    if (gesteht(z.text)) fehler.push(`eine Zeile klingt wie ein Geständnis ("${String(z.text).slice(0, 50)}")`);
    if (KUERZEL.test(z.text || "")) fehler.push("Kürzel statt Name im Text");
    const sprecher = g.figuren.find((f) => f.id === z.figur);
    const vn = sprecher && vornameVon(sprecher.name);
    if (vn && new RegExp(`(^|[,;] )${vn}[,!?]`).test(z.text || "")) fehler.push(`${sprecher.name} spricht sich selbst an ("${String(z.text).slice(0, 50)}")`);
    if (z.figur === g.taeter && VERRAET_SICH.test(z.text || "")) fehler.push(`der Täter verrät sich fast ("${String(z.text).slice(0, 50)}"), er soll sich verteidigen`);
  }
  for (const id of plan.beweise || []) {
    const b = beweisVon(g, id);
    const treffer = zeilen.filter((z) => z.beweis === id);
    if (treffer.length !== 1 || treffer[0].figur !== b.gebracht_von) fehler.push(`${id} muss genau einmal von ${b.gebracht_von} gebracht werden (Feld "beweis")`);
  }
  if (zeilen.some((z) => z.beweis && !(plan.beweise || []).includes(z.beweis))) fehler.push("Beweisstück, das nicht in diese Szene gehört");
  for (const x of sc.leitfragen || []) if (gesteht(x)) fehler.push("Leitfrage verrät zu viel");
  return [...new Set(fehler)];
}

/* ---------- Schritt 3b: Lektorat einer Szene ---------- */
// Die KI liest die Szene gegen alles bisher Gesagte und gegen die Tatsachen und meldet nur geänderte Zeilen.
export function promptLektorat(g, eingabe, szenen, s, sc, hinweis = "") {
  const pos = s.runde * 10 + s.szene;
  const vorher = bisherigeSzenen(g, szenen, pos);
  const plan = g.szenen.find((x) => x.runde === s.runde && x.szene === s.szene);
  const bekannt = g.beweise.filter((b) => { const ps = g.szenen.find((x) => (x.beweise || []).includes(b.id)); return ps && ps.runde * 10 + ps.szene <= pos; });
  return `${REGELN}

AUFGABE: Du bist Lektor eines Krimi-Dinners. Unten steht Szene ${s.szene} von Runde ${s.runde}, Zeile für Zeile nummeriert.
Lies sie gegen die Tatsachen und gegen alles, was vorher gesprochen wurde. Gib nur die Zeilen zurück, die du ändern musst,
mit ihrer Nummer und dem neuen Text. Sprecher und Reihenfolge bleiben gleich. Sprache: ${eingabe.sprache}.

TATSACHEN:
${faktenblatt(g)}
Beweisstücke, die bis zum Ende dieser Szene auf dem Tisch liegen: ${bekannt.map((b) => `"${b.name}" (gebracht von ${nameVon(g, b.gebracht_von)}, gefunden: ${b.fundort})`).join("; ") || "keine"}
In dieser Szene neu: ${(plan.beweise || []).map((id) => `"${beweisVon(g, id).name}"`).join(", ") || "keins"}.
Nur für dich: Täter ist ${nameVon(g, g.taeter)}.

${vorher ? `VORHER GESPROCHEN:\n${vorher}\n` : ""}
DIE SZENE:
${sc.zeilen.map((z, i) => `${i + 1}. ${nameVon(g, z.figur)}: ${z.text}`).join("\n")}
${hinweis ? `\nDein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
PRÜFE UND BESSERE AUS:
1. Widersprüche zu früheren Szenen: Uhrzeiten, Orte, wer was gesagt hat, wer was schon zugegeben hat. Eine Figur, die vorher
   etwas abgestritten hat, gibt es nur zu, wenn diese Szene es verlangt, und dann mit Bezug auf ihr früheres Leugnen.
2. Verwandtschaft und Anrede stimmen mit den Tatsachen überein. Männer und Frauen werden richtig angesprochen.
3. Niemand erwähnt ein Beweisstück, das noch nicht auf dem Tisch liegt, und niemand weiß etwas, das erst später herauskommt.
4. Der Täter verrät sich nicht. Sätze wie "Ich musste es tun" werden zu einer Verteidigung oder einem Gegenvorwurf.
5. Niemand spricht sich selbst mit Namen an. Keine Wiederholungen von früher schon Gesagtem.
6. Leerlauf wie "Die Stimmung wird immer schwerer" wird zu einer echten Reaktion auf die Zeile davor.
7. Fehlerfreies, natürliches Deutsch.
Wenn nichts zu ändern ist, gib eine leere Liste zurück.

FORMAT (JSON):
{"aenderungen":[{"nr":3,"text":"neuer Text der Zeile","grund":"kurz"}]}`;
}

/* ---------- Schritt 4: ein Rollenheft pro Figur ---------- */
// Die KI bekommt nur, was diese Figur wissen darf. Nur das Heft des Täters kennt die Tat.
export function promptHeft(g, figur, eingabe, szenen, hinweis = "") {
  const istTaeter = g.taeter === figur.id;
  const weiblich = figur.geschlecht === "w";
  const andere = g.figuren.filter((f) => f.id !== figur.id).map((f) => `${f.name} (${f.beruf}, ${f.bezug})`).join("; ");
  const meine = (r) => SZENEN.filter((s) => s.runde === r).map((s) => `Szene ${s.szene}: ${(szenen[s.key]?.zeilen || []).filter((z) => z.figur === figur.id).map((z) => `"${z.text}"`).join(" / ")}`).join("\n  ");
  const gegenMich = (r) => g.beweise.filter((b) => b.runde === r && (b.zeigt_auf || []).includes(figur.id)).map((b) => `"${b.name}"`).join(", ") || "keins";
  const meineEnth = g.enthuellungen.filter((e) => e.figur === figur.id).map((e) => `Runde ${e.runde}, Szene ${e.szene}: ${e.was}`).join(" | ");
  return `${REGELN}

AUFGABE: Schreibe die privaten Seiten im Rollenheft einer Figur. Sprache: ${eingabe.sprache}. Stimmung: ${eingabe.stimmung}.
${ABLAUF_TEXT}
Das Heft hat eine Innenseite und pro Runde eine Seite, die erst zu Beginn dieser Runde aufgeschlagen wird, dazu eine letzte Seite
für das Schlussplädoyer beim ${FINALE}. Das gesprochene Skript steht schon fest; das Heft liefert das Private dazu.
Fall: ${g.titel}. Schauplatz: ${g.schauplatz}. Opfer: ${g.opfer.name}, ${g.opfer.wer}.
Figur: ${figur.name} (${weiblich ? "Frau" : "Mann"}), ${figur.beruf}. Bezug zum Opfer: ${figur.bezug}. Auftreten: ${figur.auftreten}.
Motiv: ${figur.motiv}. Geheimnis: ${figur.geheimnis}. Erzählt als Alibi: ${figur.alibi}. Wahrheit: ${figur.wahrheit}.
Was im Lauf des Abends über sie herauskommt: ${meineEnth || "nichts Besonderes"}.
Die anderen am Tisch: ${andere}.
Ihre Zeilen im Skript:
${RUNDEN.map((r) => `Runde ${r.nr} (${r.gang}):\n  ${meine(r.nr)}\n  Beweisstücke dieser Runde gegen sie: ${gegenMich(r.nr)}`).join("\n")}
${istTaeter
    ? `DIESE FIGUR IST ${weiblich ? "DIE TÄTERIN" : "DER TÄTER"}. Tat: ${g.tat.hergang} Motiv: ${g.motiv}
Auf den Seiten von Runde 1 bis ${TAETER_RUNDE - 1} erfährt die Person das noch nicht: Schreibe sie so, dass sie ehrlich klingen,
aber im Rückblick zur Tat passen. Auf der Seite von Runde ${TAETER_RUNDE} steht in "du_bist_es" ein Text in Du-Form (5 bis 7 Sätze).
Er beginnt wörtlich mit "${weiblich ? "Du bist die Mörderin." : "Du bist der Mörder."}" Danach: so ist es passiert, Schritt für Schritt wie im
Tathergang, welche Spuren gefährlich werden können, und dass dein Ziel ist, nicht entdeckt zu werden und den Verdacht auf andere zu lenken.
Ab Runde ${TAETER_RUNDE} steht in "verschweigen", was du auf keinen Fall sagen darfst. Die Pflichtfragen stellt die Figur laut:
Sie gesteht darin nichts und lenkt den Verdacht auf andere. Das Plädoyer ist eine geschickte Verteidigung, kein Geständnis.`
    : `Diese Figur ist unschuldig, weiß aber nicht, wer es war. Setze "du_bist_es" überall auf "".`}
${hinweis ? `\nDein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
REGELN FÜR DIE SEITEN:
- "wissen": in Du-Form, privat, 3 bis 5 Sätze: was du jetzt weißt, denkst und fürchtest. Nichts aus späteren Runden.
- "pflichtfragen": genau 4 Fragen, die du in der Diskussion stellen MUSST, je 2 nach Szene 1 und nach Szene 2
  ("szene": 1 oder 2). Jede an eine bestimmte andere Figur, mit Namen, passend zu dem, was in dieser Szene gesagt wurde
  und welche Stücke auf dem Tisch liegen. In Runde 1 neugierig, danach bohrend. Nicht immer dieselbe Person.
- "nur_auf_nachfrage": genau 2 Dinge, die du nur zugibst, wenn jemand dich gezielt danach fragt. "wenn" = worauf jemand
  dich ansprechen muss, "dann" = was du dann zugibst (Du-Form, ein konkreter Satz). Passend zu deinen Enthüllungen,
  aber nichts, was erst in einer späteren Runde herauskommen soll.
- "verschweigen": ein konkreter Satz, was du in dieser Runde auf keinen Fall sagst.
- "plaedoyer": für das Schlussplädoyer beim ${FINALE}. "verteidigung": 5 bis 7 Sätze in Ich-Form zum Vortragen,
  du erklärst die Beweise gegen dich. "anstoesse": 3 Punkte, die gegen andere Figuren sprechen (verschiedene Figuren),
  aus denen der Spieler selbst seinen Verdacht formen kann. Keine Gewissheit, nichts, was nicht am Tisch herauskam.
- Nichts, was wie ein Platzhalter aussieht. Keine Kürzel wie F1, immer Namen.

FORMAT (JSON):
{"innenseite":"4 bis 6 Sätze: wer du bist, in Du-Form, mit deinem Alibi, wie du es erzählst",
 "runden":[${RUNDEN.map((r) => `{"nr":${r.nr},${r.nr === TAETER_RUNDE ? '"du_bist_es":"",' : ""}"wissen":"","pflichtfragen":[{"szene":1,"frage":""},{"szene":1,"frage":""},{"szene":2,"frage":""},{"szene":2,"frage":""}],"nur_auf_nachfrage":[{"wenn":"","dann":""},{"wenn":"","dann":""}],"verschweigen":""}`).join(",\n           ")}],
 "plaedoyer":{"verteidigung":"","anstoesse":["","",""]}}`;
}

export function pruefeHeft(g, figur, h) {
  const fehler = [];
  const weiblich = figur.geschlecht === "w";
  if (!h.innenseite) fehler.push("Innenseite fehlt");
  if (!Array.isArray(h.runden) || h.runden.length !== LETZTE) return [`Es müssen genau ${LETZTE} Rundenseiten sein`];
  h.runden.forEach((r, i) => {
    const nr = i + 1;
    if (r.nr !== nr) fehler.push(`Runde ${nr}: falsche Nummer`);
    if (!r.wissen || !r.verschweigen) fehler.push(`Runde ${nr}: wissen oder verschweigen ist leer`);
    const pf = Array.isArray(r.pflichtfragen) ? r.pflichtfragen : [];
    if (pf.length < 3 || !pf.some((x) => x.szene === 1) || !pf.some((x) => x.szene === 2)) fehler.push(`Runde ${nr}: es braucht 4 Pflichtfragen, je 2 nach Szene 1 und 2`);
    for (const x of pf) {
      x.frage = ohneKuerzel(g, x.frage);
      if (!x.frage) fehler.push(`Runde ${nr}: leere Pflichtfrage`);
      if (gesteht(x.frage)) fehler.push(`Runde ${nr}: eine Frage klingt wie ein Geständnis`);
    }
    const na = Array.isArray(r.nur_auf_nachfrage) ? r.nur_auf_nachfrage : [];
    if (na.length < 2 || na.some((x) => !x.wenn || !x.dann)) fehler.push(`Runde ${nr}: es braucht 2 Einträge nur_auf_nachfrage mit wenn und dann`);
    for (const x of na) { x.wenn = ohneKuerzel(g, x.wenn); x.dann = ohneKuerzel(g, x.dann); }
    r.wissen = ohneKuerzel(g, r.wissen); r.verschweigen = ohneKuerzel(g, r.verschweigen);
    const soll = g.taeter === figur.id && nr === TAETER_RUNDE;
    const satz = weiblich ? "Du bist die Mörderin." : "Du bist der Mörder.";
    if (soll && (!r.du_bist_es || r.du_bist_es.length < 80)) fehler.push(`Runde ${nr}: der Text du_bist_es fehlt oder ist zu kurz`);
    if (soll && r.du_bist_es && !r.du_bist_es.trim().startsWith(satz)) {
      // Nur der falsche Artikel? Das bessern wir selbst aus.
      if (/^Du bist (der Mörder|die Mörderin)\./.test(r.du_bist_es.trim())) r.du_bist_es = r.du_bist_es.trim().replace(/^Du bist (der Mörder|die Mörderin)\./, satz);
      else fehler.push(`Runde ${nr}: du_bist_es muss mit "${satz}" beginnen`);
    }
    if (!soll && r.du_bist_es) fehler.push(`Runde ${nr}: du_bist_es muss leer sein`);
    // Vor der Enthüllung darf das Heft des Täters nichts von der Tat wissen
    if (g.taeter === figur.id && nr < TAETER_RUNDE && gesteht(r.wissen)) fehler.push(`Runde ${nr}: der Täter weiß hier noch nichts von seiner Tat`);
  });
  const p = h.plaedoyer || {};
  if (!p.verteidigung || p.verteidigung.length < 150) fehler.push("Das Plädoyer fehlt oder ist zu kurz");
  if (gesteht(p.verteidigung)) fehler.push("Das Plädoyer klingt wie ein Geständnis");
  if (g.taeter === figur.id && VERRAET_SICH.test(p.verteidigung || "")) fehler.push("Im Plädoyer verrät sich der Täter fast");
  if (!Array.isArray(p.anstoesse) || p.anstoesse.length < 2) fehler.push("Das Plädoyer braucht Anstöße gegen andere");
  p.anstoesse = (p.anstoesse || []).map((x) => ohneKuerzel(g, x));
  p.verteidigung = ohneKuerzel(g, p.verteidigung);
  h.innenseite = ohneKuerzel(g, h.innenseite);
  return fehler;
}

/* ---------- Schritt 5: Beweisstücke zum Ausdrucken ---------- */
// Die KI schreibt jedes Schriftstück vollständig aus (Brief, Testament, Telegramm ...).
// Gegenstände bekommen eine Fundkarte und einen Tipp, wie man sie mit Dingen aus dem Haushalt nachbaut.
export const STILE = ["brief", "testament", "telegramm", "quittung", "kontoauszug", "zeitung", "notiz", "urkunde", "foto", "karte"];
const fallJahr = (g, eingabe) => Number((`${eingabe?.thema || ""} ${g.schauplatz} ${g.anlass} ${g.einleitung}`.match(/\b(1[6-9]\d\d|20\d\d)\b/) || [])[1]) || null;

function szeneZuBeweis(g, szenen, id) {
  for (const s of SZENEN) {
    const z = szenen[s.key]?.zeilen || [];
    const i = z.findIndex((x) => x.beweis === id);
    if (i >= 0) return z.slice(i, i + 4).map((x) => `${nameVon(g, x.figur)}: ${x.text}`).join("\n");
  }
  return "";
}

export function promptSchriftstuecke(g, eingabe, szenen, runde, hinweis = "") {
  const stuecke = g.beweise.filter((b) => b.runde === runde);
  const jahr = fallJahr(g, eingabe);
  return `${REGELN}

AUFGABE: Du gestaltest die Beweisstücke eines Krimi-Dinners zum Ausdrucken. Die Gäste nehmen sie in die Hand und lesen sie laut vor,
also müssen sie echt wirken: ein Brief hat Ort, Datum, Anrede, Text und Unterschrift; ein Testament hat eine Überschrift, nummerierte
Bestimmungen, Ort, Datum und Unterschrift; ein Telegramm ist knapp, in Großbuchstaben, mit STOP; eine Quittung hat Posten und Beträge.
Sprache: ${eingabe.sprache}. Schauplatz: ${g.schauplatz}. Anlass: ${g.anlass}.${jahr ? ` Das Jahr des Falls ist ${jahr}: kein Datum danach, nichts, was es ${jahr} noch nicht gab.` : ""}

TATSACHEN:
${faktenblatt(g)}
Zeitleiste: ${g.zeitleiste.map((z) => `${z.zeit} ${z.was}`).join(" | ")}
Nur für dich: Täter ist ${nameVon(g, g.taeter)}. Kein Beweisstück verrät das direkt.

DIE ${stuecke.length} STÜCKE DIESER RUNDE (Runde ${runde}):
${stuecke.map((b) => `${b.id} "${b.name}". Gebracht von ${nameVon(g, b.gebracht_von)}, gefunden: ${b.fundort}. Belastet: ${(b.zeigt_auf || []).map((i) => nameVon(g, i)).join(", ")}.
   Inhalt laut Plan: ${b.text}
   So wird es am Tisch vorgestellt:
   ${szeneZuBeweis(g, szenen, b.id).replace(/\n/g, "\n   ") || "(keine Zeile)"}`).join("\n")}
${hinweis ? `\nDein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
REGELN:
- "art": "dokument" für alles mit Text (Brief, Testament, Telegramm, Quittung, Kontoauszug, Zeitungsausschnitt, Notiz, Urkunde,
  Foto mit Beschriftung, Karte), sonst "gegenstand" (Glas, Schlüssel, Fläschchen, Stoffrest, Fleck).
- "stil" bei Dokumenten, eines von: ${STILE.join(", ")}.
- Dokumente: "text" ist der vollständige Wortlaut, wie er auf dem Papier steht, mit Absätzen (\\n). Brief und Testament 80 bis 160 Wörter,
  Zeitungsausschnitt 60 bis 120 Wörter mit Überschrift in "kopf", Telegramm, Quittung, Notiz und Karte 15 bis 60 Wörter.
  Beim Foto beschreibt "text" das Bild in 2 bis 3 Sätzen, "vermerk" ist die Beschriftung auf der Rückseite.
- Der Wortlaut passt genau zu dem, was die Figuren am Tisch darüber sagen, zur Zeitleiste und zum Inhalt laut Plan. Er belastet genau
  die genannten Figuren und lässt Raum für Deutung. Er nennt den Täter nicht als Mörder und enthält kein Geständnis.
- Ein Stück, das eine Figur belastet, darf ihren Namen enthalten, aber auch Unschuldige kommen darin vor.
- "kopf": Briefkopf, Absender, Name der Zeitung, Firma oder Behörde (erfunden, passend zur Zeit). "ort_datum", "anrede", "gruss",
  "unterschrift" nur, wenn es zum Stil passt, sonst "". "vermerk": ein Stempel, eine Randnotiz oder ein handschriftlicher Zusatz, sonst "".
- Gegenstände: "beschreibung" 2 bis 4 Sätze für die Fundkarte, die laut vorgelesen wird (was man sieht, riecht, ertastet).
  "basteln": 1 bis 3 Sätze für die Person, die den Abend vorbereitet: wie man das Stück mit Dingen aus dem Haushalt nachstellt.
  Bei Dokumenten steht in "basteln" ein kurzer Tipp für die echte Wirkung (z. B. Papier mit Tee färben, Ecke abreißen) oder "".
- Beträge in der Währung der Zeit und des Ortes${jahr && jahr < 2002 ? ` (${jahr} in Deutschland: D-Mark, kein Euro)` : ""}. Abkürzungen von Namen nur, wenn die Figur
  am Tisch klar erkennbar ist.
- "vermerk" ist etwas, das wirklich auf dem Papier steht (Stempeltext, Randnotiz mit Wortlaut), keine Beschreibung wie "Unterschrift wirkt unsicher".
- "basteln" schlägt nichts Gefährliches vor (keine Scherben, kein echtes Gift, kein Feuer).
- Nichts in diesen Texten verrät, welches Stück entscheidend ist. Keine Kürzel wie F1 oder B4, immer Namen.

FORMAT (JSON):
{"stuecke":[{"id":"${stuecke[0]?.id || "B1"}","art":"dokument","stil":"brief","kopf":"","ort_datum":"","anrede":"","text":"","gruss":"","unterschrift":"","vermerk":"","beschreibung":"","basteln":""}]}`;
}

export function pruefeSchriftstuecke(g, eingabe, runde, x) {
  const fehler = [];
  const soll = g.beweise.filter((b) => b.runde === runde);
  const liste = Array.isArray(x.stuecke) ? x.stuecke : [];
  const jahr = fallJahr(g, eingabe);
  const t = g.figuren.find((f) => f.id === g.taeter);
  for (const b of soll) {
    const s = liste.find((y) => y.id === b.id);
    if (!s) { fehler.push(`${b.id} fehlt`); continue; }
    for (const k of ["kopf", "ort_datum", "anrede", "text", "gruss", "unterschrift", "vermerk", "beschreibung", "basteln"]) s[k] = ohneKuerzel(g, s[k] || "");
    const { id: _id, art: _art, stil: _stil, ...texte } = s;
    const alles = Object.values(texte).join(" ");
    if (s.art === "gegenstand") {
      if (s.beschreibung.length < 80) fehler.push(`${b.id}: die Fundkarte braucht 2 bis 4 Sätze Beschreibung`);
      if (!s.basteln) fehler.push(`${b.id}: basteln fehlt`);
    } else {
      if (!STILE.includes(s.stil)) s.stil = /brief/i.test(b.name) ? "brief" : "notiz";
      const w = s.text.split(/\s+/).filter(Boolean).length;
      const min = ["brief", "testament"].includes(s.stil) ? 70 : s.stil === "zeitung" ? 50 : s.stil === "foto" ? 20 : 12;
      if (w < min) fehler.push(`${b.id} (${s.stil}): der Wortlaut ist zu kurz (${w} Wörter, mindestens ${min})`);
    }
    if (KUERZEL.test(alles)) fehler.push(`${b.id}: Kürzel statt Name`);
    if (gesteht(alles)) fehler.push(`${b.id}: klingt wie ein Geständnis`);
    if (/(m[öo]rder|t[äa]ter)(in)?\b/i.test(alles) && alles.includes(t.name)) fehler.push(`${b.id}: nennt den Täter als Mörder`);
    // Das entscheidende Stück darf den Täter nur nennen, wenn es eine zweite belastete Figur genauso nennt
    const nenntTaeter = alles.includes(t.name) || (alles.includes(vornameVon(t.name)) && alles.includes(nachnameVon(t.name)));
    const nenntAndere = (b.zeigt_auf || []).filter((i) => i !== g.taeter).some((i) => alles.includes(nameVon(g, i)));
    if (b.entscheidend && nenntTaeter && !nenntAndere) fehler.push(`${b.id}: das entscheidende Stück nennt nur den Täter; nenne ${(b.zeigt_auf || []).filter((i) => i !== g.taeter).map((i) => nameVon(g, i)).join(" oder ")} genauso`);
    if (/entscheidend|beweist eindeutig|der beweis dafür/i.test(alles)) fehler.push(`${b.id}: verrät, dass es wichtig ist`);
    if (jahr && jahr < 2002 && /€|\bEuro\b/.test(alles)) fehler.push(`${b.id}: ${jahr} gab es noch keinen Euro, schreibe D-Mark oder die Währung der Zeit`);
    if (/\b(wirkt|scheint|sieht aus)\b/i.test(s.vermerk || "")) fehler.push(`${b.id}: vermerk muss Text sein, der auf dem Papier steht, keine Beschreibung`);
    if (/zerbrich|scherben|anzünden|feuer/i.test(s.basteln || "")) fehler.push(`${b.id}: basteln darf nichts Gefährliches vorschlagen`);
    if (jahr) for (const m of alles.matchAll(/\b(1[6-9]\d\d|20\d\d)\b/g)) if (Number(m[1]) > jahr) { fehler.push(`${b.id}: Jahr ${m[1]} liegt nach dem Fall (${jahr})`); break; }
  }
  return [...new Set(fehler)];
}

export async function erzeugeSchriftstuecke(g, eingabe, szenen, callModel, log = () => {}, speicher = null) {
  const alle = {}, offen = [];
  for (const r of RUNDEN) {
    let x;
    try {
      x = await mitPruefung(`schriftstuecke ${r.nr}`, (h) => promptSchriftstuecke(g, eingabe, szenen, r.nr, h), (y) => pruefeSchriftstuecke(g, eingabe, r.nr, y), callModel, log, speicher);
    } catch (e) {
      if (!e.bestes) throw e;
      x = e.bestes.ergebnis; offen.push(`Beweisstücke Runde ${r.nr}: ${e.bestes.mangel.join("; ")}`);
      await speicher?.merke(`schriftstuecke ${r.nr}`, x);
    }
    for (const s of x.stuecke || []) if (g.beweise.some((b) => b.id === s.id && b.runde === r.nr)) alle[s.id] = s;
  }
  return { schriftstuecke: alle, offen };
}

/* ---------- Spoiler-Prüfung ---------- */
// Ohne KI über alles, was mehr als eine Person sieht: grobe, aber sichere Regeln.
export function pruefeSpoiler(g, hefte, szenen) {
  const fehler = [];
  const taeter = g.figuren.find((f) => f.id === g.taeter);
  const verdacht = /(m[öo]rder|t[äa]ter)(in)?\b/i;
  const oeffentlich = [g.einleitung, g.titel, ...g.beweise.map((b) => b.text),
    ...Object.values(szenen).flatMap((sc) => [sc.auftakt, ...(sc.leitfragen || [])])];
  for (const t of oeffentlich) if (t && verdacht.test(t) && t.includes(taeter.name)) fehler.push("Öffentlicher Text nennt den Täter: " + t.slice(0, 60));
  for (const [key, sc] of Object.entries(szenen)) for (const z of sc.zeilen) if (gesteht(z.text)) fehler.push(`Szene ${key}: Geständnis`);
  for (const [id, h] of Object.entries(hefte)) {
    for (const r of h.runden) if (r.du_bist_es && !(id === g.taeter && r.nr === TAETER_RUNDE)) fehler.push(`${id} Runde ${r.nr}: verrät die Täterrolle zu früh oder am falschen Ort`);
    if (id === g.taeter && !h.runden.find((r) => r.nr === TAETER_RUNDE)?.du_bist_es) fehler.push("Dem Täter fehlt die Seite mit der Enthüllung");
  }
  return fehler;
}

// Hinweise für den Menschen, der den Fall durchsieht (kein Abbruch, nur zur Kontrolle)
export function hinweise(g, szenen) {
  const h = [];
  const t = g.figuren.find((f) => f.id === g.taeter);
  const nennt = (text, f) => [vornameVon(f.name), nachnameVon(f.name)].some((w) => w.length > 2 && new RegExp(`\\b${w}\\b`).test(text));
  const letzte = SZENEN.filter((s) => s.runde === LETZTE).flatMap((s) => szenen[s.key]?.zeilen || []);
  const zaehle = (f) => letzte.filter((z) => z.figur !== f.id && nennt(z.text, f)).length;
  const zt = zaehle(t), andere = g.figuren.filter((f) => f.id !== t.id).map((f) => [f.name, zaehle(f)]);
  h.push(`Letzte Runde, wie oft jemand von anderen erwähnt wird: ${t.name} ${zt} (Täter); ${andere.map(([n, z]) => `${n} ${z}`).join(", ")}`);
  const zeilen = Object.values(szenen).reduce((a, sc) => a + sc.zeilen.length, 0);
  const woerter = Object.values(szenen).reduce((a, sc) => a + sc.zeilen.reduce((b, z) => b + z.text.split(/\s+/).length, 0) + (sc.auftakt || "").split(/\s+/).length, 0);
  h.push(`Skript: ${zeilen} Zeilen, etwa ${woerter} Wörter, vorgelesen rund ${Math.round(woerter / 130)} Minuten`);
  return h;
}

/* ---------- Ablauf ---------- */
// Fragt die KI, prüft die Antwort und fragt bei Fehlern mit Hinweis bis zu dreimal neu.
export async function mitPruefung(was, baue, pruefe, callModel, log, speicher, versuche = 3) {
  const alt = await speicher?.lade(was);
  if (alt) { log(`${was}: aus dem Zwischenspeicher`); return alt; }
  let hinweis = "", bestes = null;
  for (let versuch = 1; ; versuch++) {
    let ergebnis, mangel;
    try {
      ergebnis = leseJson(await callModel(baue(hinweis), was));
      mangel = pruefe(ergebnis);
    } catch (e) { mangel = ["Antwort nicht lesbar: " + e.message.slice(0, 80)]; }
    log(`${was} Versuch ${versuch}: ${mangel.length ? mangel.join("; ") : "in Ordnung"}`);
    if (!mangel.length) { await speicher?.merke(was, ergebnis); return ergebnis; }
    if (ergebnis && (!bestes || mangel.length < bestes.mangel.length)) bestes = { ergebnis, mangel };
    hinweis = mangel.join("; ");
    if (versuch >= versuche) {
      const err = new Error(`${was} nicht brauchbar: ${hinweis}`);
      err.bestes = bestes;
      throw err;
    }
  }
}

export async function erzeugeFall(eingabe, callModel, log = () => {}, speicher = null) {
  const kern = await mitPruefung("kern",
    (h) => promptKern(eingabe) + (h ? `\n\nDein letzter Versuch hatte Fehler, vermeide sie: ${h}` : ""),
    (x) => pruefeKern(x, eingabe), callModel, log, speicher);
  const plan = await mitPruefung("beweise",
    (h) => promptBeweise(kern, eingabe) + (h ? `\n\nDein letzter Versuch hatte Fehler, vermeide sie: ${h}` : ""),
    (x) => pruefeBeweise(kern, x), callModel, log, speicher, 4);
  const g0 = { ...kern, ...plan };
  const enth = await mitPruefung("enthuellungen",
    (h) => promptEnthuellungen(g0, eingabe) + (h ? `\n\nDein letzter Versuch hatte Fehler, vermeide sie: ${h}` : ""),
    (x) => pruefeEnthuellungen(g0, x), callModel, log, speicher, 4);
  const g = { ...g0, ...enth };
  for (const b of g.beweise) { b.text = ohneKuerzel(g, b.text); b.fundort = ohneKuerzel(g, b.fundort); }
  for (const e of g.enthuellungen) e.was = ohneKuerzel(g, e.was);

  const szenen = {};
  const offen = [];
  for (const s of SZENEN) {
    let roh;
    try {
      roh = await mitPruefung(`szene ${s.key}`, (h) => promptSzene(g, eingabe, szenen, s, h), (x) => pruefeSzene(g, s, x), callModel, log, speicher);
    } catch (e) {
      if (!e.bestes) throw e;
      log(`szene ${s.key}: bester Versuch wird behalten, Mängel: ${e.bestes.mangel.join("; ")}`);
      roh = e.bestes.ergebnis; offen.push(`Szene ${s.key}: ${e.bestes.mangel.join("; ")}`);
      await speicher?.merke(`szene ${s.key}`, roh);
    }
    // Lektorat: meldet nur geänderte Zeilen; wir übernehmen sie, wenn die Szene danach noch alle Prüfungen besteht.
    let fertig = roh;
    try {
      const lek = await mitPruefung(`lektorat ${s.key}`, (h) => promptLektorat(g, eingabe, szenen, s, roh, h), (x) => {
        if (!Array.isArray(x.aenderungen)) return ["aenderungen muss eine Liste sein"];
        const neu = structuredClone(roh);
        for (const a of x.aenderungen) {
          if (!neu.zeilen[a.nr - 1] || !a.text) return [`Änderung an Zeile ${a.nr} ungültig`];
          neu.zeilen[a.nr - 1].text = a.text;
        }
        const m = pruefeSzene(g, s, neu);
        return m.filter((f) => !pruefeSzene(g, s, structuredClone(roh)).includes(f));
      }, callModel, log, speicher, 2);
      fertig = structuredClone(roh);
      for (const a of lek.aenderungen) fertig.zeilen[a.nr - 1].text = ohneKuerzel(g, a.text);
      log(`lektorat ${s.key}: ${lek.aenderungen.length} Zeilen geändert`);
    } catch (e) { log(`lektorat ${s.key} verworfen, die Rohfassung bleibt: ${e.message.slice(0, 80)}`); }
    szenen[s.key] = fertig;
  }

  const hefte = {};
  for (const f of g.figuren) {
    try {
      hefte[f.id] = await mitPruefung("heft " + f.id, (h) => promptHeft(g, f, eingabe, szenen, h), (x) => pruefeHeft(g, f, x), callModel, log, speicher);
    } catch (e) {
      if (!e.bestes || f.id === g.taeter) throw e;
      hefte[f.id] = e.bestes.ergebnis; offen.push(`Heft ${f.name}: ${e.bestes.mangel.join("; ")}`);
    }
  }
  const { schriftstuecke, offen: offenDruck } = await erzeugeSchriftstuecke(g, eingabe, szenen, callModel, log, speicher);
  offen.push(...offenDruck);
  const spoiler = pruefeSpoiler(g, hefte, szenen);
  log(spoiler.length ? "Spoiler-Prüfung: " + spoiler.join("; ") : "Spoiler-Prüfung: nichts gefunden");
  const notizen = [...hinweise(g, szenen), ...offen];
  for (const n of notizen) log("Hinweis: " + n);
  return { gerippe: g, szenen, hefte, schriftstuecke, spoiler, notizen };
}

export { SZENEN };
