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
- Jede Figur hat einen Bezug zum Opfer (z. B. Nichte, Arzt, Geschäftspartner), ein glaubhaftes Motiv,
  eine Gelegenheit und ein Geheimnis, das sie verdächtig macht. Jeder soll verdächtig wirken.
- Es gibt 3 Runden: 1 Vorspeise, 2 Hauptgang, 3 Dessert. In jeder Runde kommen 2 neue Beweisstücke
  auf den Tisch (z. B. Zeitungsausschnitt, Brille, Foto, Brief). Jedes zeigt auf mindestens 2 Figuren.
- Der Fall ist fair lösbar, aber erst mit dem entscheidenden Beweis aus Runde 3.
- Die Einleitung zum Vorlesen verrät weder Täter noch Motiv.
- Kostüme: eine einfache Variante aus dem Kleiderschrank und eine aufwändigere.

FORMAT (JSON):
{"titel":"","schauplatz":"","anlass":"","einleitung":"8 bis 12 Sätze zum Vorlesen",
 "opfer":{"name":"","wer":""},
 "tat":{"zeit":"","ort":"","waffe":"","hergang":"nur für den Erzähler"},
 "taeter":"F1","motiv":"",
 "figuren":[{"id":"F1","name":"","beruf":"","bezug":"","auftreten":"",
   "kostuem":{"einfach":"","aufwendig":""},"motiv":"","gelegenheit":"","geheimnis":"",
   "wissen":{"r1":"was die Figur zu Beginn weiß","r2":"was sie nach Runde 1 erfährt oder zugeben muss","r3":"was sie nach Runde 2 erfährt"}}],
 "beweise":[{"id":"B1","runde":1,"name":"","text":"Wortlaut oder Beschreibung zum Ausdrucken","zeigt_auf":["F1","F2"],"entscheidend":false}],
 "aufloesung":"Wer, wie, warum und welche Beweise es zeigen; 8 bis 12 Sätze"}`;
}

/* ---------- Schritt 2: ein Rollenheft pro Figur ---------- */
// Die KI bekommt nur, was diese Figur wissen darf. Nur das Heft des Täters kennt die Tat.
export function promptHeft(g, figur, eingabe) {
  const istTaeter = g.taeter === figur.id;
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
${istTaeter
    ? `DIESE FIGUR IST DER TÄTER. Tat: ${g.tat.hergang} Motiv: ${g.motiv}
In Runde 1 und 2 weiß die Figur das selbst noch nicht: Schreibe diese Seiten so, dass sie ehrlich klingen,
aber im Rückblick zur Tat passen. Die Seite von Runde 3 beginnt mit der Erinnerung an die Tat ("du_bist_es").`
    : `Diese Figur ist unschuldig, weiß das aber selbst nicht sicher. Setze "du_bist_es" auf "".`}

REGELN:
- Pro Runde genau 2 Sätze zum Vorlesen, in Ich-Form, je 1 bis 3 Sätze lang. Sie verraten nie mehr,
  als die Figur in dieser Runde weiß, und nennen niemals den Täter.
- Dazu Stichpunkte für die freie Diskussion.
- Eine Seite verrät nichts aus einer späteren Runde.

FORMAT (JSON):
{"innenseite":"3 bis 5 Sätze: wer du bist, in Du-Form",
 "runden":[{"nr":1,"wissen":"Du-Form","saetze":["",""],"fragen":["",""],"zugeben":"","verschweigen":""},
           {"nr":2,"wissen":"","saetze":["",""],"fragen":["",""],"zugeben":"","verschweigen":""},
           {"nr":3,"du_bist_es":"","wissen":"","saetze":["",""],"fragen":["",""],"zugeben":"","verschweigen":""}]}`;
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
  }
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
    runden.push({ nr, gang: ["Vorspeise", "Hauptgang", "Dessert"][nr - 1], zeilen, beweise: g.beweise.filter((b) => b.runde === nr) });
  }
  return runden;
}

/* ---------- Ablauf ---------- */
export async function erzeugeFall(eingabe, callModel, log = () => {}) {
  let g, fehler = [];
  for (let versuch = 1; versuch <= 3; versuch++) {
    try {
      g = leseJson(await callModel(promptGerippe(eingabe), "gerippe"));
      fehler = pruefeGerippe(g, eingabe);
    } catch (e) { fehler = ["Antwort nicht lesbar: " + e.message.slice(0, 80)]; }
    log(`Gerippe Versuch ${versuch}: ${fehler.length ? fehler.join("; ") : "in Ordnung"}`);
    if (!fehler.length) break;
  }
  if (fehler.length) throw new Error("Gerippe nicht brauchbar: " + fehler.join("; "));

  const hefte = {};
  for (const f of g.figuren) {
    // Ein Heft, das sich nicht lesen lässt oder dem Seiten fehlen, wird bis zu dreimal neu angefragt
    for (let versuch = 1; ; versuch++) {
      try {
        const h = leseJson(await callModel(promptHeft(g, f, eingabe), "heft " + f.id));
        if (!Array.isArray(h.runden) || h.runden.length !== 3 || h.runden.some((r, i) => r.nr !== i + 1 || !Array.isArray(r.saetze) || r.saetze.length < 2)) throw new Error("Seiten unvollständig");
        hefte[f.id] = h;
        break;
      } catch (e) {
        log(`Heft ${f.id} Versuch ${versuch} unbrauchbar: ${e.message.slice(0, 80)}`);
        if (versuch >= 3) throw new Error(`Heft ${f.id} nicht brauchbar`);
      }
    }
    log(`Heft ${f.id} (${f.name}) geschrieben`);
  }
  const spoiler = pruefeSpoiler(g, hefte);
  log(spoiler.length ? "Spoiler-Prüfung: " + spoiler.join("; ") : "Spoiler-Prüfung: nichts gefunden");
  return { gerippe: g, hefte, dialog: baueDialog(g, hefte), spoiler };
}
