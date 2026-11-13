// The Dinner Society – das "Gehirn"
// Baut einen Fall in kleinen Schritten: Gerippe -> Drehbuch (Tischgespräch) -> Lektorat -> Rollenhefte -> Prüfen.
// Die KI wird über callModel(prompt) hereingereicht. So läuft derselbe Code im KI-Test
// und später in der Cloudflare Pages Function.

const REGELN = `Du schreibst ein Krimi-Dinner für einen privaten Abend unter Freunden.
Schreibe natürlich und konkret, wie ein guter Krimi-Autor. Keine Floskeln, keine Dreier-Slogans,
keine Emojis. Schreibe fehlerfreies Deutsch: richtige Grammatik und Artikel, keine Wortdoppelungen
(nicht "vertraute Vertraute"), keine wörtlich aus dem Englischen übersetzten Wendungen. Antworte ausschließlich mit gültigem JSON, ohne Text davor oder danach.`;

/* ---------- Schritt 1: das geheime Gerippe ---------- */
export function promptGerippe(eingabe) {
  const n = eingabe.gaeste.length;
  return `${REGELN}

AUFGABE: Entwirf das geheime Gerippe eines Falls.
Thema: ${eingabe.thema}
Stimmung: ${eingabe.stimmung}
Altersgruppe: ${eingabe.alter}
Schwierigkeit: ${eingabe.schwierigkeit}
Sprache aller Texte: ${eingabe.sprache}
Besondere Wünsche: ${eingabe.wuensche || "keine"}
Es spielen ${n} Gäste mit. Jede Figur gehört einem Gast:
${eingabe.gaeste.map((g, i) => `- F${i + 1} für ${g.name} (Wunsch: ${g.rolle || "egal"})`).join("\n")}

REGELN FÜR DEN FALL:
- Das Opfer ist keine der ${n} Figuren. Genau eine Figur ist der Täter.
- Lege zuerst fest, wer das Opfer ist und warum es im Mittelpunkt steht (z. B. das Geburtstagskind, dem das Gut gehört).
  Jeder "bezug" beschreibt die Beziehung der Figur zu genau diesem Opfer. Prüfe, dass Verwandtschaft, Besitz
  und Testament zusammenpassen: Nur wer etwas besitzt, kann es vererben.
- Verwandtschaft muss überall gleich sein: Wenn "opfer.wer" Verwandte nennt, dann mit genau demselben Verhältnis
  wie im "bezug" der Figur (nicht einmal Mutter und einmal Tante). Nenne dort nur Personen, die am Tisch sitzen.
- Jede Figur bekommt einen vollen Namen, der zu Ort und Zeit passt, und ein eigenes Motiv. Keine zwei Motive gleichen sich.
- Jede Figur war zur Tatzeit an einem anderen Ort und hat dafür eine Erklärung, die sich nicht sofort beweisen lässt.
  Höchstens zwei Figuren waren in der Nähe des Tatorts.
- Jede Figur hat ein Geheimnis, das sie verdächtig macht, aber nichts mit dem Mord zu tun haben muss.
- Es gibt 3 Runden: 1 Vorspeise, 2 Hauptgang, 3 Dessert. In jeder Runde kommen 2 neue Beweisstücke
  auf den Tisch. Ein Beweisstück ist ein Gegenstand oder ein Schriftstück mit ausformuliertem Wortlaut
  (z. B. Zeitungsausschnitt, Brief, Quittung, Foto mit Beschriftung, Fahrkarte). Niemals ein Geständnis,
  niemals eine Zeugenaussage, die den Täter nennt, und nichts, was 1958 nicht möglich war.
- Beweise fallen nicht vom Himmel: Jedes Beweisstück bringt eine der Figuren selbst auf den Tisch ("gebracht_von").
  "fundort" sagt, wo und wie sie es gefunden hat (z. B. im Zimmer einer anderen Figur, im Kamin, in einer Manteltasche).
  Jede der ${n} Figuren bringt genau ein Beweisstück. Niemand bringt ein Stück, das ihn selbst belastet.
  So entsteht ein Hin und Her: Wer in einer Runde jemanden belastet, wird in einer späteren selbst belastet.
- Die Beweise aus Runde 1 und 2 belasten jeweils mindestens 2 Figuren, auch Unschuldige.
- Der entscheidende Beweis liegt in Runde 3. Er nennt den Täter nicht beim Namen: Man muss ihn mit einem
  früheren Beweis oder einer Aussage verbinden, um den Täter zu erkennen. Die Auflösung erklärt diese Kette Schritt für Schritt.
- Titel, Einleitung und Beweistexte verraten weder Täter noch Motiv. In keinem Text stehen Kürzel wie F1 oder B2,
  immer die Namen.
- "wissen" der Figuren: r1 ist, was sie zu Beginn offen erzählt; r2 und r3 sind Dinge, die sie zugeben muss,
  weil ein Beweisstück der Runde davor sie dazu zwingt.
- Kostüme: eine einfache Variante aus dem Kleiderschrank und eine aufwändigere.

FORMAT (JSON):
{"titel":"","schauplatz":"","anlass":"","einleitung":"8 bis 12 Sätze zum Vorlesen",
 "opfer":{"name":"","wer":""},
 "tat":{"zeit":"","ort":"","waffe":"","hergang":"nur für den Erzähler"},
 "taeter":"F1","motiv":"",
 "figuren":[{"id":"F1","name":"","beruf":"","bezug":"","auftreten":"",
   "kostuem":{"einfach":"","aufwendig":""},"motiv":"","gelegenheit":"","geheimnis":"",
   "wissen":{"r1":"was die Figur zu Beginn weiß","r2":"was sie nach Runde 1 erfährt oder zugeben muss","r3":"was sie nach Runde 2 erfährt"}}],
 "beweise":[{"id":"B1","runde":1,"name":"","gebracht_von":"F3","fundort":"","text":"Wortlaut oder Beschreibung zum Ausdrucken","zeigt_auf":["F1","F2"],"entscheidend":false}],
 "aufloesung":"Wer, wie, warum und welche Beweise es zeigen; 8 bis 12 Sätze"}`;
}

/* ---------- Schritt 2: das Drehbuch ---------- */
// Das Gespräch am Tisch entsteht in einem Stück, damit die Zeilen aufeinander antworten.
// Alles darin ist öffentlich: Jeder hört es, jeder hat es im Heft.
export function promptDrehbuch(g, eingabe, hinweis = "") {
  const name = (id) => g.figuren.find((f) => f.id === id)?.name || id;
  return `${REGELN}

AUFGABE: Schreibe das Tischgespräch für die 3 Runden eines Krimi-Dinners. Sprache: ${eingabe.sprache}. Stimmung: ${eingabe.stimmung}.
Fall: ${g.titel}. Schauplatz: ${g.schauplatz}. Anlass: ${g.anlass}.
Opfer: ${g.opfer.name}, ${g.opfer.wer}. Gefunden: ${g.tat.ort}, ${g.tat.zeit}.

DIE FIGUREN AM TISCH:
${g.figuren.map((f) => `${f.id} ${f.name}, ${f.beruf}. Bezug zum Opfer: ${f.bezug}. Auftreten: ${f.auftreten}.
   Erzählt in Runde 1: ${f.wissen.r1} | Muss in Runde 2 zugeben: ${f.wissen.r2} | Muss in Runde 3 zugeben: ${f.wissen.r3}
   Wo sie zur Tatzeit war: ${f.gelegenheit}`).join("\n")}

DIE BEWEISSTÜCKE (jedes wird von einer Figur selbst auf den Tisch gelegt):
${g.beweise.map((b) => `${b.id}, Runde ${b.runde}: "${b.name}", gebracht von ${name(b.gebracht_von)}, gefunden: ${b.fundort}. Belastet: ${(b.zeigt_auf || []).map(name).join(", ")}. Inhalt: ${b.text}`).join("\n")}

NUR FÜR DICH, darf in keiner Zeile stehen: Täter ist ${name(g.taeter)}. Am Tisch verhält sich diese Figur wie alle anderen.
Sie gesteht nie, sie verteidigt sich und lenkt ab. Das Gespräch löst den Fall nicht auf.
${hinweis ? `\nDein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
SO SOLL DAS GESPRÄCH KLINGEN:
- Ein echtes Gespräch, kein Reihum-Aufsagen. Fast jede Zeile knüpft an die Zeile davor an: Sie antwortet, widerspricht,
  hakt nach oder spricht jemanden mit Namen an. Wer gefragt wird, antwortet als Nächstes.
- Jede Zeile ist 1 bis 3 Sätze lang, in Ich-Form, so wie Menschen am Tisch reden.
- Runde 1 (Vorspeise) ist der Anfang: Die Gastgeberfigur oder die älteste Figur eröffnet. Jede Figur stellt sich in ihrer
  ersten Zeile kurz vor (wer sie ist, was sie mit dem Opfer verband) und sagt, wo sie am Abend war. Bestürzung, Erinnerungen,
  erste kleine Unstimmigkeiten. Noch beschuldigt niemand jemanden, niemand rechtfertigt sich ungefragt.
- Runde 2 (Hauptgang): Die Beweise aus Runde 1 liegen auf dem Tisch. Erste Vorwürfe, wer belastet ist, muss etwas zugeben.
- Runde 3 (Dessert): Zuspitzung. Jeder sagt, wen er verdächtigt und warum. Die Runde endet offen, vor der Abstimmung.
- Die Beweisstücke kommen mitten im Gespräch: Die Figur, die es bringt, sagt, wo sie es gefunden hat, und legt es hin.
  In dieser Zeile steht bei "beweis" die Nummer des Stücks (z. B. "B1"), sonst "". Die Belasteten reagieren direkt danach.
  Jedes Beweisstück kommt genau einmal vor, in seiner Runde, gebracht von der genannten Figur.
- Jede Figur spricht in jeder Runde mindestens 2 Mal. Jede Runde hat 14 bis 18 Zeilen.
- Niemand weiß in einer Runde etwas, das erst später herauskommt. In den Zeilen stehen Namen, nie Kürzel wie F1.

FORMAT (JSON):
{"runden":[{"nr":1,"zeilen":[{"figur":"F1","text":"","beweis":""}]},{"nr":2,"zeilen":[]},{"nr":3,"zeilen":[]}]}`;
}

/* ---------- Schritt 2b: Lektorat ---------- */
// Die KI liest ihr eigenes Tischgespräch gegen und bessert es aus. Niemand muss dafür den Fall lesen.
export function promptLektorat(g, eingabe, drehbuch, hinweis = "") {
  const name = (id) => g.figuren.find((f) => f.id === id)?.name || id;
  return `${REGELN}

AUFGABE: Du bist Lektor. Unten steht das Tischgespräch eines Krimi-Dinners als JSON. Gib dasselbe JSON verbessert zurück:
gleiche Runden, gleiche Reihenfolge der Sprecher, gleiche Felder "figur" und "beweis". Ändere nur die Texte.
Sprache: ${eingabe.sprache}.

DIE TATSACHEN, an die sich jede Zeile halten muss:
Opfer: ${g.opfer.name}, ${g.opfer.wer}.
${g.figuren.map((f) => `${f.id} ${f.name}, ${f.beruf}. Bezug zum Opfer: ${f.bezug}. War zur Tatzeit: ${f.gelegenheit}`).join("\n")}
${g.beweise.map((b) => `${b.id} (Runde ${b.runde}): "${b.name}", gebracht von ${name(b.gebracht_von)}, gefunden: ${b.fundort}. Belastet: ${(b.zeigt_auf || []).map(name).join(", ")}`).join("\n")}
Nur für dich: Täter ist ${name(g.taeter)}.
${hinweis ? `\nDein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
PRÜFE UND BESSERE AUS:
1. Verwandtschaft und Anrede: Niemand nennt jemanden Mutter, Vater, Onkel oder Tante, wenn es laut Tatsachen nicht stimmt.
2. Wer ein Beweisstück bringt, sagt, wo er es gefunden hat, genau wie in den Tatsachen. Niemand "findet" ein Stück,
   das ein anderer gebracht hat, und niemand erwähnt ein Beweisstück, bevor es auf dem Tisch liegt.
3. Der Täter verrät sich nicht. Sätze wie "Ich musste es tun" oder "Ihr versteht den Druck nicht" werden zu einer
   Verteidigung oder einem Gegenvorwurf.
4. Am Ende von Runde 3 steht es NICHT fest. Mindestens drei Figuren werden von jemandem verdächtigt, und die Figuren sind sich
   nicht einig. Niemand sagt, die Beweislage sei eindeutig.
5. In Runde 1 stellt sich jede Figur in ihrer ersten Zeile mit Namen vor und sagt, was sie mit dem Opfer verband.
6. Jede Zeile knüpft an die davor an. Streiche Leerlauf wie "Die Stimmung wird immer schwerer" und ersetze ihn durch
   eine Reaktion auf das Gesagte.
7. Fehlerfreies, natürliches Deutsch.

DAS TISCHGESPRÄCH:
${JSON.stringify(drehbuch)}`;
}

/* ---------- Schritt 3: ein Rollenheft pro Figur ---------- */
// Die KI bekommt nur, was diese Figur wissen darf. Nur das Heft des Täters kennt die Tat.
// Die gesprochenen Zeilen stehen schon im Drehbuch; das Heft liefert das Private dazu.
export function promptHeft(g, figur, eingabe, drehbuch, hinweis = "") {
  const istTaeter = g.taeter === figur.id;
  const andere = g.figuren.filter((f) => f.id !== figur.id).map((f) => `${f.name} (${f.beruf}, ${f.bezug})`).join("; ");
  const meineZeilen = (nr) => drehbuch.runden.find((r) => r.nr === nr).zeilen.filter((z) => z.figur === figur.id).map((z) => `"${z.text}"`).join(" / ");
  return `${REGELN}

AUFGABE: Schreibe die privaten Seiten im Rollenheft einer Figur. Sprache: ${eingabe.sprache}. Stimmung: ${eingabe.stimmung}.
Fall: ${g.titel}. Schauplatz: ${g.schauplatz}. Opfer: ${g.opfer.name}, ${g.opfer.wer}.
Figur: ${figur.name}, ${figur.beruf}. Bezug zum Opfer: ${figur.bezug}. Auftreten: ${figur.auftreten}.
Motiv: ${figur.motiv}. Wo sie zur Tatzeit war: ${figur.gelegenheit}. Geheimnis: ${figur.geheimnis}.
Die anderen am Tisch: ${andere}.
Das sagt die Figur im Tischgespräch (steht schon fest, passe die privaten Seiten daran an):
Runde 1: ${meineZeilen(1)}
Runde 2: ${meineZeilen(2)}
Runde 3: ${meineZeilen(3)}
${istTaeter
    ? `DIESE FIGUR IST DER TÄTER. Tat: ${g.tat.hergang} Motiv: ${g.motiv}
Auf den Seiten von Runde 1 und 2 erfährt die Person das noch nicht: Schreibe sie so, dass sie ehrlich klingen,
aber im Rückblick zur Tat passen.
Auf der Seite von Runde 3 steht in "du_bist_es" ein Text in Du-Form (4 bis 6 Sätze). Er beginnt wörtlich mit dem Satz
"Du bist der Mörder." (bei einer Frau: "Du bist die Mörderin."). Danach: so ist es passiert, Schritt für Schritt wie im Tathergang,
und dein Ziel ist jetzt, nicht entdeckt zu werden. In "verschweigen" steht, was du auf keinen Fall sagen darfst.
Die "fragen" stellt die Figur laut am Tisch: Sie gesteht darin nichts und lenkt den Verdacht auf andere.`
    : `Diese Figur ist unschuldig, weiß das aber selbst nicht sicher. Setze "du_bist_es" auf "".`}
${hinweis ? `\nDein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
REGELN:
- "wissen" steht in Du-Form und ist privat: was du in dieser Runde weißt und denkst (2 bis 4 Sätze).
- "fragen": 2 Fragen für die freie Diskussion nach dem Gespräch, an bestimmte andere Figuren, mit Namen.
  In Runde 1 neugierig, erst ab Runde 2 bohrend.
- "zugeben" (das gibst du zu, wenn man dich fragt) und "verschweigen" sind nie leer: je ein konkreter Satz in Du-Form.
- Eine Seite verrät nichts aus einer späteren Runde. Schreibe nichts, was wie ein Platzhalter aussieht.

FORMAT (JSON):
{"innenseite":"3 bis 5 Sätze: wer du bist, in Du-Form",
 "runden":[{"nr":1,"wissen":"","fragen":["",""],"zugeben":"","verschweigen":""},
           {"nr":2,"wissen":"","fragen":["",""],"zugeben":"","verschweigen":""},
           {"nr":3,"du_bist_es":"","wissen":"","fragen":["",""],"zugeben":"","verschweigen":""}]}`;
}

/* ---------- Hilfen ---------- */
export function leseJson(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Keine JSON-Antwort");
  return JSON.parse(text.slice(a, b + 1));
}

export function pruefeGerippe(g, eingabe) {
  const fehler = [];
  const ids = (g.figuren || []).map((f) => f.id);
  if (ids.length !== eingabe.gaeste.length) fehler.push("Anzahl der Figuren passt nicht zu den Gästen");
  if (!ids.includes(g.taeter)) fehler.push("Täter ist keine der Figuren");
  for (const r of [1, 2, 3]) {
    if ((g.beweise || []).filter((b) => b.runde === r).length < 1) fehler.push(`Runde ${r} hat kein Beweisstück`);
  }
  const ent = (g.beweise || []).filter((b) => b.entscheidend);
  if (ent.length < 1 || ent.some((b) => b.runde !== 3)) fehler.push("Der entscheidende Beweis muss in Runde 3 liegen");
  for (const f of g.figuren || []) {
    if (!f.motiv || !f.geheimnis || !f.bezug) fehler.push(`${f.id}: Motiv, Geheimnis oder Bezug fehlt`);
    if (!f.wissen?.r1 || !f.wissen?.r2 || !f.wissen?.r3) fehler.push(`${f.id}: Wissen pro Runde fehlt`);
  }
  for (const b of g.beweise || []) {
    if (!ids.includes(b.gebracht_von)) fehler.push(`${b.id}: gebracht_von muss eine Figur sein`);
    else if ((b.zeigt_auf || []).includes(b.gebracht_von)) fehler.push(`${b.id}: niemand bringt ein Beweisstück gegen sich selbst`);
    if (!b.fundort) fehler.push(`${b.id}: Fundort fehlt`);
    if (b.runde < 3 && (b.zeigt_auf || []).length < 2) fehler.push(`${b.id}: ein Beweis aus Runde 1 oder 2 muss mindestens 2 Figuren belasten`);
  }
  const taeter = (g.figuren || []).find((f) => f.id === g.taeter);
  const offen = [g.titel, g.einleitung, ...(g.beweise || []).map((b) => b.name + " " + b.text)];
  if (offen.some((t) => /\bF[1-9]\b/.test(t || ""))) fehler.push("In Titel, Einleitung oder Beweisen steht ein Kürzel statt eines Namens");
  // Der entscheidende Beweis darf den Täter nicht einfach beim Namen nennen
  if (taeter) {
    const nachname = taeter.name.trim().split(/\s+/).pop();
    const vorname = taeter.name.trim().split(/\s+/)[0];
    for (const b of ent) if (b.text.includes(taeter.name) || (b.text.includes(vorname) && b.text.includes(nachname))) fehler.push("Der entscheidende Beweis nennt den Täter beim Namen");
  }
  return fehler;
}

// Ein Geständnis in einer gesprochenen Zeile wäre ein Spoiler für den ganzen Tisch.
const GESTAENDNIS = /\bich\b[^.!?]*\b(get[öo]tet|ermordet|umgebracht|erschlagen|erstickt|erstochen|erw[üu]rgt|vergiftet)\b|\bich bin (der|die) (t[äa]ter|m[öo]rder)(in)?\b|\bmein(e|en|em)? (mord|tat)\b|\bich war es\b/i;
const KUERZEL = /\b[FB][1-9]\b/;
const VERRAET_SICH = /unter welchem druck|ich musste (es|das)\b|ich hatte keine (andere )?wahl|ihr versteht (nichts|nicht)|vor dem ruin bewahren/i;
// Prüft Satz für Satz; "Ich habe ihn nicht getötet" ist kein Geständnis.
function gesteht(text) {
  return String(text || "").split(/(?<=[.!?])\s+/).some((satz) => GESTAENDNIS.test(satz) && !/\b(nicht|nie|niemals|kein|keine|keinen|weder)\b/i.test(satz) && !satz.trim().endsWith("?"));
}
// Ersetzt Kürzel, die der KI in den Text gerutscht sind, durch die richtigen Namen
function ohneKuerzel(g, text) {
  return String(text || "").replace(/\b([FB][1-9])\b/g, (k) => g.figuren.find((f) => f.id === k)?.name || g.beweise.find((b) => b.id === k)?.name || k);
}

export function pruefeDrehbuch(g, d) {
  const fehler = [];
  if (!Array.isArray(d.runden) || d.runden.length !== 3) return ["Es müssen genau 3 Runden sein"];
  for (const r of d.runden) for (const z of r.zeilen || []) z.text = ohneKuerzel(g, z.text);
  const ids = g.figuren.map((f) => f.id);
  d.runden.forEach((r, i) => {
    const nr = i + 1, zeilen = Array.isArray(r.zeilen) ? r.zeilen : [];
    if (r.nr !== nr) fehler.push(`Runde ${nr}: falsche Nummer`);
    if (zeilen.length < 12) fehler.push(`Runde ${nr}: zu wenige Zeilen (${zeilen.length})`);
    for (const id of ids) if (!zeilen.some((z) => z.figur === id)) fehler.push(`Runde ${nr}: ${id} kommt nicht zu Wort`);
    for (const z of zeilen) {
      if (!ids.includes(z.figur) || !z.text) fehler.push(`Runde ${nr}: Zeile ohne Figur oder Text`);
      if (gesteht(z.text)) fehler.push(`Runde ${nr}: eine Zeile klingt wie ein Geständnis ("${String(z.text).slice(0, 50)}")`);
      if (KUERZEL.test(z.text || "")) fehler.push(`Runde ${nr}: Kürzel statt Name im Text`);
      const sprecher = g.figuren.find((f) => f.id === z.figur);
      const vorname = sprecher?.name.replace(/^(Dr\.|Prof\.|Frau|Herr|Baron|Baronin|Graf|Gräfin)\s+/i, "").split(/\s+/)[0];
      if (vorname && new RegExp(`(^|[,;] )${vorname}[,!?]`).test(z.text || "")) fehler.push(`Runde ${nr}: ${sprecher.name} spricht sich selbst an ("${String(z.text).slice(0, 50)}")`);
      if (z.figur === g.taeter && VERRAET_SICH.test(z.text || "")) fehler.push(`Runde ${nr}: der Täter verrät sich fast ("${String(z.text).slice(0, 50)}"), er soll sich verteidigen`);
    }
    for (const b of g.beweise.filter((b) => b.runde === nr)) {
      const treffer = zeilen.filter((z) => z.beweis === b.id);
      if (treffer.length !== 1 || treffer[0].figur !== b.gebracht_von) fehler.push(`Runde ${nr}: ${b.id} muss genau einmal von ${b.gebracht_von} gebracht werden`);
    }
    if (zeilen.some((z) => z.beweis && !g.beweise.some((b) => b.id === z.beweis && b.runde === nr))) fehler.push(`Runde ${nr}: Beweisstück in der falschen Runde`);
  });
  return [...new Set(fehler)];
}

export function pruefeHeft(g, figur, h) {
  const fehler = [];
  if (!h.innenseite) fehler.push("Innenseite fehlt");
  if (!Array.isArray(h.runden) || h.runden.length !== 3) return ["Es müssen genau 3 Runden sein"];
  h.runden.forEach((r, i) => {
    if (r.nr !== i + 1) fehler.push(`Runde ${i + 1}: falsche Nummer`);
    if (!r.wissen || !r.zugeben || !r.verschweigen) fehler.push(`Runde ${i + 1}: wissen, zugeben oder verschweigen ist leer`);
    if (!Array.isArray(r.fragen) || r.fragen.length < 1) fehler.push(`Runde ${i + 1}: Fragen fehlen`);
    r.fragen = (r.fragen || []).map((x) => ohneKuerzel(g, x));
    for (const x of r.fragen) {
      if (gesteht(x)) fehler.push(`Runde ${i + 1}: eine Frage klingt wie ein Geständnis`);
      if (KUERZEL.test(x || "")) fehler.push(`Runde ${i + 1}: Kürzel statt Name`);
    }
    const sollTaeterSeite = g.taeter === figur.id && r.nr === 3;
    if (sollTaeterSeite && (!r.du_bist_es || r.du_bist_es.length < 60)) fehler.push("Runde 3: der Text du_bist_es fehlt oder ist zu kurz");
    if (sollTaeterSeite && r.du_bist_es && !/^Du bist (der Mörder|die Mörderin)\./.test(r.du_bist_es.trim())) fehler.push('Runde 3: du_bist_es muss mit "Du bist der Mörder." oder "Du bist die Mörderin." beginnen');
    if (!sollTaeterSeite && r.du_bist_es) fehler.push(`Runde ${i + 1}: du_bist_es muss leer sein`);
  });
  return fehler;
}

// Spoiler-Prüfung ohne KI über alles, was mehr als eine Person sieht: grobe, aber sichere Regeln
export function pruefeSpoiler(g, hefte, drehbuch) {
  const fehler = [];
  const taeter = g.figuren.find((f) => f.id === g.taeter);
  const verdacht = /(m[öo]rder|t[äa]ter)(in)?\b/i;
  const oeffentlich = [g.einleitung, g.titel, ...g.beweise.filter((b) => b.runde < 3).map((b) => b.text)];
  for (const t of oeffentlich) {
    if (t && verdacht.test(t) && t.includes(taeter.name)) fehler.push("Öffentlicher Text nennt den Täter: " + t.slice(0, 60));
  }
  for (const r of drehbuch.runden) for (const z of r.zeilen) {
    if (gesteht(z.text)) fehler.push(`Gespräch Runde ${r.nr}: Geständnis`);
  }
  for (const [id, h] of Object.entries(hefte)) {
    for (const r of h.runden) {
      if (r.du_bist_es && !(id === g.taeter && r.nr === 3)) fehler.push(`${id} Runde ${r.nr}: verrät die Täterrolle zu früh`);
    }
    if (id === g.taeter && !h.runden.find((r) => r.nr === 3)?.du_bist_es) fehler.push("Dem Täter fehlt die letzte Seite");
  }
  return fehler;
}

// Macht aus dem Drehbuch den Ablauf, der in allen Heften gleich steht
export function baueDialog(g, drehbuch) {
  const name = (id) => g.figuren.find((f) => f.id === id)?.name || id;
  return drehbuch.runden.map((r) => ({
    nr: r.nr, gang: ["Vorspeise", "Hauptgang", "Dessert"][r.nr - 1],
    zeilen: r.zeilen.map((z) => ({ figur: z.figur, name: name(z.figur), text: z.text, beweis: g.beweise.find((b) => b.id === z.beweis) || null })),
    beweise: g.beweise.filter((b) => b.runde === r.nr),
  }));
}

/* ---------- Ablauf ---------- */
// Fragt die KI, prüft die Antwort und fragt bei Fehlern mit Hinweis bis zu dreimal neu.
async function mitPruefung(was, baue, pruefe, callModel, log, speicher) {
  const alt = await speicher?.lade(was);
  if (alt) { log(`${was}: aus dem Zwischenspeicher`); return alt; }
  const fertig = await ohneSpeicher(was, baue, pruefe, callModel, log);
  await speicher?.merke(was, fertig);
  return fertig;
}
async function ohneSpeicher(was, baue, pruefe, callModel, log) {
  let hinweis = "";
  for (let versuch = 1; ; versuch++) {
    let ergebnis, mangel;
    try {
      ergebnis = leseJson(await callModel(baue(hinweis), was));
      mangel = pruefe(ergebnis);
    } catch (e) { mangel = ["Antwort nicht lesbar: " + e.message.slice(0, 80)]; }
    log(`${was} Versuch ${versuch}: ${mangel.length ? mangel.join("; ") : "in Ordnung"}`);
    if (!mangel.length) return ergebnis;
    hinweis = mangel.join("; ");
    if (versuch >= 3) throw new Error(`${was} nicht brauchbar: ${hinweis}`);
  }
}

export async function erzeugeFall(eingabe, callModel, log = () => {}, speicher = null) {
  const g = await mitPruefung("gerippe",
    (h) => promptGerippe(eingabe) + (h ? `\n\nDein letzter Versuch hatte Fehler, vermeide sie: ${h}` : ""),
    (x) => pruefeGerippe(x, eingabe), callModel, log, speicher);
  const rohfassung = await mitPruefung("drehbuch", (h) => promptDrehbuch(g, eingabe, h), (x) => pruefeDrehbuch(g, x), callModel, log, speicher);
  // Das Lektorat darf Texte ändern, aber nicht, wer spricht und wer welches Beweisstück bringt
  const gleicherAufbau = (x) => rohfassung.runden.every((r, i) => x.runden?.[i]?.zeilen?.length === r.zeilen.length &&
    r.zeilen.every((z, j) => x.runden[i].zeilen[j].figur === z.figur && (x.runden[i].zeilen[j].beweis || "") === (z.beweis || "")))
    ? [] : ["Sprecher, Reihenfolge und Beweis-Felder müssen genau gleich bleiben"];
  let drehbuch = rohfassung;
  try {
    drehbuch = await mitPruefung("lektorat", (h) => promptLektorat(g, eingabe, rohfassung, h),
      (x) => [...gleicherAufbau(x), ...(gleicherAufbau(x).length ? [] : pruefeDrehbuch(g, x))], callModel, log, speicher);
  } catch (e) { log("Lektorat verworfen, die Rohfassung bleibt: " + e.message.slice(0, 80)); }
  const hefte = {};
  for (const f of g.figuren) {
    hefte[f.id] = await mitPruefung("heft " + f.id, (h) => promptHeft(g, f, eingabe, drehbuch, h), (x) => pruefeHeft(g, f, x), callModel, log, speicher);
  }
  const spoiler = pruefeSpoiler(g, hefte, drehbuch);
  log(spoiler.length ? "Spoiler-Prüfung: " + spoiler.join("; ") : "Spoiler-Prüfung: nichts gefunden");
  return { gerippe: g, drehbuch, hefte, dialog: baueDialog(g, drehbuch), spoiler };
}
