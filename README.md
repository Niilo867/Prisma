<p align="center">
  <img src="public/app-icon.svg" alt="" width="96" height="96" />
</p>

<h1 align="center">PRISMA</h1>

<p align="center">
  Breakout im Browser. Zehn Level, fünf Power-ups, offline spielbar und als App installierbar.<br />
  Gebaut mit Vite, TypeScript und Canvas 2D, ohne Game-Engine.
</p>

<p align="center">
  <img src="docs/menu.png" alt="Startmenü" width="250" />
  &nbsp;
  <img src="docs/play.png" alt="Level 8 im Spiel mit Ball und fallendem Power-up" width="250" />
  &nbsp;
  <img src="docs/pause.png" alt="Pause über Level 10" width="250" />
</p>

## Spielen

| Aktion         | Tastatur             | Touch / Maus             |
| -------------- | -------------------- | ------------------------ |
| Paddle bewegen | ← → oder A / D       | auf dem Spielfeld ziehen |
| Ball starten   | Leertaste oder Enter | tippen / klicken         |
| Laser abfeuern | Leertaste oder Enter | tippen / klicken         |
| Pause          | P oder Esc           | Pause-Knopf oben rechts  |

Die Maus steuert das Paddle bewusst nicht, ein Klick startet nur den Ball und feuert den
Laser (siehe [DECISIONS.md](DECISIONS.md)).

**Power-ups:** breites Paddle, Multiball, Laser, Slow Motion, Extraleben.

Fortschritt, Highscores und Einstellungen (Ton, Theme, reduzierte Bewegung) bleiben im
Browser gespeichert.

## Entwickeln

Voraussetzung: Node.js 24 oder neuer, empfohlen 26 (siehe `.nvmrc`).

```bash
npm install
npm run dev        # Dev-Server
npm run verify     # Lint, Typecheck, Unit-Tests
npm run test:e2e   # Playwright gegen den Produktionsbuild
npm run build      # Produktionsbuild nach dist/
npm run screenshot # Bilder für die README nach docs/
```

Vor dem ersten E2E-Lauf einmal den Browser holen: `npx playwright install chromium`.

Aufbau, Regeln und Architektur stehen in [CLAUDE.md](CLAUDE.md), die verbindlichen
Entscheidungen in [DECISIONS.md](DECISIONS.md).

## Veröffentlichen

Ein Push auf `main` prüft und baut das Spiel und veröffentlicht es über GitHub Pages
(`.github/workflows/pages.yml`). Einmalig im Repository unter **Settings → Pages →
Source** „GitHub Actions“ auswählen. Das Spiel liegt dann unter
`https://<name>.github.io/<repo>/`.
