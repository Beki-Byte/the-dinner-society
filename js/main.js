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
  // Eigenes Thema: das Textfeld erscheint nur, wenn es gewählt ist
  var themeSel = document.getElementById("theme"), themeField = document.getElementById("themeCustomField");
  if (themeSel && themeField) {
    themeSel.addEventListener("change", function () {
      var on = themeSel.value === "custom";
      themeField.hidden = !on;
      if (on) document.getElementById("themeCustom").focus();
    });
  }

  var form = document.getElementById("caseForm");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var note = form.querySelector(".formcard__note");
      note.textContent = "Danke für dein Interesse! Eigene Fälle kannst du hier bald erstellen.";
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
        letters.push(s);
      }
    });
  }
  // Auch der Untertitel zerfällt Buchstabe für Buchstabe im Rauch
  var subEl = document.querySelector(".hero__sub");
  if (subEl) {
    var subText = subEl.textContent;
    subEl.setAttribute("aria-label", subText);
    subEl.textContent = "";
    for (var si = 0; si < subText.length; si++) {
      var ss = document.createElement("span");
      ss.className = "ch";
      ss.setAttribute("aria-hidden", "true");
      ss.textContent = subText[si];
      subEl.appendChild(ss);
      letters.push(ss);
    }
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
    finale: q("finale"), bar: q("bar"),
    flame: q("flame"), halo: q("halo"), ember: q("ember"), waxlight: q("waxlight"), smoke: q("smoke")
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
    // Partikel nur in Ruhestellung der Bühne aufbauen
    smoke.build();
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

    // Szene 1 → 2: die Kerze geht aus, das Licht flackert noch zweimal auf
    var tOut = seg(p, 0.02, 0.07);
    var sputter = tOut > 0 && tOut < 1 ? 0.8 + 0.2 * Math.sin(tOut * 26) : 1;
    el.flame.style.transform = "scale(" + (1 - tOut * 0.6).toFixed(3) + "," + (1 - tOut).toFixed(3) + ")";
    el.flame.style.opacity = (1 - tOut).toFixed(3);
    el.halo.style.opacity = ((1 - tOut) * sputter).toFixed(3);
    el.waxlight.style.opacity = (1 - tOut * 0.8).toFixed(3);
    el.ember.style.opacity = (tOut * (1 - seg(p, 0.08, 0.16))).toFixed(3);
    el.glow.style.opacity = ((1 - tOut * 0.9) * sputter).toFixed(3);

    var tCandle = seg(p, 0.16, 0.34);
    el.candle.style.transform = "translateY(" + (ease(tCandle) * 45) + "vh)";
    el.candle.style.opacity = 1 - seg(p, 0.24, 0.34);

    // Szene 2: der Kerzenrauch steigt auf, und wo er die Buchstaben erreicht, werden sie zu Rauch
    smoke.set(p);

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
    el.hero.style.visibility = p > 0.42 ? "hidden" : "visible";
  }


  /* ---------- Rauch: Kerzenrauch und Buchstaben, die zu Rauch werden ---------- */
  var smoke = (function () {
    var canvas = el.smoke, ctx = canvas.getContext("2d");
    var dpr = 1, W = 0, H = 0, parts = [], wisps = [], sprites = {};
    var state = { p: 0 }, running = false, start = performance.now(), letterHit = [], ornHit = 1, wick0 = { x: 0, y: 0 }, rise = 300;
    var BORN0 = 0.04, LIFE = 0.2, PUFF = 0.13;

    // Weicher runder Rauchfleck als Vorlage
    function sprite(color) {
      if (sprites[color]) return sprites[color];
      var c = document.createElement("canvas");
      c.width = c.height = 64;
      var g = c.getContext("2d");
      var grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(" + color + ",1)");
      grad.addColorStop(0.45, "rgba(" + color + ",0.55)");
      grad.addColorStop(1, "rgba(" + color + ",0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return (sprites[color] = c);
    }

    function hash(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

    // Buchstaben-Pixel abtasten: jeder Punkt wird ein Rauchteilchen
    function build() {
      var box = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, narrow ? 1.5 : 2);
      W = box.width; H = box.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      var off = document.createElement("canvas");
      off.width = Math.ceil(W); off.height = Math.ceil(H);
      var o = off.getContext("2d");
      var prevT = title.style.opacity;
      title.style.opacity = "1";
      var colors = {};
      letters.forEach(function (span, idx) {
        var r = span.getBoundingClientRect();
        var cs = getComputedStyle(span);
        var size = parseFloat(cs.fontSize);
        o.font = cs.fontStyle + " " + cs.fontWeight + " " + size + "px " + cs.fontFamily;
        var m = o.measureText(span.textContent);
        var asc = m.fontBoundingBoxAscent || size * 0.9;
        var desc = m.fontBoundingBoxDescent || size * 0.25;
        var base = r.top - box.top + (r.height - (asc + desc)) / 2 + asc;
        // Farbe pro Buchstabe im roten Kanal codieren, um sie später zuzuordnen
        o.fillStyle = "rgb(" + (idx + 1) + ",255,255)";
        o.fillText(span.textContent, r.left - box.left, base);
        colors[idx + 1] = cs.color.match(/\d+/g).slice(0, 3).join(",");
      });
      title.style.opacity = prevT;

      var tb = title.getBoundingClientRect();
      var hb = el.hero.getBoundingClientRect();

      // Docht in Ruhestellung merken: der Rauch bleibt dort, auch wenn die Kerze später wegfährt
      var r = el.candle.getBoundingClientRect();
      var restY = r.top - box.top - (parseFloat((el.candle.style.transform.match(/translateY\(([-\d.]+)vh/) || [0, 0])[1]) / 100) * window.innerHeight;
      wick0 = { x: r.left - box.left + r.width * 0.5, y: restY + r.height * (76 / 360) };
      // Der Faden steigt bis über den Titel
      rise = Math.max(160, wick0.y - (tb.top - box.top - tb.height * 0.15));

      // Wann erreicht der aufsteigende Rauch einen Punkt? Unten und mittig zuerst.
      function hitAt(x, y, jitter) {
        var up = clamp((wick0.y - y) / rise, 0, 1);
        var side = Math.abs(x - wick0.x) / Math.max(1, tb.width / 2);
        return BORN0 + LIFE * up * 0.9 + side * 0.035 + jitter;
      }
      letterHit = letters.map(function (span) {
        var lr = span.getBoundingClientRect();
        return hitAt(lr.left - box.left + lr.width / 2, lr.top - box.top + lr.height * 0.6, 0);
      });
      var orb = el.orn.getBoundingClientRect();
      ornHit = hitAt(orb.left - box.left + orb.width / 2, orb.top - box.top + orb.height / 2, 0);

      // Abtastbereich: Titel und Untertitel zusammen
      var x0 = Math.max(0, Math.floor(hb.left - box.left - 20)), y0 = Math.max(0, Math.floor(tb.top - box.top - 20));
      var w = Math.min(off.width - x0, Math.ceil(hb.width + 40)), h = Math.min(off.height - y0, Math.ceil(hb.bottom - tb.top + 40));
      parts = [];
      wisps = [];
      if (w <= 0 || h <= 0) return;
      var data = o.getImageData(x0, y0, w, h).data;
      // Wenige, große Rauchballen statt vieler Punkte
      var step = narrow ? 5 : 7;
      for (var y = 0; y < h; y += step) {
        for (var x = 0; x < w; x += step) {
          var i = (y * w + x) * 4;
          if (data[i + 3] > 120) {
            var n = parts.length;
            var px = x0 + x + (hash(n + 5) - 0.5) * step, py = y0 + y + (hash(n + 6) - 0.5) * step;
            parts.push({
              x: px, y: py,
              hit: hitAt(px, py, hash(n) * 0.012),
              seed: hash(n + 3) * 6.28,
              drift: (hash(n + 1) - 0.5) * 2,
              climb: 0.5 + hash(n + 2) * 0.6,
              grow: 0.7 + hash(n + 4) * 0.6
            });
          }
        }
      }
      // Kerzenrauch: Teilchen, die nacheinander aus dem Docht steigen
      for (var k = 0; k < 220; k++) {
        wisps.push({ born: BORN0 + (k / 220) * 0.16, seed: hash(k + 99) * 6.28, drift: (hash(k + 7) - 0.5) * 2 });
      }
    }

    function draw(now) {
      var time = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var p = state.p;
      var smokeSprite = sprite("214,200,184");
      var base = narrow ? 0.085 : 0.095;

      // 1) Rauchfaden aus dem Docht: ein durchgehender Faden, der sich am Ende vom Docht löst
      if (p > 0.035 && p < 0.5) {
        for (var k = 0; k < wisps.length; k++) {
          var w = wisps[k];
          var age = (p - w.born) / LIFE;
          if (age <= 0 || age >= 1) continue;
          var sway = Math.sin(w.seed * 0.3 + age * 6 + time * 1.2) * (3 + age * 46) + w.drift * age * age * 70;
          var size = 9 + age * 120;
          ctx.globalAlpha = 0.12 * Math.min(1, age * 8) * Math.pow(1 - age, 0.8);
          ctx.drawImage(smokeSprite, wick0.x + sway - size / 2, wick0.y - age * rise - size / 2, size, size);
        }
      }

      // 2) Wo der Rauch ankommt, werden die Buchstaben selbst zu Rauch: derselbe Rauch, dieselbe Bewegung
      for (var i = 0; i < parts.length; i++) {
        var q = parts[i];
        var a = (p - q.hit) / PUFF;
        if (a <= 0 || a >= 1) continue;
        var sx = Math.sin(q.seed * 0.3 + a * 6 + time * 1.2) * (2 + a * 40) + q.drift * a * a * 60;
        var sy = a * rise * 0.45 * q.climb;
        var sz = (narrow ? 14 : 20) + a * 110 * q.grow;
        ctx.globalAlpha = base * Math.min(1, a * 6) * Math.pow(1 - a, 1.1);
        ctx.drawImage(smokeSprite, q.x + sx - sz / 2, q.y - sy - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      draw(now);
      if (state.p > 0.03 && state.p < 0.5) requestAnimationFrame(loop);
      else { running = false; draw(now); }
    }

    // Ein Buchstabe verblasst erst, wenn der Rauch ihn erreicht hat
    function fadeLetters(p) {
      for (var i = 0; i < letters.length; i++) {
        var h = letterHit[i];
        letters[i].style.opacity = h == null ? 1 : (1 - seg(p, h - 0.004, h + 0.045)).toFixed(3);
      }
      el.orn.style.opacity = (1 - seg(p, ornHit - 0.01, ornHit + 0.05)).toFixed(3);
    }

    return {
      build: build,
      set: function (p) {
        state.p = p;
        fadeLetters(p);
        if (!running && p > 0.03 && p < 0.5) { running = true; requestAnimationFrame(loop); }
        else if (!running) draw(performance.now());
      }
    };
  })();

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", measure);
  // Erst messen, wenn die Schriften geladen sind, sonst stimmen die Buchstaben nicht
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  measure();
})();
