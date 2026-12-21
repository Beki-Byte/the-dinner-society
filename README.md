# The Dinner Society

An exclusive Murder Mystery Experience. Eine Web-App, die aus ein paar Angaben ein komplettes Krimi-Dinner erstellt.

## Aufbau

- `index.html` – Startseite
- `404.html` – eigene Fehlerseite („Spurlos verschwunden“), Cloudflare Pages zeigt sie automatisch bei falschen Adressen
- `warten.html` – Warteseite nach dem Absenden („Dein Fall wird geschrieben“), mit Vorschau-Umschalter für alle Zustände
- `css/tokens.css` – alle Farben, Schriften, Abstände (hier ändern)
- `css/base.css` – Typografie, Buttons, Cards, Formulare
- `css/stage.css` – Navigation und Scroll-Bühne
- `css/sections.css` – Abschnitte unter der Bühne
- `css/pages.css` – 404-Seite und Warteseite
- `js/main.js` – Scroll-Bühne, Menü, Einblenden
- `js/pages.js` – Kerzenlicht der 404, Feder und Zustände der Warteseite

Die 404- und die Warteseite nutzen absolute Pfade (`/css/...`), weil sie später unter tieferen Adressen wie `/fall/...` erscheinen. Zum Ansehen den Ordner über einen kleinen Server öffnen, zum Beispiel `python3 -m http.server`.

Kein Build-Schritt nötig: `index.html` im Browser öffnen oder den Ordner mit Cloudflare Pages veröffentlichen.
