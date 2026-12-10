# PRISMA

Breakout im Browser. Vite + TypeScript (strict) + Canvas 2D, keine Game-Engine.
Feste logische Auflösung 600 × 800, Hochformat, Desktop und Mobile gleichwertig.

## Kernregeln

1. **TypeScript strict, kein `any`.** Keine Laufzeit-Abhängigkeiten außer `vite-plugin-pwa`
   (ab M7). Alles andere ist `devDependency`.
2. **Alle Zahlenwerte stehen in [`src/config.ts`](src/config.ts).** Keine Magic Numbers in
   Logik, Rendering oder Input. Visuelle Werte (Farben, Radien, Dauern) kommen aus
   [`src/styles/tokens.css`](src/styles/tokens.css).
3. **Spiellogik strikt getrennt vom Rendering.** `core/`, `entities/` und `systems/` kennen
   weder `document` noch `CanvasRenderingContext2D` und sind ohne DOM testbar. Nur `render/`,
   `input/`, `ui/` und `audio/` fassen Browser-APIs an.
4. **Vor jedem Commit:** `npm run verify` (lint + typecheck + test) muss grün sein.
5. **Kleine, thematisch getrennte Commits pro Meilenstein.**

## Struktur

```
src/
  core/        loop.ts, state-machine.ts, game.ts, rng.ts
  entities/    ball.ts, paddle.ts, brick.ts, powerup.ts, bullet.ts
  systems/     physics.ts, collision.ts, powerups.ts, scoring.ts
  input/       keyboard.ts, pointer.ts, touch.ts, input-state.ts
  render/      renderer.ts, particles.ts, effects.ts, easing.ts, hud.ts, theme.ts,
               motion.ts, icons.ts, canvas.ts
  audio/       synth.ts (Web Audio), sfx.ts (Ereignisse → Töne, rein)
  levels/      level-01.json … level-10.json, schema.ts
  storage/     save.ts
  ui/          overlays.ts, settings.ts, highscores.ts, format.ts, icon.ts,
               i18n.ts (UI text en/de)
  config.ts    alle Zahlenwerte
  main.ts
tests/unit/    Vitest
tests/e2e/     Playwright gegen vite preview (Desktop Chrome, Pixel 7)
```

## Architektur-Eckpunkte

- **Game Loop:** fester Zeitschritt 120 Hz für die Physik, Rendering per
  `requestAnimationFrame` mit Interpolation. Pause automatisch bei `visibilitychange`
  und `blur`.
- **Kollision:** Kreis gegen AABB als Swept Test. Bei mehreren Treffern in einem Schritt
  zählt der früheste. Tunneling ist bei 120 Hz geometrisch ausgeschlossen (6 px pro Schritt
  bei Maximaltempo, Ballradius 8) — die Tests zielen deshalb auf Mehrfach- und Eckentreffer.
- **Determinismus:** Power-up-Drops kommen aus einem seeded RNG (mulberry32), damit Tests
  reproduzierbar sind.
- **Input:** Tastatur und Touch schreiben in eine gemeinsame `InputState`. Die Spiellogik
  kennt keine Geräte. Die Maus steuert das Paddle **nicht** — ein Klick löst nur Ballstart
  und Laser aus (siehe DECISIONS.md).
- **Theme:** Dark hängt an `[data-theme="dark"]`. Das Attribut setzt der Inline-Bootstrap in
  `index.html` vor dem ersten Paint aus gespeicherter Einstellung oder
  `prefers-color-scheme` — so kann die App-Einstellung das Systemthema überschreiben.
- **HUD ist DOM, nicht Canvas.** Es liegt über dem Spielfeld; das Canvas bleibt reines
  Spielfeld.
- **`core/game.ts` ist die Spielsitzung** und im Plan nicht vorgesehen: die Zustandsmaschine
  hält keine Daten, also braucht es einen Ort, an dem Blöcke, Bälle, Punkte und Regeln
  zusammenkommen. Er ist frei von Browser-APIs, deshalb lässt sich ein ganzes Level in
  einem Unit-Test durchspielen. `core/events.ts` aus dem Plan entfällt: `step()` gibt die
  Ereignisse eines Schritts direkt zurück, ein Bus wäre ohne Nutzen.
- **Aufrufreihenfolge pro Frame:** einmal `game.handleInput(snapshot)`, dann `game.step(dt)`
  je fälligem Physikschritt. Flanken wie Pause dürfen nur einmal pro Frame wirken.

## Verbindliche Entscheidungen

Wo Plan und Design-Übergabe sich widersprachen, gilt [DECISIONS.md](DECISIONS.md).
Kurzfassung: Geometrie nach Plan, Farben/Motion/Partikel/Punkte nach Design, fünf Power-ups.

## Befehle

| Befehl             | Zweck                        |
| ------------------ | ---------------------------- |
| `npm run dev`      | Dev-Server                   |
| `npm run build`    | Typecheck + Produktionsbuild |
| `npm test`         | Unit-Tests                   |
| `npm run verify`   | lint + typecheck + test      |
| `npm run test:e2e` | Playwright gegen den Build   |
