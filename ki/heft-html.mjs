// Macht aus einem erzeugten Probefall eine lesbare HTML-Seite zum Durchsehen.
// Nur für den KI-Test: Hier steht alles auf einer Seite, auch die Lösung (ganz unten, eingeklappt).
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const p = (s) => `<p>${esc(s)}</p>`;

export function baueHtml({ modell, verbrauch, gerippe: g, hefte, dialog, spoiler }) {
  const fig = Object.fromEntries(g.figuren.map((f) => [f.id, f]));
  const hefteHtml = g.figuren.map((f) => {
    const h = hefte[f.id];
    return `<details class="heft"><summary>Rollenheft: ${esc(f.name)} <small>${esc(f.beruf)}</small></summary>
      <section class="seite"><h4>Innenseite</h4>${p(h.innenseite)}
        <p><b>Bezug zum Opfer:</b> ${esc(f.bezug)}</p>
        <p><b>Kostüm einfach:</b> ${esc(f.kostuem?.einfach)}<br><b>Kostüm aufwändig:</b> ${esc(f.kostuem?.aufwendig)}</p></section>
      ${h.runden.map((r) => `<section class="seite"><h4>Seite Runde ${r.nr}</h4>
        ${r.du_bist_es ? `<p class="geheim">${esc(r.du_bist_es)}</p>` : ""}
        ${p(r.wissen)}
        <p><b>Deine Sätze:</b></p><ol>${r.saetze.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
        ${r.beweis_satz ? `<p><b>Dein Beweisstück:</b> ${esc(r.beweis_satz)}</p>` : ""}
        <p><b>Fragen an die anderen:</b></p><ul>${(r.fragen || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
        <p><b>Das gibst du zu:</b> ${esc(r.zugeben)}<br><b>Das verschweigst du:</b> ${esc(r.verschweigen)}</p></section>`).join("")}
    </details>`;
  }).join("");

  const ablauf = dialog.map((r) => `<h3>Runde ${r.nr}: ${r.gang}</h3>
    <ol class="dialog">${r.zeilen.map((z) => `<li><b>${esc(z.name)}:</b> ${esc(z.text)}</li>`).join("")}</ol>
    <p class="hinweis">Dann kommen neue Beweisstücke auf den Tisch, danach freie Diskussion:</p>
    ${r.beweise.map((b) => `<div class="beweis">${b.bringer ? `<p><b>${esc(b.bringer)}</b> legt etwas auf den Tisch${b.satz ? `: „${esc(b.satz)}“` : "."}</p>` : ""}<b>${esc(b.name)}</b>${b.fundort ? ` <small>(${esc(b.fundort)})</small>` : ""}${p(b.text)}</div>`).join("")}`).join("");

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
.geheim{background:var(--oxblood);color:var(--ivory);padding:10px 14px;border-radius:4px}
.beweis{border-left:3px solid var(--gold);padding:2px 12px;margin:10px 0;background:#fff8ee}
.hinweis{font-style:italic}.dialog li{margin:4px 0}
.loesung{background:var(--espresso);color:var(--ivory)}.loesung summary,.loesung h4{color:var(--champagne)}
</style></head><body><main>
<p class="meta">Probefall aus dem KI-Test · Modell ${esc(modell)} · ${verbrauch.aufrufe} Aufrufe, ${Math.round(verbrauch.sekunden)} Sekunden
${spoiler.length ? `<br>Spoiler-Prüfung meldet: ${esc(spoiler.join("; "))}` : "<br>Spoiler-Prüfung: nichts gefunden"}</p>
<h1>${esc(g.titel)}</h1>
<p><i>${esc(g.schauplatz)} · ${esc(g.anlass)}</i></p>
<h2>Einleitung zum Vorlesen</h2>${p(g.einleitung)}
<p><b>Das Opfer:</b> ${esc(g.opfer.name)}, ${esc(g.opfer.wer)}</p>
<h2>Die Figuren</h2><ul>${g.figuren.map((f) => `<li><b>${esc(f.name)}</b>, ${esc(f.beruf)}: ${esc(f.bezug)}</li>`).join("")}</ul>
<h2>Ablauf mit Sprechreihenfolge</h2>${ablauf}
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
