import './styles/base.css';
import { FIELD, GRID_WIDTH, LEVELS } from './config';
import { FixedTimestepClock } from './core/loop';
import { createBall, dockBall, launchBall, speedForLevel } from './entities/ball';
import { createPaddle, updatePaddle } from './entities/paddle';
import { InputState } from './input/input-state';
import { attachKeyboard } from './input/keyboard';
import { attachPointer } from './input/pointer';
import { attachTouch } from './input/touch';
import { stepBall } from './systems/physics';
import { createSurface } from './render/canvas';
import { renderFrame } from './render/renderer';
import { watchTheme } from './render/theme';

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
  if (!canvas || !stage) throw new Error('Canvas oder Stage fehlt im Dokument');

  const surface = createSurface(canvas, stage);
  const theme = watchTheme();
  const input = new InputState();
  const paddle = createPaddle();
  const ball = createBall(paddle.x, speedForLevel(LEVELS.first));
  const clock = new FixedTimestepClock();

  attachKeyboard(window, input);
  attachPointer(surface, input);
  attachTouch(surface, input, () => paddle.x);

  let running = true;

  const suspend = (): void => {
    running = false;
    input.releaseAll();
    // Sonst würde die gesamte Standzeit beim Fortsetzen aufgeholt.
    clock.reset();
  };

  const resume = (): void => {
    running = true;
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else resume();
  });
  window.addEventListener('blur', suspend);
  window.addEventListener('focus', resume);

  const frame = (timestampMs: number): void => {
    const timing = clock.frame(timestampMs / 1000);
    const snapshot = input.snapshot();

    if (running) {
      for (let step = 0; step < timing.steps; step++) {
        updatePaddle(paddle, snapshot, clock.stepSeconds);

        // Zustandsmaschine, Leben und Bloecke folgen in M3. Bis dahin startet der
        // Ball auf Eingabe und wird nach einem Verlust wieder aufgelegt.
        if (ball.docked) {
          dockBall(ball, paddle.x);
          if (snapshot.launch) launchBall(ball);
        } else if (stepBall(ball, clock.stepSeconds, { paddle, bricks: [] }).lost) {
          dockBall(ball, paddle.x);
        }
      }
    }

    renderFrame(surface, theme.palette, { paddle, balls: [ball] });
    input.endFrame();
    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

boot();
