import './styles/base.css';
import { FIELD, GRID_WIDTH } from './config';
import { Game } from './core/game';
import { FixedTimestepClock } from './core/loop';
import { InputState } from './input/input-state';
import { attachKeyboard } from './input/keyboard';
import { attachPointer } from './input/pointer';
import { attachTouch } from './input/touch';
import level01 from './levels/level-01.json';
import type { LevelDefinition } from './levels/schema';
import { createSurface } from './render/canvas';
import { createHud } from './render/hud';
import { renderFrame } from './render/renderer';
import { watchTheme } from './render/theme';
import { createOverlays } from './ui/overlays';

/** Die restlichen neun Level folgen in M4, dann mit Schema-Validierung. */
const LEVEL_LIST: readonly LevelDefinition[] = [level01];

/**
 * Kompositionswurzel. Hier — und nur hier — treffen Browser-APIs
 * (requestAnimationFrame, Fokus, Sichtbarkeit) auf die Spiellogik.
 */
function boot(): void {
  if (GRID_WIDTH !== FIELD.width) {
    throw new Error(`Blockraster (${String(GRID_WIDTH)}px) passt nicht ins Feld`);
  }

  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  const stage = document.querySelector<HTMLElement>('#stage');
  const header = document.querySelector<HTMLElement>('#hud');
  if (!canvas || !stage || !header) throw new Error('Grundgerüst fehlt im Dokument');

  const surface = createSurface(canvas, stage);
  const theme = watchTheme();
  const input = new InputState();
  const game = new Game(LEVEL_LIST);
  const hud = createHud(header);
  const overlays = createOverlays(stage);
  const clock = new FixedTimestepClock();

  attachKeyboard(window, input);
  attachPointer(surface, input);
  attachTouch(surface, input, () => game.paddle.x);

  const suspend = (): void => {
    input.releaseAll();
    game.machine.send('pause');
    // Sonst würde die gesamte Standzeit beim Fortsetzen aufgeholt.
    clock.reset();
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
  });
  window.addEventListener('blur', suspend);

  const frame = (timestampMs: number): void => {
    const timing = clock.frame(timestampMs / 1000);

    // Flanken einmal pro Frame, Physik in festen Schritten.
    game.handleInput(input.snapshot());
    for (let step = 0; step < timing.steps; step++) {
      game.step(clock.stepSeconds);
    }
    input.endFrame();

    renderFrame(surface, theme.palette, game);
    hud.update(game);
    overlays.update(game);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

boot();
