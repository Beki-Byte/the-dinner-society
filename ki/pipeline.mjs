// The Dinner Society – das "Gehirn"
// Baut einen Fall in kleinen Schritten: Gerippe -> Rollenhefte -> Zusammensetzen -> Prüfen.
// Die KI wird über callModel(prompt) hereingereicht. So läuft derselbe Code im KI-Test
// und später in der Cloudflare Pages Function.

const REGELN = `Du schreibst ein Krimi-Dinner für einen privaten Abend unter Freunden.
Schreibe natürlich und konkret, wie ein guter Krimi-Autor. Keine Floskeln, keine Dreier-Slogans,
keine Emojis. Antworte ausschließlich mit gültigem JSON, ohne Text davor oder danach.`;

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

/* ---------- Schritt 2: ein Rollenheft pro Figur ---------- */
// Die KI bekommt nur, was diese Figur wissen darf. Nur das Heft des Täters kennt die Tat.
export function promptHeft(g, figur, eingabe, hinweis = "") {
  const istTaeter = g.taeter === figur.id;
  const meine = g.beweise.filter((b) => b.gebracht_von === figur.id);
  const andere = g.figuren.filter((f) => f.id !== figur.id).map((f) => `${f.name} (${f.beruf}, ${f.bezug})`).join("; ");
  return `${REGELN}

AUFGABE: Schreibe das Rollenheft für eine Figur. Sprache: ${eingabe.sprache}. Stimmung: ${eingabe.stimmung}.
Fall: ${g.titel}. Schauplatz: ${g.schauplatz}. Opfer: ${g.opfer.name}, ${g.opfer.wer}.
Figur: ${figur.name}, ${figur.beruf}. Bezug zum Opfer: ${figur.bezug}. Auftreten: ${figur.auftreten}.
Motiv: ${figur.motiv}. Gelegenheit: ${figur.gelegenheit}. Geheimnis: ${figur.geheimnis}.
Wissen Runde 1: ${figur.wissen.r1}
Wissen Runde 2: ${figur.wissen.r2}
Wissen Runde 3: ${figur.wissen.r3}
Die anderen am Tisch: ${andere}.
${meine.length ? meine.map((b) => `In Runde ${b.runde} legt diese Figur selbst ein Beweisstück auf den Tisch: "${b.name}" (${b.text}). Gefunden: ${b.fundort}.
Schreibe dafür in dieser Runde das Feld "beweis_satz": 1 bis 2 Sätze in Ich-Form, mit denen sie das Stück zeigt und sagt, wo sie es gefunden hat.`).join("\n") : ""}
${istTaeter
    ? `DIESE FIGUR IST DER TÄTER. Tat: ${g.tat.hergang} Motiv: ${g.motiv}
In Runde 1 und 2 weiß die Figur das selbst noch nicht: Schreibe diese Seiten so, dass sie ehrlich klingen,
aber im Rückblick zur Tat passen.
Auf der Seite von Runde 3 steht in "du_bist_es" ein Text in Du-Form (4 bis 6 Sätze): Du warst es, so ist es passiert,
und dein Ziel ist jetzt, nicht entdeckt zu werden.
WICHTIG: Die "saetze" und "fragen" liest die Figur laut vor, alle am Tisch hören sie. Auch in Runde 3 gesteht die Figur
darin NICHTS. Sie verteidigt sich, erklärt Belastendes harmlos und lenkt den Verdacht auf andere.
In "verschweigen" steht, was sie auf keinen Fall sagen darf.`
    : `Diese Figur ist unschuldig, weiß das aber selbst nicht sicher. Setze "du_bist_es" auf "".`}
${hinweis ? `\nDein letzter Versuch hatte Fehler, vermeide sie diesmal: ${hinweis}\n` : ""}
REGELN:
- "wissen" steht in Du-Form und ist privat: was du in dieser Runde weißt oder neu erfährst.
- Pro Runde genau 2 "saetze" zum Vorlesen, in Ich-Form, je 1 bis 3 Sätze lang. Sie klingen wie gesprochen,
  verraten nie mehr, als die Figur in dieser Runde weiß, und nennen niemals den Täter.
- Der Abend baut sich langsam auf, niemand verteidigt sich schon in Runde 1:
  Runde 1 ist das Kennenlernen. Satz 1: Die Figur stellt sich vor (Name, wer sie ist, was sie mit dem Opfer verband)
  und sagt, wie sie die Nachricht vom Tod getroffen hat. Satz 2: wo sie am Abend war und eine kleine Beobachtung.
  Noch keine Anschuldigungen, keine Rechtfertigungen.
  Runde 2: Die Figur reagiert auf die Beweisstücke aus Runde 1, muss etwas zugeben und äußert einen ersten Verdacht.
  Runde 3: Zuspitzung. Die Figur verteidigt sich gegen das, was sie belastet, und sagt, wen sie für verdächtig hält.
- "fragen": 2 Fragen an bestimmte andere Figuren, mit Namen. In Runde 1 neugierig, erst ab Runde 2 bohrend.
- "beweis_satz" ist "" in jeder Runde, in der die Figur kein Beweisstück bringt.
- "zugeben" und "verschweigen" sind nie leer: je ein konkreter Satz in Du-Form.
- Eine Seite verrät nichts aus einer späteren Runde.
- Schreibe nichts in den Text, was wie ein Platzhalter aussieht.

FORMAT (JSON):
{"innenseite":"3 bis 5 Sätze: wer du bist, in Du-Form",
 "runden":[{"nr":1,"wissen":"Du-Form","saetze":["",""],"beweis_satz":"","fragen":["",""],"zugeben":"","verschweigen":""},
           {"nr":2,"wissen":"","saetze":["",""],"beweis_satz":"","fragen":["",""],"zugeben":"","verschweigen":""},
           {"nr":3,"du_bist_es":"","wissen":"","saetze":["",""],"beweis_satz":"","fragen":["",""],"zugeben":"","verschweigen":""}]}`;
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

// Prüft ein einzelnes Heft. Ein Geständnis in den Vorlese-Sätzen wäre ein Spoiler für den ganzen Tisch.
const GESTAENDNIS = /\bich\b[^.!?]*\b(get[öo]tet|ermordet|umgebracht|erschlagen|erstickt|erstochen|erw[üu]rgt|vergiftet)\b|\bich bin (der|die) (t[äa]ter|m[öo]rder)(in)?\b|\bmein(e|en|em)? (mord|tat)\b|\bich war es\b/i;
export function pruefeHeft(g, figur, h) {
  const fehler = [];
  if (!h.innenseite) fehler.push("Innenseite fehlt");
  if (!Array.isArray(h.runden) || h.runden.length !== 3) return ["Es müssen genau 3 Runden sein"];
  h.runden.forEach((r, i) => {
    if (r.nr !== i + 1) fehler.push(`Runde ${i + 1}: falsche Nummer`);
    if (!Array.isArray(r.saetze) || r.saetze.length !== 2 || r.saetze.some((x) => !x)) fehler.push(`Runde ${i + 1}: genau 2 Sätze zum Vorlesen`);
    if (!r.wissen || !r.zugeben || !r.verschweigen) fehler.push(`Runde ${i + 1}: wissen, zugeben oder verschweigen ist leer`);
    for (const x of [...(r.saetze || []), ...(r.fragen || [])]) {
      if (GESTAENDNIS.test(x || "")) fehler.push(`Runde ${i + 1}: ein Vorlese-Satz klingt wie ein Geständnis ("${String(x).slice(0, 50)}")`);
      if (/\bF[1-9]\b/.test(x || "")) fehler.push(`Runde ${i + 1}: Kürzel statt Name`);
    }
    if (g.beweise.some((b) => b.gebracht_von === figur.id && b.runde === r.nr) && !r.beweis_satz) fehler.push(`Runde ${i + 1}: beweis_satz fehlt`);
    const sollTaeterSeite = g.taeter === figur.id && r.nr === 3;
    if (sollTaeterSeite && (!r.du_bist_es || r.du_bist_es.length < 60)) fehler.push("Runde 3: der Text du_bist_es fehlt oder ist zu kurz");
    if (!sollTaeterSeite && r.du_bist_es) fehler.push(`Runde ${i + 1}: du_bist_es muss leer sein`);
  });
  return fehler;
}

// Spoiler-Prüfung ohne KI: grobe, aber sichere Regeln
export function pruefeSpoiler(g, hefte) {
  const fehler = [];
  const taeter = g.figuren.find((f) => f.id === g.taeter);
  const verdacht = /(m[öo]rder|t[äa]ter)(in)?\b/i;
  const oeffentlich = [g.einleitung, g.titel, ...g.beweise.filter((b) => b.runde < 3).map((b) => b.text)];
  for (const t of oeffentlich) {
    if (t && verdacht.test(t) && t.includes(taeter.name)) fehler.push("Öffentlicher Text nennt den Täter: " + t.slice(0, 60));
  }
  for (const [id, h] of Object.entries(hefte)) {
    for (const r of h.runden) {
      if (r.du_bist_es && !(id === g.taeter && r.nr === 3)) fehler.push(`${id} Runde ${r.nr}: verrät die Täterrolle zu früh`);
      for (const s of r.saetze) if (verdacht.test(s) && s.includes(taeter.name)) fehler.push(`${id} Runde ${r.nr}: Satz nennt den Täter`);
    }
    if (id === g.taeter && !h.runden.find((r) => r.nr === 3)?.du_bist_es) fehler.push("Dem Täter fehlt die letzte Seite");
  }
  return fehler;
}

// Die Sprechreihenfolge setzt der Code zusammen, nicht die KI: so stimmt sie in allen Heften überein.
export function baueDialog(g, hefte) {
  const runden = [];
  for (const nr of [1, 2, 3]) {
    const n = g.figuren.length, start = (nr - 1) * 2 % n, zeilen = [];
    for (const durchgang of [0, 1]) {
      for (let i = 0; i < n; i++) {
        const f = g.figuren[(start + i) % n];
        zeilen.push({ figur: f.id, name: f.name, text: hefte[f.id].runden.find((r) => r.nr === nr).saetze[durchgang] });
      }
    }
    runden.push({ nr, gang: ["Vorspeise", "Hauptgang", "Dessert"][nr - 1], zeilen,       beweise: g.beweise.filter((b) => b.runde === nr).map((b) => ({ ...b,
        bringer: g.figuren.find((f) => f.id === b.gebracht_von)?.name,
        satz: hefte[b.gebracht_von]?.runden.find((r) => r.nr === nr)?.beweis_satz || "" })) });
  }
  return runden;
}

/* ---------- Ablauf ---------- */
export async function erzeugeFall(eingabe, callModel, log = () => {}) {
  let g, fehler = [];
  for (let versuch = 1; versuch <= 3; versuch++) {
    try {
        g = leseJson(await callModel(promptGerippe(eingabe) + (fehler.length ? `\n\nDein letzter Versuch hatte Fehler, vermeide sie: ${fehler.join("; ")}` : ""), "gerippe"));
      fehler = pruefeGerippe(g, eingabe);
    } catch (e) { fehler = ["Antwort nicht lesbar: " + e.message.slice(0, 80)]; }
    log(`Gerippe Versuch ${versuch}: ${fehler.length ? fehler.join("; ") : "in Ordnung"}`);
    if (!fehler.length) break;
  }
  if (fehler.length) throw new Error("Gerippe nicht brauchbar: " + fehler.join("; "));

  const hefte = {};
  for (const f of g.figuren) {
    // Ein Heft, das sich nicht lesen lässt oder die Prüfung nicht besteht, wird bis zu dreimal neu angefragt
    let hinweis = "";
    for (let versuch = 1; ; versuch++) {
      let h, mangel;
      try {
        h = leseJson(await callModel(promptHeft(g, f, eingabe, hinweis), "heft " + f.id));
        mangel = pruefeHeft(g, f, h);
      } catch (e) { mangel = ["Antwort nicht lesbar: " + e.message.slice(0, 60)]; }
      if (!mangel.length) { hefte[f.id] = h; break; }
      log(`Heft ${f.id} Versuch ${versuch}: ${mangel.join("; ")}`);
      hinweis = mangel.join("; ");
      if (versuch >= 3) throw new Error(`Heft ${f.id} nicht brauchbar: ${hinweis}`);
    }
    log(`Heft ${f.id} (${f.name}) geschrieben`);
  }
  const spoiler = pruefeSpoiler(g, hefte);
  log(spoiler.length ? "Spoiler-Prüfung: " + spoiler.join("; ") : "Spoiler-Prüfung: nichts gefunden");
  return { gerippe: g, hefte, dialog: baueDialog(g, hefte), spoiler };
}
