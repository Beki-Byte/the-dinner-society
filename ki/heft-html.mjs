// Macht aus einem erzeugten Probefall eine lesbare HTML-Seite zum Durchsehen.
// Nur für den KI-Test: Hier steht alles auf einer Seite, auch die Lösung (ganz unten, eingeklappt).
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const p = (s) => `<p>${esc(s)}</p>`;

export function baueHtml({ modell, verbrauch, gerippe: g, hefte, dialog, spoiler }) {
  const fig = Object.fromEntries(g.figuren.map((f) => [f.id, f]));
  const beweisHtml = (b) => `<div class="beweis"><b>${esc(b.name)}</b>${b.fundort ? ` <small>(${esc(b.fundort)})</small>` : ""}${p(b.text)}</div>`;
  const hefteHtml = g.figuren.map((f) => {
    const h = hefte[f.id];
    return `<details class="heft"><summary>Rollenheft: ${esc(f.name)} <small>${esc(f.beruf)}</small></summary>
      <section class="seite"><h4>Innenseite</h4>${p(h.innenseite)}
        <p><b>Bezug zum Opfer:</b> ${esc(f.bezug)}</p>
        <p><b>Kostüm einfach:</b> ${esc(f.kostuem?.einfach)}<br><b>Kostüm aufwändig:</b> ${esc(f.kostuem?.aufwendig)}</p></section>
      ${h.runden.map((r) => `<section class="seite"><h4>Seite Runde ${r.nr}</h4>
        ${r.du_bist_es ? `<div class="geheim"><strong>${esc(r.du_bist_es.match(/^Du bist (der Mörder|die Mörderin)\./)?.[0] || "Du bist der Mörder.")}</strong><p>${esc(r.du_bist_es.replace(/^Du bist (der Mörder|die Mörderin)\.\s*/, ""))}</p></div>` : ""}
        ${p(r.wissen)}
        <p><b>Das Skript dieser Runde</b> (deine Zeilen sind markiert):</p>
        <div class="dialog skript">${dialog[r.nr - 1].zeilen.map((z) => `<p${z.figur === f.id ? ' class="ich"' : ""}><b>${z.figur === f.id ? "DU" : esc(z.name)}:</b> ${esc(z.text)}</p>${z.beweis ? beweisHtml(z.beweis) : ""}`).join("")}</div>
        <p><b>Fragen für die freie Diskussion:</b></p><ul>${(r.fragen || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
        <p><b>Das gibst du zu:</b> ${esc(r.zugeben)}<br><b>Das verschweigst du:</b> ${esc(r.verschweigen)}</p></section>`).join("")}
    </details>`;
  }).join("");

  const ablauf = dialog.map((r) => `<h3>Runde ${r.nr}: ${r.gang}</h3>
    <div class="dialog">${r.zeilen.map((z) => `<p><b>${esc(z.name)}:</b> ${esc(z.text)}</p>${z.beweis ? beweisHtml(z.beweis) : ""}`).join("")}</div>
    <p class="hinweis">Danach freie Diskussion, bis der nächste Gang kommt.</p>`).join("");

  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(g.titel)} (Probefall)</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&family=Playfair+Display:wght@500&display=swap" rel="stylesheet">
<style>
:root{--oxblood:#4A101D;--wine:#8C3546;--champagne:#E9D5B9;--ivory:#F5EBDD;--espresso:#211715;--gold:#B18A55}
body{margin:0;background:var(--ivory);color:var(--espresso);font:19px/1.55 "Cormorant Garamond",Georgia,serif}
main{max-width:760px;margin:0 auto;padding:32px 16px 80px}
h1,h2,h3,h4{font-family:"Playfair Display",Georgia,serif;font-weight:500;color:var(--oxblood)}
h1{font-size:2.2em;margin:.2em 0}h2{border-top:1px solid var(--gold);padding-top:1em;margin-top:2em}
.meta{font-size:.8em;color:var(--wine)}
details{background:#fff8ee;border:1px solid var(--champagne);border-radius:6px;margin:12px 0;padding:8px 14px}
summary{cursor:pointer;font-family:"Playfair Display",serif;color:var(--oxblood)}
summary small{color:var(--wine);font-family:"Cormorant Garamond",serif;font-size:.9em}
.seite{border-top:1px dashed var(--champagne);margin-top:10px}
.geheim{background:var(--oxblood);color:var(--ivory);padding:10px 14px;border-radius:4px}.geheim strong{font-family:"Playfair Display",serif;font-size:1.3em;letter-spacing:.02em}.geheim p{margin:.4em 0 0}
.beweis{border-left:3px solid var(--gold);padding:2px 12px;margin:10px 0;background:#fff8ee}
.hinweis{font-style:italic}.dialog p{margin:6px 0}.skript{font-size:.92em}.skript .ich{background:var(--champagne);padding:4px 8px;border-radius:4px}
.loesung{background:var(--espresso);color:var(--ivory)}.loesung summary,.loesung h4{color:var(--champagne)}
</style></head><body><main>
<p class="meta">Probefall aus dem KI-Test · Modell ${esc(modell)} · ${verbrauch.aufrufe} Aufrufe, ${Math.round(verbrauch.sekunden)} Sekunden
${spoiler.length ? `<br>Spoiler-Prüfung meldet: ${esc(spoiler.join("; "))}` : "<br>Spoiler-Prüfung: nichts gefunden"}</p>
<h1>${esc(g.titel)}</h1>
<p><i>${esc(g.schauplatz)} · ${esc(g.anlass)}</i></p>
<h2>Einleitung zum Vorlesen</h2>${p(g.einleitung)}
<p><b>Das Opfer:</b> ${esc(g.opfer.name)}, ${esc(g.opfer.wer)}</p>
<h2>Die Figuren</h2><ul>${g.figuren.map((f) => `<li><b>${esc(f.name)}</b>, ${esc(f.beruf)}: ${esc(f.bezug)}</li>`).join("")}</ul>
<h2>Das Tischgespräch</h2>${ablauf}
<h2>Die sechs Rollenhefte</h2><p class="hinweis">Zum Aufklappen. Im echten Spiel sieht jede Person nur ihr eigenes Heft, Seite für Seite.</p>${hefteHtml}
<h2>Nur für den Erzähler</h2>
<details class="loesung"><summary>Lösung aufklappen</summary>
<h4>Täter</h4><p>${esc(fig[g.taeter]?.name)} · Motiv: ${esc(g.motiv)}</p>
<h4>Tathergang</h4><p>${esc(g.tat.zeit)}, ${esc(g.tat.ort)}, ${esc(g.tat.waffe)}. ${esc(g.tat.hergang)}</p>
<h4>Auflösung</h4>${p(g.aufloesung)}
<h4>Wer was verbirgt</h4><ul>${g.figuren.map((f) => `<li><b>${esc(f.name)}:</b> ${esc(f.geheimnis)} (Motiv: ${esc(f.motiv)})</li>`).join("")}</ul>
</details>
</main></body></html>`;
}
