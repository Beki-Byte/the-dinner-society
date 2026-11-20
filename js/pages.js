/* ==========================================================
   THE DINNER SOCIETY · Nebenseiten
   - Navigation (Handy-Menü)
   - 404: Kerzenlicht folgt Finger/Maus, Titel steigt aus Rauch
   - Warteseite: Feder schreibt, Link kopieren/teilen,
     E-Mail-Benachrichtigung, Zustände der Fallakte
   ========================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) root.classList.add("reduced");

  /* ---------- Navigation ---------- */
  var nav = document.getElementById("nav");
  if (nav) {
    var toggle = nav.querySelector(".nav__toggle");
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  if (document.body.classList.contains("seite-404")) seite404();
  if (document.body.classList.contains("seite-warten")) seiteWarten();

  /* ========================================================
     404
     ======================================================== */
  function seite404() {
    var raum = document.getElementById("raum");

    // Geheimer Fall-Link, den es nicht gibt: anderer Text.
    // Im Prototyp auch mit ?akte zum Ansehen.
    if (/^\/fall\//.test(location.pathname) || /[?&]akte\b/.test(location.search) || location.hash === "#akte") {
      document.querySelectorAll("[data-text-akte]").forEach(function (el) {
        el.textContent = el.getAttribute("data-text-akte");
      });
      document.title = "Keine Akte · The Dinner Society";
    }

    // Titel in Buchstaben zerlegen (Wörter bleiben zusammen)
    var titel = raum.querySelector("[data-rauch]");
    if (titel && !reduced) {
      var text = titel.textContent, i = 0;
      titel.setAttribute("aria-label", text);
      titel.textContent = "";
      text.split(" ").forEach(function (wort, w) {
        var ws = document.createElement("span");
        ws.className = "wort";
        ws.setAttribute("aria-hidden", "true");
        Array.prototype.forEach.call(wort, function (c) {
          var s = document.createElement("span");
          s.className = "ch";
          s.style.setProperty("--i", i++);
          s.textContent = c;
          ws.appendChild(s);
        });
        titel.appendChild(ws);
        if (w < text.split(" ").length - 1) titel.appendChild(document.createTextNode(" "));
      });
    }

    if (reduced) return;

    // Lichtkreis: folgt dem Finger träge. Ohne Berührung wandert er von selbst.
    var ziel = { x: 0, y: 0 }, pos = { x: 0, y: 0 };
    var zuletzt = -1e9, start = performance.now();

    function setzeStart() {
      var r = raum.getBoundingClientRect();
      pos.x = ziel.x = r.width * 0.5;
      pos.y = ziel.y = r.height * 0.4;
    }
    setzeStart();

    function folgen(e) {
      var r = raum.getBoundingClientRect();
      ziel.x = e.clientX - r.left;
      ziel.y = e.clientY - r.top;
      zuletzt = performance.now();
    }
    raum.addEventListener("pointermove", folgen, { passive: true });
    raum.addEventListener("pointerdown", folgen, { passive: true });

    function schritt(now) {
      // nach 4 Sekunden ohne Bewegung: langsam durch den Raum wandern
      if (now - zuletzt > 4000) {
        var r = raum.getBoundingClientRect(), t = (now - start) / 1000;
        ziel.x = r.width * (0.5 + 0.36 * Math.sin(t * 0.23) * Math.cos(t * 0.11));
        ziel.y = r.height * (0.48 + 0.3 * Math.sin(t * 0.17 + 1.3));
      }
      pos.x += (ziel.x - pos.x) * 0.08;
      pos.y += (ziel.y - pos.y) * 0.08;
      raum.style.setProperty("--x", pos.x.toFixed(1) + "px");
      raum.style.setProperty("--y", pos.y.toFixed(1) + "px");
      requestAnimationFrame(schritt);
    }
    requestAnimationFrame(schritt);
  }

  /* ========================================================
     Warteseite
     ======================================================== */
  function seiteWarten() {
    // Später false: dann fragt die Seite selbst beim Server nach.
    var PROTOTYP = true;
    var ABFRAGE_MS = 60000;

    var body = document.body;
    var brief = document.getElementById("brief");
    var zeilen = Array.prototype.slice.call(brief.querySelectorAll(".zeile"));
    var titel = document.getElementById("titel");
    var einleitung = document.getElementById("einleitung");
    var standText = document.getElementById("standText");
    var zumFall = document.getElementById("zumFall");
    var rauch = document.querySelector(".rauchfaden");

    var TEXTE = {
      warteschlange: {
        titel: "Dein Fall wird geschrieben.",
        text: "Wir haben deine Angaben erhalten. Jetzt setzt sich jemand mit Tinte und viel Zeit an deinen Fall, und das dauert meistens bis zu einem Tag. Du musst nicht auf dieser Seite bleiben."
      },
      schreiben: {
        titel: "Dein Fall wird geschrieben.",
        text: "Gerade entstehen die Rollen, die Spuren und alles, was deine Gäste besser nicht zu früh erfahren. Du musst nicht auf dieser Seite bleiben, dein Link zeigt dir jederzeit den Stand."
      },
      fertig: {
        titel: "Dein Fall ist fertig.",
        text: "Der Brief ist versiegelt. Im Gastgeber-Bereich findest du die Links für den Erzähler und für jeden Gast. Die Auflösung bleibt dort verschlossen, auch für dich."
      },
      fehler: {
        titel: "Die Tinte ist ausgelaufen.",
        text: "Beim Schreiben ist uns die Tinte ausgelaufen. Wir versuchen es automatisch noch einmal, dein Link bleibt gültig."
      }
    };

    function standSatz(z, vorDir) {
      if (z === "schreiben") return "Gerade wird an deinem Fall geschrieben.";
      if (z === "fertig") return "Versiegelt und bereit für deinen Abend.";
      if (z === "fehler") return "Ein neuer Versuch folgt von selbst.";
      if (vorDir <= 0) return "Dein Fall ist als Nächstes dran.";
      if (vorDir === 1) return "Vor dir wartet noch ein Fall.";
      return "Vor dir warten noch " + vorDir + " Fälle.";
    }

    /* ---------- Die Feder schreibt ---------- */
    var lauf = 0;          // erhöht sich bei jedem Neustart, alte Schleifen beenden sich
    var tempo = 1;         // 1 = ruhig, kleiner = schneller

    function zeigeAlles() {
      zeilen.forEach(function (z) {
        var t = z.querySelector(".tinte");
        t.getAnimations().forEach(function (a) { a.cancel(); });
        t.style.clipPath = "none";
        t.style.opacity = "1";
        z.querySelector(".feder").style.opacity = "0";
      });
    }

    function schreibeZeile(z, dauer) {
      var tinte = z.querySelector(".tinte"), feder = z.querySelector(".feder");
      var breite = tinte.offsetWidth;
      tinte.style.clipPath = "";
      tinte.style.opacity = "1";
      var opt = { duration: dauer, easing: "cubic-bezier(.45,.05,.55,.95)", fill: "forwards" };
      var a = tinte.animate([{ clipPath: "inset(-20% 100% -20% 0)" }, { clipPath: "inset(-20% 0% -20% 0)" }], opt);
      feder.animate([
        { opacity: 0, transform: "translateX(0) rotate(8deg)" },
        { opacity: 1, transform: "translateX(" + breite * 0.05 + "px) rotate(4deg)", offset: 0.05 },
        { opacity: 1, transform: "translateX(" + breite * 0.5 + "px) rotate(10deg)", offset: 0.5 },
        { opacity: 1, transform: "translateX(" + breite * 0.95 + "px) rotate(6deg)", offset: 0.95 },
        { opacity: 0, transform: "translateX(" + breite + "px) rotate(14deg) translateY(-14px)" }
      ], opt);
      return a.finished;
    }

    function warte(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

    function schreibSchleife() {
      var meinLauf = ++lauf;
      zeigeAlles();
      zeilen.forEach(function (z) { z.querySelector(".tinte").style.clipPath = "inset(-20% 100% -20% 0)"; });
      function runde() {
        if (meinLauf !== lauf) return;
        var kette = Promise.resolve();
        zeilen.forEach(function (z, i) {
          kette = kette.then(function () {
            if (meinLauf !== lauf) return;
            var dauer = (i === 0 ? 4000 : 3400) * tempo;
            return schreibeZeile(z, dauer).then(function () { return warte(350 * tempo); });
          });
        });
        kette
          .then(function () { return meinLauf === lauf && warte(3000); })
          .then(function () {
            if (meinLauf !== lauf) return;
            // Tinte verblasst, dann von vorn
            var fade = zeilen.map(function (z) {
              return z.querySelector(".tinte").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1400, fill: "forwards" }).finished;
            });
            return Promise.all(fade);
          })
          .then(function () {
            if (meinLauf !== lauf) return;
            zeilen.forEach(function (z) {
              var t = z.querySelector(".tinte");
              t.getAnimations().forEach(function (a) { a.cancel(); });
              t.style.clipPath = "inset(-20% 100% -20% 0)";
            });
            return warte(500).then(runde);
          })
          .catch(function () { /* Animation abgebrochen: neuer Zustand übernimmt */ });
      }
      runde();
    }

    function stoppeFeder() { lauf++; }

    /* Gelegentlicher Rauchfaden über der Kerze */
    function rauchPlanen() {
      if (reduced || !rauch) return;
      setTimeout(function () {
        rauch.classList.remove("ist-sichtbar");
        void rauch.offsetWidth;
        rauch.classList.add("ist-sichtbar");
        rauchPlanen();
      }, 20000 + Math.random() * 10000);
    }

    /* ---------- Zustände ---------- */
    var aktuell = null;

    function setzeZustand(z, daten, mitAnimation) {
      daten = daten || {};
      if (!TEXTE[z]) return;
      var vorher = aktuell;
      aktuell = z;
      body.setAttribute("data-zustand", z);
      titel.textContent = TEXTE[z].titel;
      einleitung.textContent = TEXTE[z].text;
      standText.textContent = standSatz(z, daten.vorDir == null ? 2 : daten.vorDir);
      zumFall.hidden = z !== "fertig";
      if (daten.fallUrl) zumFall.href = daten.fallUrl;
      document.title = TEXTE[z].titel.replace(/\.$/, "") + " · The Dinner Society";

      brief.classList.remove("ist-versiegelt", "hat-klecks", "ohne-animation");
      void brief.offsetWidth;
      if (reduced || mitAnimation === false) brief.classList.add("ohne-animation");

      if (z === "fertig") {
        stoppeFeder();
        zeigeAlles();
        brief.classList.add("ist-versiegelt");
      } else if (z === "fehler") {
        stoppeFeder();
        zeigeAlles();
        brief.classList.add("hat-klecks");
      } else {
        tempo = z === "schreiben" ? 0.65 : 1;
        if (reduced) { stoppeFeder(); zeigeAlles(); }
        else if (vorher !== "warteschlange" && vorher !== "schreiben") schreibSchleife();
      }
    }

    // Echter Betrieb: Stand beim Server erfragen (Schnittstelle kommt mit dem Backend)
    function abfragen() {
      if (document.visibilityState === "hidden") return;
      var id = location.pathname.split("/").filter(Boolean).pop();
      fetch("/api/fall/" + encodeURIComponent(id) + "/stand", { headers: { Accept: "application/json" } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.zustand && d.zustand !== aktuell) setzeZustand(d.zustand, d, true); })
        .catch(function () {});
    }

    /* ---------- Link kopieren und teilen ---------- */
    var feld = document.getElementById("geheimLink");
    if (!PROTOTYP) feld.value = location.origin + location.pathname;
    var kopieren = document.getElementById("kopieren");
    kopieren.addEventListener("click", function () {
      function ok() {
        kopieren.textContent = "Kopiert";
        setTimeout(function () { kopieren.textContent = "Link kopieren"; }, 2200);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(feld.value).then(ok, alt);
      } else alt();
      function alt() {
        feld.focus(); feld.select();
        try { document.execCommand("copy"); ok(); } catch (e) { /* Feld ist markiert, Nutzer kann selbst kopieren */ }
      }
    });
    feld.addEventListener("focus", function () { feld.select(); });

    var teilen = document.getElementById("teilen");
    if (navigator.share) {
      teilen.hidden = false;
      teilen.addEventListener("click", function () {
        navigator.share({ title: "Mein Fall bei The Dinner Society", url: feld.value }).catch(function () {});
      });
    }

    /* ---------- E-Mail-Benachrichtigung ---------- */
    var form = document.getElementById("mailForm");
    var mail = document.getElementById("mail");
    var fehler = document.getElementById("mailFehler");
    var mailOk = document.getElementById("mailOk");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var adr = mail.value.trim();
      if (!adr || !mail.checkValidity()) {
        fehler.textContent = "Diese Adresse sieht noch nicht ganz richtig aus.";
        mail.focus();
        return;
      }
      fehler.textContent = "";
      // Echter Betrieb: POST /api/fall/<id>/benachrichtigung
      document.getElementById("mailAdresse").textContent = adr;
      form.hidden = true;
      mailOk.hidden = false;
    });
    document.getElementById("mailAendern").addEventListener("click", function () {
      mailOk.hidden = true;
      form.hidden = false;
      mail.focus();
    });

    /* ---------- Start ---------- */
    var start = (location.search.match(/[?&]zustand=(\w+)/) || [])[1];
    setzeZustand(TEXTE[start] ? start : "warteschlange", null, true);
    rauchPlanen();

    if (PROTOTYP) {
      var knoepfe = document.querySelectorAll(".umschalter button");
      function markiere(z) {
        knoepfe.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-zustand") === z)); });
      }
      markiere(aktuell);
      knoepfe.forEach(function (b) {
        b.addEventListener("click", function () {
          var z = b.getAttribute("data-zustand");
          setzeZustand(z, { vorDir: 2 }, true);
          markiere(z);
        });
      });
    } else {
      document.querySelectorAll(".umschalter, .proto-badge").forEach(function (el) { el.remove(); });
      setInterval(abfragen, ABFRAGE_MS);
    }
  }
})();
