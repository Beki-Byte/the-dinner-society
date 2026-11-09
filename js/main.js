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
        letters.push(s);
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
    var fadeSub = seg(p, 0.03, 0.14);
    el.sub.style.opacity = 1 - fadeSub;
    el.orn.style.opacity = 1 - fadeSub;
    el.sub.style.transform = "translateY(" + (-fadeSub * 30) + "px)";

    // Szene 1 → 2: die Kerze geht aus
    var tOut = seg(p, 0.02, 0.07);
    el.flame.style.transform = "scale(" + (1 - tOut * 0.6).toFixed(3) + "," + (1 - tOut).toFixed(3) + ")";
    el.flame.style.opacity = (1 - tOut).toFixed(3);
    el.halo.style.opacity = (1 - tOut).toFixed(3);
    el.waxlight.style.opacity = (1 - tOut * 0.8).toFixed(3);
    el.ember.style.opacity = (tOut * (1 - seg(p, 0.08, 0.16))).toFixed(3);
    el.glow.style.opacity = (1 - tOut * 0.9).toFixed(3);

    var tCandle = seg(p, 0.16, 0.34);
    el.candle.style.transform = "translateY(" + (ease(tCandle) * 45) + "vh)";
    el.candle.style.opacity = 1 - seg(p, 0.24, 0.34);

    // Szene 2: der Titel zerfällt zu Rauch (Partikel im Canvas)
    var t2 = seg(p, 0.08, 0.34);
    smoke.set(p, t2);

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


  /* ---------- Rauch: Kerzenrauch und Buchstaben, die zu Rauch werden ---------- */
  var smoke = (function () {
    var canvas = el.smoke, ctx = canvas.getContext("2d");
    var dpr = 1, W = 0, H = 0, parts = [], wisps = [], sprites = {};
    var state = { p: 0, t2: 0 }, running = false, start = performance.now(), letterFrac = [], wick0 = { x: 0, y: 0 }, rise = 300;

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
      letterFrac = letters.map(function (span) {
        var r = span.getBoundingClientRect();
        return (r.left + r.width / 2 - tb.left) / tb.width;
      });
      var x0 = Math.max(0, Math.floor(tb.left - box.left - 20)), y0 = Math.max(0, Math.floor(tb.top - box.top - 20));
      var w = Math.min(off.width - x0, Math.ceil(tb.width + 40)), h = Math.min(off.height - y0, Math.ceil(tb.height + 40));
      parts = [];
      if (w <= 0 || h <= 0) return;
      var data = o.getImageData(x0, y0, w, h).data;
      var step = narrow ? 2 : 3;
      for (var y = 0; y < h; y += step) {
        for (var x = 0; x < w; x += step) {
          var i = (y * w + x) * 4;
          if (data[i + 3] > 140) {
            var n = parts.length;
            var px = x0 + x, py = y0 + y;
            parts.push({
              x: px, y: py,
              color: colors[data[i]] || "245,235,221",
              // Zerfall läuft von links nach rechts, mit etwas Zufall
              delay: ((px - tb.left + box.left) / tb.width) * 0.45 + hash(n) * 0.2,
              vx: (hash(n + 1) - 0.5) * 2,
              vy: 0.6 + hash(n + 2) * 0.9,
              seed: hash(n + 3) * 6.28,
              grow: 10 + hash(n + 4) * 26
            });
          }
        }
      }
      // Kerzenrauch: Teilchen, die nacheinander aus dem Docht steigen
      wisps = [];
      for (var k = 0; k < 220; k++) {
        wisps.push({ born: 0.04 + (k / 220) * 0.16, seed: hash(k + 99) * 6.28, drift: (hash(k + 7) - 0.5) * 2 });
      }
      // Docht in Ruhestellung merken: der Rauch bleibt dort, auch wenn die Kerze später wegfährt
      var r = el.candle.getBoundingClientRect();
      var restY = r.top - box.top - (parseFloat((el.candle.style.transform.match(/translateY\(([-\d.]+)vh/) || [0, 0])[1]) / 100) * window.innerHeight;
      wick0 = { x: r.left - box.left + r.width * 0.5, y: restY + r.height * (76 / 360) };
      // Der Faden steigt bis in die Rauchwolke des Titels
      rise = Math.max(120, wick0.y - (tb.top - box.top + tb.height * 0.45));
    }

    function draw(now) {
      var time = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var p = state.p, t2 = state.t2;

      // 1) Rauchfaden aus dem Docht: ein durchgehender Faden, der sich am Ende vom Docht löst
      if (p > 0.035 && p < 0.5) {
        var smokeSprite = sprite("214,200,184");
        for (var k = 0; k < wisps.length; k++) {
          var w = wisps[k];
          var age = (p - w.born) / 0.2;
          if (age <= 0 || age >= 1) continue;
          var sway = Math.sin(w.seed * 0.3 + age * 6 + time * 1.2) * (3 + age * 46) + w.drift * age * age * 70;
          var x = wick0.x + sway;
          var y = wick0.y - age * rise * 1.15;
          var size = 9 + age * 120;
          ctx.globalAlpha = 0.12 * Math.min(1, age * 8) * Math.pow(1 - age, 1.2);
          ctx.drawImage(smokeSprite, x - size / 2, y - size / 2, size, size);
        }
      }

      // 2) Buchstaben werden zu Rauch
      if (t2 > 0 && t2 < 1) {
        for (var i = 0; i < parts.length; i++) {
          var q = parts[i];
          var local = clamp((t2 - q.delay * 0.55) / 0.5, 0, 1);
          if (local <= 0 || local >= 1) continue;
          var e = ease(local);
          var px = q.x + q.vx * e * 80 + Math.sin(q.seed + local * 4 + time * 0.8) * e * 34;
          var py = q.y - q.vy * e * H * 0.3 - e * e * 50;
          var sz = (narrow ? 5 : 7) + e * q.grow * 1.8;
          // erst dicht wie Tinte, dann dünn wie Rauch
          var a = (0.5 - 0.42 * Math.min(1, local * 3)) * Math.pow(1 - local, 0.8);
          ctx.globalAlpha = a;
          ctx.drawImage(sprite(local < 0.12 ? q.color : "205,192,178"), px - sz / 2, py - sz / 2, sz, sz);
        }
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      draw(now);
      if (state.p > 0.03 && state.p < 0.5) requestAnimationFrame(loop);
      else { running = false; draw(now); }
    }

    // Jeder Buchstabe verblasst genau dann, wenn sein Rauch aufsteigt
    function fadeLetters(t2) {
      for (var i = 0; i < letters.length; i++) {
        var f = letterFrac[i] || 0;
        var local = clamp((t2 - (f * 0.45 + 0.04) * 0.55) / 0.5, 0, 1);
        letters[i].style.opacity = (1 - seg(local, 0, 0.22)).toFixed(3);
      }
    }

    return {
      build: build,
      set: function (p, t2) {
        state.p = p; state.t2 = t2;
        fadeLetters(t2);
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
