// Macht aus einem erzeugten Probefall eine lesbare HTML-Seite zum Durchsehen.
// Nur für den KI-Test: Hier steht alles auf einer Seite, auch die Lösung (ganz unten, eingeklappt).
import { RUNDEN, FINALE, SZENEN, TAETER_RUNDE } from "./pipeline.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const p = (s) => `<p>${esc(s)}</p>`;
const woerter = (s) => String(s || "").split(/\s+/).filter(Boolean).length;
// Vorlesen am Tisch: etwa 130 Wörter pro Minute, dazu Pausen beim Sprecherwechsel
const minutenSzene = (sc) => Math.round((sc.zeilen.reduce((a, z) => a + woerter(z.text), 0) + woerter(sc.auftakt)) / 130 + sc.zeilen.length * 3 / 60);
const DISKUSSION = 12;

export function baueHtml({ modell, verbrauch, gerippe: g, szenen, hefte, spoiler, notizen = [] }) {
  const fig = Object.fromEntries(g.figuren.map((f) => [f.id, f]));
  const bw = Object.fromEntries(g.beweise.map((b) => [b.id, b]));
  const beweisHtml = (b) => `<div class="beweis"><span class="etikett">Beweisstück</span><b>${esc(b.name)}</b>${b.fundort ? ` <small>(gefunden: ${esc(b.fundort)})</small>` : ""}${p(b.text)}</div>`;
  const zeileHtml = (z, ich) => `<p${z.figur === ich ? ' class="ich"' : ""}><b>${z.figur === ich ? "DU" : esc(fig[z.figur]?.name)}:</b> ${esc(z.text)}</p>${z.beweis && bw[z.beweis] ? beweisHtml(bw[z.beweis]) : ""}`;

  // Zeitplan
  let summe = 10;
  const plan = [`<tr><td>Ankommen, Einleitung</td><td>10 Min.</td></tr>`];
  for (const r of RUNDEN) {
    for (const s of SZENEN.filter((x) => x.runde === r.nr)) {
      const m = minutenSzene(szenen[s.key]);
      summe += m + DISKUSSION;
      plan.push(`<tr><td>${s.szene === 1 ? `<b>Runde ${r.nr}, ${r.gang}</b><br>` : ""}Szene ${s.szene} lesen, dann Diskussion</td><td>${m} + ${DISKUSSION} Min.</td></tr>`);
    }
  }
  const plaedoyers = g.figuren.length * 2;
  summe += plaedoyers + 15;
  plan.push(`<tr><td><b>${FINALE}</b><br>Schlussplädoyers, Abstimmung, Auflösung</td><td>${plaedoyers} + 15 Min.</td></tr>`);
  plan.push(`<tr class="summe"><td>Gesamt, ohne Essenspausen</td><td>etwa ${Math.floor(summe / 60)} Std. ${summe % 60} Min.</td></tr>`);

  const skript = RUNDEN.map((r) => `<h3>Runde ${r.nr}: ${r.gang}</h3>` + SZENEN.filter((s) => s.runde === r.nr).map((s) => {
    const sc = szenen[s.key];
    return `<h4>Szene ${s.szene}</h4><p class="auftakt">${esc(sc.auftakt)}</p>
      <div class="dialog">${sc.zeilen.map((z) => zeileHtml(z, null)).join("")}</div>
      <div class="diskussion"><b>Diskussion, etwa ${DISKUSSION} Minuten.</b> Jede Person stellt ihre Pflichtfragen aus dem Heft. Fragen des Erzählers, falls es stockt:
      <ul>${(sc.leitfragen || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  }).join("")).join("") + `<h3>${FINALE}</h3><p>Jede Person hält ihr Schlussplädoyer (letzte Heftseite), etwa eine bis zwei Minuten. Danach geheime Abstimmung: Jede Person schreibt auf, wer es war und warum. Der Erzähler liest die Auflösung vor.</p>`;

  const hefteHtml = g.figuren.map((f) => {
    const h = hefte[f.id];
    if (!h) return `<details class="heft"><summary>Rollenheft: ${esc(f.name)} <small>${esc(f.beruf)} · folgt noch</small></summary><p>Dieses Heft ist noch nicht erzeugt.</p></details>`;
    const seiten = h.runden.map((r) => {
      const runde = RUNDEN[r.nr - 1];
      const szenenDerRunde = SZENEN.filter((s) => s.runde === r.nr);
      const fragen = (szene) => (r.pflichtfragen || []).filter((x) => x.szene === szene).map((x) => `<li>${esc(x.frage)}</li>`).join("");
      return `<section class="seite"><h4>Seite Runde ${r.nr}: ${runde.gang}</h4>
        ${r.du_bist_es ? `<div class="geheim"><strong>${esc(r.du_bist_es.match(/^Du bist (der Mörder|die Mörderin)\./)?.[0] || "")}</strong><p>${esc(r.du_bist_es.replace(/^Du bist (der Mörder|die Mörderin)\.\s*/, ""))}</p></div>` : ""}
        ${p(r.wissen)}
        ${szenenDerRunde.map((s) => `<details class="skript"><summary>Skript Szene ${s.szene} (deine Zeilen sind markiert)</summary>
          <div class="dialog">${szenen[s.key].zeilen.map((z) => zeileHtml(z, f.id)).join("")}</div></details>
          <p class="klein"><b>Deine Pflichtfragen nach Szene ${s.szene}:</b></p><ul>${fragen(s.szene)}</ul>`).join("")}
        <p class="klein"><b>Nur auf Nachfrage:</b></p><ul>${(r.nur_auf_nachfrage || []).map((x) => `<li>Wenn jemand dich ${esc(x.wenn.replace(/^wenn\s+/i, ""))}: ${esc(x.dann)}</li>`).join("")}</ul>
        <p class="klein"><b>Das verschweigst du:</b> ${esc(r.verschweigen)}</p></section>`;
    }).join("");
    return `<details class="heft"><summary>Rollenheft: ${esc(f.name)} <small>${esc(f.beruf)}${f.id === g.taeter ? "" : ""}</small></summary>
      <section class="seite"><h4>Innenseite</h4>${p(h.innenseite)}
        <p><b>Bezug zum Opfer:</b> ${esc(f.bezug)}</p>
        <p><b>Kostüm einfach:</b> ${esc(f.kostuem?.einfach)}<br><b>Kostüm aufwändig:</b> ${esc(f.kostuem?.aufwendig)}</p></section>
      ${seiten}
      <section class="seite"><h4>Letzte Seite: ${FINALE}, dein Schlussplädoyer</h4>${p(h.plaedoyer?.verteidigung)}
        <p class="klein"><b>Was dir an den anderen aufgefallen ist</b> (entscheide selbst, wen du beschuldigst):</p>
        <ul>${(h.plaedoyer?.anstoesse || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
    </details>`;
  }).join("");

  const belastet = (id) => g.beweise.filter((b) => (b.zeigt_auf || []).includes(id)).length;

  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(g.titel)} (Probefall 7)</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&family=Playfair+Display:wght@500&display=swap" rel="stylesheet">
<style>
:root{--oxblood:#4A101D;--wine:#8C3546;--champagne:#E9D5B9;--ivory:#F5EBDD;--espresso:#211715;--gold:#B18A55}
body{margin:0;background:var(--ivory);color:var(--espresso);font:19px/1.55 "Cormorant Garamond",Georgia,serif}
main{max-width:760px;margin:0 auto;padding:32px 16px 80px}
h1,h2,h3,h4{font-family:"Playfair Display",Georgia,serif;font-weight:500;color:var(--oxblood)}
h1{font-size:2.2em;margin:.2em 0}h2{border-top:1px solid var(--gold);padding-top:1em;margin-top:2em}h4{margin:1.2em 0 .3em}
.meta{font-size:.8em;color:var(--wine)}
details{background:#fff8ee;border:1px solid var(--champagne);border-radius:6px;margin:12px 0;padding:8px 14px}
details details{background:var(--ivory)}
summary{cursor:pointer;font-family:"Playfair Display",serif;color:var(--oxblood)}
summary small{color:var(--wine);font-family:"Cormorant Garamond",serif;font-size:.9em}
.seite{border-top:1px dashed var(--champagne);margin-top:10px}
.geheim{background:var(--oxblood);color:var(--ivory);padding:10px 14px;border-radius:4px}.geheim strong{font-family:"Playfair Display",serif;font-size:1.3em}.geheim p{margin:.4em 0 0}
.beweis{border-left:3px solid var(--gold);padding:2px 12px;margin:10px 0;background:#fff8ee}.etikett{display:block;font-size:.75em;letter-spacing:.08em;text-transform:uppercase;color:var(--wine)}
.auftakt{font-style:italic;color:var(--wine)}.dialog p{margin:6px 0}.skript{font-size:.92em}.ich{background:var(--champagne);padding:4px 8px;border-radius:4px}
.diskussion{background:var(--champagne);padding:8px 14px;border-radius:4px;margin:12px 0 24px}.diskussion ul{margin:.3em 0}
.klein{margin:.6em 0 .2em}
table{border-collapse:collapse;width:100%}td{border-bottom:1px solid var(--champagne);padding:6px 4px;vertical-align:top}td:last-child{text-align:right;white-space:nowrap}.summe td{font-weight:600;border-bottom:none}
.loesung{background:var(--espresso);color:var(--ivory)}.loesung summary,.loesung h4{color:var(--champagne)}
</style></head><body><main>
<p class="meta">Probefall 7 aus dem KI-Test · Modell ${esc(modell)} · ${verbrauch.aufrufe} Aufrufe, ${Math.round(verbrauch.sekunden / 60)} Minuten Rechenzeit, ${Math.round(verbrauch.neuronen)} Neuronen
${spoiler.length ? `<br>Spoiler-Prüfung meldet: ${esc(spoiler.join("; "))}` : "<br>Spoiler-Prüfung: nichts gefunden"}</p>
<h1>${esc(g.titel)}</h1>
<p><i>${esc(g.schauplatz)} · ${esc(g.anlass)}</i></p>
<h2>Einleitung zum Vorlesen</h2>${p(g.einleitung)}
<p><b>Das Opfer:</b> ${esc(g.opfer.name)}, ${esc(g.opfer.wer)}</p>
<h2>Die Figuren</h2><ul>${g.figuren.map((f) => `<li><b>${esc(f.name)}</b>, ${esc(f.beruf)}: ${esc(f.bezug)}</li>`).join("")}</ul>
<h2>Ablauf des Abends</h2><p class="klein">Geschätzt aus der Länge der Szenen. Die Essenszeit kommt dazu, die Diskussionen laufen beim Essen weiter.</p>
<table>${plan.join("")}</table>
<p class="klein">Der Täter erfährt es auf seiner Heftseite zu Beginn von Runde ${TAETER_RUNDE} (${RUNDEN[TAETER_RUNDE - 1].gang}), allein beim Umblättern.</p>
<h2>Das Skript</h2>${skript}
<h2>Die ${g.figuren.length} Rollenhefte</h2><p class="klein">Zum Aufklappen. Im echten Spiel sieht jede Person nur ihr eigenes Heft, Seite für Seite.</p>${hefteHtml}
<h2>Nur für den Erzähler</h2>
<details class="loesung"><summary>Lösung aufklappen</summary>
<h4>Täter</h4><p>${esc(fig[g.taeter]?.name)} · Motiv: ${esc(g.motiv)}</p>
<h4>Tathergang</h4><p>${esc(g.tat.zeit)}, ${esc(g.tat.ort)}, ${esc(g.tat.waffe)}. ${esc(g.tat.hergang)}</p>
<h4>Auflösung zum Vorlesen</h4>${p(g.aufloesung)}
<h4>Was wirklich geschah</h4><ul>${g.zeitleiste.map((z) => `<li><b>${esc(z.zeit)}</b> ${esc(z.was)}</li>`).join("")}</ul>
<h4>Wer was verbirgt</h4><ul>${g.figuren.map((f) => `<li><b>${esc(f.name)}:</b> ${esc(f.geheimnis)} Wahrheit: ${esc(f.wahrheit)} (Motiv: ${esc(f.motiv)}; belastet von ${belastet(f.id)} Beweisstücken)</li>`).join("")}</ul>
<h4>Die Beweisstücke</h4><ul>${g.beweise.map((b) => `<li>Runde ${b.runde}: <b>${esc(b.name)}</b>, gebracht von ${esc(fig[b.gebracht_von]?.name)}, belastet ${(b.zeigt_auf || []).map((i) => esc(fig[i]?.name)).join(", ")}${b.entscheidend ? ` · <b>entscheidend</b>, zusammen mit „${esc(bw[b.verbindet_mit]?.name)}“` : ""}</li>`).join("")}</ul>
</details>
${notizen.length ? `<h2>Prüfnotizen</h2><ul class="meta">${notizen.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
</main></body></html>`;
}
