import { BALL, FIELD, PADDLE } from '../config';
import type { Ball } from '../entities/ball';
import { paddleLeft, type Paddle } from '../entities/paddle';
import type { Palette } from './theme';
import type { Surface } from './canvas';

/** Innenrand des Spielfelds, damit die Wände auch ohne Blöcke lesbar sind. */
const WALL_WIDTH = 2;

export interface Scene {
  readonly paddle: Paddle;
  readonly balls: readonly Ball[];
}

export function renderFrame(surface: Surface, palette: Palette, scene: Scene): void {
  const { ctx } = surface;

  ctx.fillStyle = palette['--play-bg'];
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  ctx.strokeStyle = palette['--play-wall'];
  ctx.lineWidth = WALL_WIDTH;
  ctx.strokeRect(
    WALL_WIDTH / 2,
    WALL_WIDTH / 2,
    FIELD.width - WALL_WIDTH,
    FIELD.height - WALL_WIDTH,
  );

  const { paddle } = scene;
  ctx.fillStyle = palette['--paddle'];
  ctx.beginPath();
  ctx.roundRect(paddleLeft(paddle), PADDLE.y, paddle.width, PADDLE.height, PADDLE.radius);
  ctx.fill();

  // Ball-Trail und Partikel folgen in M6 mit der Design-Integration.
  ctx.fillStyle = palette['--ball'];
  for (const ball of scene.balls) {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
