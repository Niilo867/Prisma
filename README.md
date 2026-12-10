<p align="center">
  <img src="public/app-icon.svg" alt="" width="96" height="96" />
</p>

<h1 align="center">PRISMA</h1>

<p align="center">
  Breakout in the browser. Ten levels, five power-ups, playable offline and installable as an app.<br />
  Built with Vite, TypeScript and Canvas 2D, no game engine.
</p>

<p align="center">
  <img src="docs/menu.png" alt="Main menu" width="250" />
  &nbsp;
  <img src="docs/play.png" alt="Level 8 in play with the ball and a falling power-up" width="250" />
  &nbsp;
  <img src="docs/pause.png" alt="Pause screen over level 10" width="250" />
</p>

## How to play

| Action      | Keyboard       | Touch / mouse           |
| ----------- | -------------- | ----------------------- |
| Move paddle | ← → or A / D   | drag on the playfield   |
| Launch ball | Space or Enter | tap / click             |
| Fire laser  | Space or Enter | tap / click             |
| Pause       | P or Esc       | pause button, top right |

The mouse deliberately does not move the paddle; a click only launches the ball and fires
the laser.

**Power-ups:** wide paddle, multiball, laser, slow motion, extra life.

Progress, high scores and settings (sound, theme, reduced motion, language) are stored in
the browser. The interface is available in English and German; it follows the browser
language and can be switched in the settings.

## Development

Requires Node.js 24 or newer, 26 recommended (see `.nvmrc`).

```bash
npm install
npm run dev        # dev server
npm run verify     # lint, typecheck, unit tests
npm run test:e2e   # Playwright against the production build
npm run build      # production build to dist/
npm run screenshot # README images to docs/
```

Before the first E2E run, install the browser once: `npx playwright install chromium`.

Architecture and project rules are in [CLAUDE.md](CLAUDE.md), design decisions in
[DECISIONS.md](DECISIONS.md) (both in German).

## Deployment

Every push to `main` is checked, built and published to GitHub Pages
(`.github/workflows/pages.yml`). One-time setup: in the repository, set **Settings → Pages
→ Source** to “GitHub Actions”. The game is then served at
`https://<name>.github.io/<repo>/`.

## License

[MIT](LICENSE)
