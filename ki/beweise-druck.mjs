// Druckseite für die Beweisstücke: ein Stück pro A5-Blatt, nach Runden sortiert, jedes im Stil seiner Art.
// Unten an jedem Blatt ein Etikett zum Abschneiden für den Umschlag (Runde, Nummer, wer es bringt).
// Kein Hinweis darauf, welches Stück entscheidend ist: Das Blatt kann auch ein mitspielender Gastgeber sehen.
import { RUNDEN } from "./pipeline.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const absaetze = (s) => String(s || "").split(/\n+/).map((a) => a.trim()).filter(Boolean).map((a) => `<p>${esc(a)}</p>`).join("");
const zeilen = (s) => String(s || "").split(/\n+/).map((a) => a.trim()).filter(Boolean);

function blatt(b, s, fig) {
  const st = s?.art === "gegenstand" ? "gegenstand" : s?.stil || "notiz";
  const opt = (k, cls) => (s?.[k] ? `<div class="${cls}">${esc(s[k])}</div>` : "");
  const stempel = s?.vermerk && !["foto", "notiz", "karte"].includes(st) ? `<div class="stempel">${esc(s.vermerk)}</div>` : "";
  let inhalt;
  if (!s) inhalt = `<div class="karte-innen"><h2>${esc(b.name)}</h2>${absaetze(b.text)}</div>`;
  else if (st === "gegenstand") inhalt = `<div class="fund"><span class="fund-etikett">Fundstück</span><h2>${esc(b.name)}</h2>
      <p class="fundort">Gefunden: ${esc(b.fundort)}</p>${absaetze(s.beschreibung)}</div>`;
  else if (st === "telegramm") inhalt = `<div class="tg"><div class="tg-kopf"><b>TELEGRAMM</b><span>${esc(s.ort_datum)}</span></div>
      ${opt("kopf", "tg-von")}${opt("anrede", "tg-an")}<div class="tg-text">${zeilen(s.text).map((z) => `<p>${esc(z.toUpperCase())}</p>`).join("")}</div>${opt("unterschrift", "tg-unterschrift")}</div>`;
  else if (st === "zeitung") inhalt = `<div class="zt"><div class="zt-kopf">${esc(s.ort_datum || "")}</div><div class="zt-titel">${esc(s.kopf || b.name)}</div>
      <div class="zt-text">${absaetze(s.text)}</div></div>`;
  else if (st === "quittung" || st === "kontoauszug") inhalt = `<div class="qu">${opt("kopf", "qu-kopf")}${opt("ort_datum", "qu-datum")}
      <div class="qu-text">${zeilen(s.text).map((z) => { const m = z.match(/^(.*?)[\s.:]+(-?[\d.,]+\s*(DM|Mark|RM|€|Taler|Gulden)?)$/); return m ? `<div class="qu-zeile"><span>${esc(m[1])}</span><span>${esc(m[2])}</span></div>` : `<p>${esc(z)}</p>`; }).join("")}</div>
      ${opt("unterschrift", "qu-unterschrift")}${stempel}</div>`;
  else if (st === "foto") inhalt = `<div class="foto"><div class="foto-bild"><span>Hier ein altes Foto einkleben</span></div>${absaetze(s.text)}
      ${s.vermerk ? `<div class="foto-rueck"><small>Auf der Rückseite:</small><br>${esc(s.vermerk)}</div>` : ""}</div>`;
  else if (st === "testament" || st === "urkunde") inhalt = `<div class="ts">${st === "urkunde" ? `<div class="ts-titel ts-urkunde">${esc(s.kopf || b.name)}</div>` : `${opt("kopf", "ts-kopf")}<div class="ts-titel">Testament</div>`}
      ${opt("anrede", "ts-anrede")}<div class="ts-text">${absaetze(s.text)}</div>${opt("ort_datum", "ts-datum")}${opt("gruss", "ts-gruss")}${opt("unterschrift", "unterschrift")}${stempel}</div>`;
  else if (st === "notiz" || st === "karte") inhalt = `<div class="nz">${opt("kopf", "nz-kopf")}${opt("anrede", "nz-anrede")}<div class="nz-text">${absaetze(s.text)}</div>${opt("unterschrift", "nz-unterschrift")}${s.vermerk ? `<div class="nz-rand">${esc(s.vermerk)}</div>` : ""}</div>`;
  else inhalt = `<div class="br">${opt("kopf", "br-kopf")}${opt("ort_datum", "br-datum")}${opt("anrede", "br-anrede")}<div class="br-text">${absaetze(s.text)}</div>
      ${opt("gruss", "br-gruss")}${opt("unterschrift", "unterschrift")}${stempel}</div>`;

  const papier = st === "telegramm" ? "papier-gelb" : st === "zeitung" ? "papier-zeitung" : st === "gegenstand" ? "papier-karte" : "papier";
  return `<section class="blatt ${papier} stil-${st}"><div class="inhalt">${inhalt}</div>
    <div class="etikett"><span>Abschneiden und auf den Umschlag kleben</span>Runde ${b.runde} · ${esc(RUNDEN[b.runde - 1]?.gang)} · Beweisstück ${esc(b.id.replace("B", ""))}<br>Bringt: <b>${esc(fig[b.gebracht_von]?.name)}</b></div></section>`;
}

export function baueDruck({ gerippe: g, schriftstuecke = {} }) {
  const fig = Object.fromEntries(g.figuren.map((f) => [f.id, f]));
  const beweise = [...g.beweise].sort((a, b) => a.runde - b.runde || Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const basteln = beweise.filter((b) => schriftstuecke[b.id]?.basteln).map((b) => `<li><b>${esc(b.name)}</b> (Runde ${b.runde}): ${esc(schriftstuecke[b.id].basteln)}</li>`).join("");
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Beweisstücke zum Drucken: ${esc(g.titel)}</title>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500&family=Cormorant+Garamond:ital,wght@0,500;1,500&family=IM+Fell+English:ital@0;1&family=Old+Standard+TT:wght@400;700&family=Playfair+Display:wght@600;800&family=Special+Elite&family=UnifrakturMaguntia&display=swap" rel="stylesheet">
<style>
:root{--oxblood:#4A101D;--wine:#8C3546;--champagne:#E9D5B9;--ivory:#F5EBDD;--espresso:#211715;--gold:#B18A55;--tinte:#1f2a44}
*{box-sizing:border-box}
body{margin:0;background:#3a2a26;color:var(--espresso);font:17px/1.5 "Cormorant Garamond",Georgia,serif}
.vorspann{max-width:148mm;margin:24px auto;padding:20px 22px;background:var(--ivory);border-radius:4px}
.vorspann h1{font-family:"Playfair Display",serif;color:var(--oxblood);font-size:1.5em;margin:0 0 .4em}
.vorspann button{font:600 15px "Cormorant Garamond",serif;background:var(--oxblood);color:var(--ivory);border:0;border-radius:3px;padding:10px 18px;cursor:pointer}
.warnung{border-left:3px solid var(--wine);padding-left:10px}
.blatt{width:148mm;min-height:210mm;margin:24px auto;position:relative;padding:16mm 14mm 30mm;box-shadow:0 6px 24px rgba(0,0,0,.45);overflow:hidden;break-after:page;page-break-after:always}
.papier{background-color:#efe2c8;background-image:radial-gradient(ellipse at 20% 15%,rgba(255,250,235,.7),transparent 55%),radial-gradient(circle at 85% 80%,rgba(140,95,40,.18),transparent 30%),radial-gradient(circle at 10% 90%,rgba(120,80,30,.12),transparent 25%)}
.papier-gelb{background-color:#e9d9a8;background-image:radial-gradient(ellipse at 30% 20%,rgba(255,248,220,.6),transparent 60%)}
.papier-zeitung{background-color:#e6e0d2;background-image:radial-gradient(ellipse at 70% 30%,rgba(255,255,255,.4),transparent 60%)}
.papier-karte{background:var(--ivory)}
.inhalt{position:relative;z-index:1}
p{margin:0 0 .7em}
.unterschrift{font-family:Caveat,cursive;font-size:2em;color:var(--tinte);margin-top:.4em;transform:rotate(-3deg);display:inline-block}
.stempel{position:absolute;right:4mm;bottom:-18mm;transform:rotate(-14deg);border:3px double rgba(140,53,70,.75);color:rgba(140,53,70,.8);border-radius:50%;width:38mm;height:38mm;display:flex;align-items:center;justify-content:center;text-align:center;padding:5mm;font:700 11px/1.2 "Special Elite",monospace;text-transform:uppercase;letter-spacing:.05em}
/* Brief */
.br{font-family:Caveat,cursive;font-size:22px;line-height:1.35;color:var(--tinte)}
.br-kopf{font:600 15px/1.3 "Playfair Display",serif;color:var(--espresso);text-align:center;letter-spacing:.08em;text-transform:uppercase;border-bottom:1px solid rgba(33,23,21,.4);padding-bottom:3mm;margin-bottom:6mm}
.br-datum{text-align:right;margin-bottom:5mm}.br-anrede{margin-bottom:3mm}.br-gruss{margin-top:5mm}
/* Testament */
.ts{font:17px/1.55 "IM Fell English",serif}
.ts-kopf{text-align:center;font-style:italic;font-size:.9em}
.ts-titel{font-family:UnifrakturMaguntia,serif;font-size:44px;text-align:center;color:var(--oxblood);margin:4mm 0 6mm}
.ts-urkunde{font-family:"Playfair Display",serif;font-size:24px;letter-spacing:.06em;text-transform:uppercase;border-top:2px solid var(--oxblood);border-bottom:2px solid var(--oxblood);padding:3mm 0}
.ts-anrede{text-align:center;font-style:italic;margin-bottom:4mm}.ts-datum{margin-top:6mm}.ts-gruss{font-style:italic}
/* Telegramm */
.tg{font-family:"Special Elite",monospace;font-size:15px}
.tg-kopf{display:flex;justify-content:space-between;align-items:baseline;border:2px solid var(--espresso);padding:3mm 4mm;margin-bottom:5mm}.tg-kopf b{font-size:24px;letter-spacing:.3em}
.tg-von,.tg-an{font-size:13px;margin-bottom:2mm}
.tg-text p{background:rgba(255,255,255,.55);padding:1.5mm 3mm;margin:0 0 2mm;letter-spacing:.04em}
.tg-unterschrift{margin-top:5mm;text-align:right}
/* Zeitung */
.zt{font:14.5px/1.45 "Old Standard TT",serif}
.zt-kopf{border-top:3px double #222;border-bottom:1px solid #222;font-size:11px;text-transform:uppercase;letter-spacing:.12em;padding:1mm 0;margin-bottom:4mm}
.zt-titel{font:800 26px/1.1 "Playfair Display",serif;margin-bottom:5mm}
.zt-text{column-count:2;column-gap:6mm;text-align:justify;hyphens:auto}
/* Quittung */
.qu{font:15px/1.5 "Special Elite",monospace;background:rgba(255,255,255,.35);padding:6mm;border:1px dashed rgba(33,23,21,.4)}
.qu-kopf{font-size:18px;text-align:center;text-transform:uppercase;border-bottom:1px solid #444;margin-bottom:3mm;padding-bottom:2mm}
.qu-datum{text-align:right;font-size:13px;margin-bottom:3mm}
.qu-zeile{display:flex;justify-content:space-between;gap:4mm;border-bottom:1px dotted #888;padding:1mm 0}.qu-zeile span:last-child{white-space:nowrap}
.qu-unterschrift{font-family:Caveat,cursive;font-size:24px;color:var(--tinte);margin-top:6mm}
/* Notiz und Karte */
.nz{font-family:Caveat,cursive;font-size:25px;line-height:1.3;color:var(--tinte);background:#fbf3dc;padding:8mm;transform:rotate(-1.5deg);box-shadow:0 2px 6px rgba(0,0,0,.2);margin-top:10mm}
.nz-kopf{font:600 13px "Playfair Display",serif;color:var(--espresso);text-transform:uppercase;letter-spacing:.1em;margin-bottom:3mm}
.nz-unterschrift{text-align:right}.nz-rand{font-size:20px;color:var(--wine);margin-top:4mm;transform:rotate(2deg)}
/* Foto */
.foto-bild{aspect-ratio:4/3;background:#cfc6b6;border:6mm solid #faf6ee;box-shadow:0 3px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;margin-bottom:6mm;transform:rotate(1.5deg)}
.foto-bild span{font:italic 14px "Cormorant Garamond",serif;color:#6d6458}
.foto{font-style:italic}.foto-rueck{font-family:Caveat,cursive;font-style:normal;font-size:23px;color:var(--tinte);border-top:1px dashed #999;padding-top:3mm;margin-top:4mm}
/* Fundkarte */
.fund{border:1px solid var(--gold);outline:1px solid var(--gold);outline-offset:3px;padding:10mm 9mm;margin-top:14mm;text-align:center}
.fund-etikett{font:600 11px "Playfair Display",serif;letter-spacing:.3em;text-transform:uppercase;color:var(--wine)}
.fund h2{font:600 26px "Playfair Display",serif;color:var(--oxblood);margin:3mm 0}
.fundort{font-style:italic;color:var(--wine)}
.karte-innen h2{font-family:"Playfair Display",serif;color:var(--oxblood)}
/* Etikett */
.etikett{position:absolute;left:0;right:0;bottom:0;border-top:1px dashed rgba(33,23,21,.6);padding:3mm 14mm 4mm;font:13px/1.35 "Cormorant Garamond",serif;background:rgba(255,255,255,.35)}
.etikett span{display:block;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#7a6a5a}
@page{size:A5;margin:0}
@media print{
  body{background:none}.vorspann{display:none}
  .blatt{margin:0;box-shadow:none;width:148mm;height:210mm;min-height:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
@media (max-width:600px){.blatt,.vorspann{width:auto;margin:16px}.blatt{padding:10mm 8mm 30mm;min-height:150mm}.zt-text{column-count:1}}
</style></head><body>
<div class="vorspann">
  <h1>Beweisstücke zum Drucken</h1>
  <p>${esc(g.titel)}: ${beweise.length} Stücke, eins pro A5-Blatt, nach Runden sortiert. Im Druckdialog <b>A5</b> und <b>Hintergrundgrafiken</b> einschalten. Wer nur A4 hat: „2 Seiten pro Blatt“ wählen.</p>
  <p class="warnung">Wer mitspielt, sollte die Blätter nicht lesen. Am besten druckt und verpackt die Person, die den Erzähler macht. Jedes Etikett unten sagt, in welchen Umschlag das Stück kommt und wer es am Tisch auf den Tisch legt.</p>
  ${basteln ? `<details><summary>Tipps zum Nachbauen und Altern (nur für den Erzähler)</summary><ul>${basteln}</ul></details>` : ""}
  <p><button onclick="window.print()">Drucken</button></p>
</div>
${beweise.map((b) => blatt(b, schriftstuecke[b.id], fig)).join("\n")}
</body></html>`;
}
