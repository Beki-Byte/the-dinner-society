/* ==========================================================
   THE DINNER SOCIETY · Startseite
   - Scroll-Bühne: Szenen werden aus dem Scroll-Fortschritt berechnet
   - Navigation (Handy-Menü), Einblenden, Formular-Vorschau
   ========================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduceMotion.matches) root.classList.add("reduced");

  /* ---------- Hilfsfunktionen ---------- */
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  // Fortschritt zwischen zwei Punkten (0..1)
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------- Navigation ---------- */
  var nav = document.getElementById("nav");
  var toggle = nav.querySelector(".nav__toggle");
  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll(".nav__links a").forEach(function (a) {
    a.addEventListener("click", function () {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
  // Sprachumschalter: im Prototyp nur optisch
  var langButtons = nav.querySelectorAll(".lang button");
  langButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      langButtons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
    });
  });

  /* ---------- Formular-Vorschau ---------- */
  var form = document.getElementById("caseForm");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var note = form.querySelector(".formcard__note");
      note.textContent = "Im Prototyp geht es hier noch nicht weiter.";
    });
  }

  /* ---------- Einblenden beim Scrollen ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------- Titel in Buchstaben zerlegen ---------- */
  var title = document.querySelector("[data-split]");
  var letters = [];
  if (title) {
    title.setAttribute("aria-label", "The Dinner Society");
    title.querySelectorAll(".row").forEach(function (row) {
      var text = row.textContent;
      row.textContent = "";
      row.setAttribute("aria-hidden", "true");
      for (var i = 0; i < text.length; i++) {
        var s = document.createElement("span");
        s.className = "ch";
        s.textContent = text[i];
        row.appendChild(s);
        // Jede Letter treibt in eine eigene Richtung, wie Kerzenrauch
        letters.push({
          el: s,
          dx: (Math.random() - 0.5) * 2,
          dy: -0.4 - Math.random() * 0.9,
          rot: (Math.random() - 0.5) * 70,
          delay: Math.random() * 0.35
        });
      }
    });
  }

  if (reduceMotion.matches) return;

  /* ---------- Scroll-Bühne ---------- */
  var stage = document.getElementById("stage");
  if (!stage) return;
  function q(name) { return stage.querySelector('[data-el="' + name + '"]'); }
  var el = {
    red: q("red"), glow: q("glow"), manor: q("manor"), hero: q("hero"), orn: q("orn"), sub: q("sub"),
    candle: q("candle"), hint: q("hint"), env: q("env"), flap: q("flap"),
    invite: q("invite"), sealL: q("sealL"), sealR: q("sealR"), note: q("note"),
    finale: q("finale"), bar: q("bar")
  };
  var petals = Array.prototype.map.call(stage.querySelectorAll("[data-petal]"), function (p, i) {
    return { el: p, delay: i * 0.035, sway: 20 + Math.random() * 40, spin: 120 + Math.random() * 240 };
  });
  var infos = Array.prototype.slice.call(stage.querySelectorAll("[data-info]"));

  var vw = 0, vh = 0, narrow = false, ticking = false;
  function measure() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    narrow = vw < 700;
    update();
  }

  function update() {
    ticking = false;
    var rect = stage.getBoundingClientRect();
    var total = stage.offsetHeight - vh;
    var p = clamp(-rect.top / total, 0, 1);

    // Fortschrittslinie
    el.bar.style.transform = "scaleX(" + p + ")";

    // Szene 1: Hinweis, Untertitel und Ornament verschwinden zuerst
    el.hint.style.opacity = 1 - seg(p, 0, 0.04);
    var fadeSub = seg(p, 0.03, 0.14);
    el.sub.style.opacity = 1 - fadeSub;
    el.orn.style.opacity = 1 - fadeSub;
    el.sub.style.transform = "translateY(" + (-fadeSub * 30) + "px)";

    // Szene 2: Buchstaben lösen sich wie Rauch
    var t2 = seg(p, 0.06, 0.3);
    for (var i = 0; i < letters.length; i++) {
      var L = letters[i];
      var t = ease(seg(t2, L.delay * 0.6, L.delay * 0.6 + 0.65));
      var x = L.dx * t * vw * 0.22;
      var y = L.dy * t * vh * 0.45;
      L.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) rotate(" + (L.rot * t).toFixed(1) + "deg)";
      L.el.style.opacity = (1 - t * 1.05).toFixed(3);
      if (!narrow) L.el.style.filter = t > 0.02 ? "blur(" + (t * 7).toFixed(1) + "px)" : "";
    }

    var tCandle = seg(p, 0.12, 0.32);
    el.candle.style.transform = "translateY(" + (ease(tCandle) * 45) + "vh)";
    el.candle.style.opacity = 1 - seg(p, 0.2, 0.32);
    el.glow.style.opacity = 1 - seg(p, 0.14, 0.32) * 0.85;

    // Hintergrund wird von Espresso zu Oxblood
    var tFinale = seg(p, 0.84, 0.95);
    el.red.style.opacity = (seg(p, 0.16, 0.4) * 0.9 * (1 - tFinale * 0.4)).toFixed(3);

    // Szene 3: das Herrenhaus taucht im Hintergrund auf
    el.manor.style.opacity = (seg(p, 0.26, 0.42) * 0.8 * (1 - seg(p, 0.6, 0.76) * 0.45) * (1 - tFinale)).toFixed(3);

    // Szene 3: Umschlag kommt herein
    var t3 = ease(seg(p, 0.3, 0.46));
    var lift = narrow ? -ease(seg(p, 0.6, 0.7)) * 14 : 0;
    var zoom = 1 + easeInOut(tFinale) * 1.8;
    el.env.style.opacity = (Math.min(t3 * 1.2, 1) * (1 - tFinale)).toFixed(3);
    el.env.style.transform =
      "translate(-50%, calc(-40% + " + ((1 - t3) * 70 + lift) + "vh)) rotate(" + ((1 - t3) * -9).toFixed(2) + "deg) scale(" + zoom.toFixed(3) + ")";

    var tNoteIn = ease(seg(p, 0.38, 0.5));
    var tNoteOut = seg(p, 0.58, 0.66);
    el.note.style.opacity = (tNoteIn * (1 - tNoteOut)).toFixed(3);
    el.note.style.transform = "translateX(" + ((1 - tNoteIn) * 40) + "vw) translateY(" + (-tNoteOut * 6) + "vh) rotate(" + (5 - tNoteIn * 2) + "deg)";

    // Rosenblätter sinken langsam
    for (var k = 0; k < petals.length; k++) {
      var P = petals[k];
      var tp = seg(p, 0.34 + P.delay, 0.78 + P.delay);
      var visible = tp > 0 && tp < 1;
      P.el.style.opacity = visible ? (0.9 * Math.min(1, tp * 6, (1 - tp) * 6)).toFixed(3) : 0;
      P.el.style.transform = "translate(" + (Math.sin(tp * 6 + k) * P.sway).toFixed(1) + "px," + (tp * 112).toFixed(2) + "vh) rotate(" + (tp * P.spin).toFixed(1) + "deg)";
    }

    // Szene 4: Siegel bricht, Umschlag öffnet sich, Einladung gleitet heraus
    var t4 = ease(seg(p, 0.5, 0.58));
    var sealFade = 1 - seg(p, 0.53, 0.58);
    el.sealL.style.transform = "translate(" + (-16 * t4) + "px," + (12 * t4) + "px) rotate(" + (-28 * t4) + "deg)";
    el.sealR.style.transform = "translate(" + (16 * t4) + "px," + (16 * t4) + "px) rotate(" + (32 * t4) + "deg)";
    el.sealL.style.opacity = sealFade;
    el.sealR.style.opacity = sealFade;

    var t5 = easeInOut(seg(p, 0.55, 0.64));
    el.flap.style.transform = "rotateX(" + (t5 * 180) + "deg)";
    el.flap.style.zIndex = t5 > 0.5 ? 1 : 4;

    var t6 = ease(seg(p, 0.62, 0.74));
    el.invite.style.transform = "translateY(" + (-t6 * (narrow ? 48 : 60)) + "%)";
    // Die Karte ist erst zu sehen, wenn die Klappe offen ist
    el.invite.style.opacity = seg(p, 0.57, 0.61).toFixed(3);

    // Info-Karten schweben von den Seiten herein
    for (var j = 0; j < infos.length; j++) {
      var side = j === 1 ? 1 : -1;
      var ti = ease(seg(p, 0.64 + j * 0.04, 0.73 + j * 0.04));
      infos[j].style.opacity = (ti * (1 - tFinale)).toFixed(3);
      infos[j].style.transform = "translateX(" + ((1 - ti) * side * 50) + "vw) rotate(" + (side * (1 - ti) * 10 + side * -1.2) + "deg)";
    }

    // Szene 5: Zoom in die Einladung, dann das Finale
    el.finale.style.opacity = easeInOut(tFinale).toFixed(3);
    el.finale.classList.toggle("is-active", tFinale > 0.6);
    el.hero.style.visibility = t2 >= 1 ? "hidden" : "visible";
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", measure);
  measure();
})();
