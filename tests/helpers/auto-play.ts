import { FIELD, PADDLE } from '../../src/config';
import type { Game } from '../../src/core/game';
import type { Rng } from '../../src/core/rng';
import type { InputSnapshot } from '../../src/input/input-state';

/**
 * Automatischer Spieler für die Tests. Das Paddle folgt dem Ball, aber mit einem
 * Versatz, der bei jedem Fall neu gezogen wird: bei perfekt zentriertem Paddle
 * fliegt der Ball senkrecht und bleibt in einer Spalte gefangen, statt das Level
 * abzuräumen. Der Versatz bleibt unter der halben Paddle-Breite, der Ball geht
 * also nie verloren — Verluste wären ein echter Fehler, kein Testartefakt.
 */
const MAX_JITTER = PADDLE.width * 0.42;

export interface PlayResult {
  readonly steps: number;
  readonly destroyed: number;
  readonly points: number;
  readonly livesLost: number;
  readonly outcome: 'levelComplete' | 'gameOver' | 'timeout';
}

export function playCurrentLevel(
  game: Game,
  rng: Rng,
  step: number,
  maxSteps = 400_000,
): PlayResult {
  let steps = 0;
  let destroyed = 0;
  let points = 0;
  let livesLost = 0;
  let jitter = 0;
  let wasFalling = false;

  while (steps < maxSteps) {
    const state = game.machine.state;
    if (state === 'levelComplete' || state === 'gameOver') {
      return { steps, destroyed, points, livesLost, outcome: state };
    }

    const ball = game.balls[0];
    if (!ball) throw new Error('kein Ball im Spiel');

    const falling = ball.vy > 0;
    if (falling && !wasFalling) jitter = rng.range(-MAX_JITTER, MAX_JITTER);
    wasFalling = falling;

    const targetX = Math.min(Math.max(ball.x + jitter, 0), FIELD.width);
    const snapshot: InputSnapshot = {
      axis: 0,
      targetX,
      launch: state === 'ready',
      fire: false,
      pause: false,
    };

    game.handleInput(snapshot);
    const events = game.step(step);
    for (const brick of events.bricksDestroyed) {
      destroyed++;
      points += brick.points;
    }
    if (events.lifeLost) livesLost++;
    steps++;
  }

  return { steps, destroyed, points, livesLost, outcome: 'timeout' };
}
