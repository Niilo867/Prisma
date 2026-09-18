import { BALL, BRICK, FIELD, PADDLE } from '../config';
import type { Ball } from '../entities/ball';
import { isAlive, type Brick } from '../entities/brick';
import { paddleLeft, type Paddle } from '../entities/paddle';
import type { Palette, PaletteVar } from './theme';
import type { Surface } from './canvas';

/** Innenrand des Spielfelds, damit die Wände auch ohne Blöcke lesbar sind. */
const WALL_WIDTH = 2;

/** Farbtöne je HP-Stufe: voll, angeschlagen, Innenkante. Quelle: Design-Tokens. */
const HP_TONES: Readonly<Record<number, readonly [PaletteVar, PaletteVar, PaletteVar]>> = {
  1: ['--color-blue-500', '--color-blue-300', '--color-blue-700'],
  2: ['--color-yellow-500', '--color-yellow-300', '--color-yellow-700'],
  3: ['--color-red-500', '--color-red-300', '--color-red-700'],
};

/** Punkte im Block zeigen die verbleibende HP auch ohne Farbwahrnehmung. */
const MARKER_RADIUS = 1.5;
const MARKER_SPACING = 6;

export interface Scene {
  readonly paddle: Paddle;
  readonly balls: readonly Ball[];
  readonly bricks: readonly Brick[];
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

  for (const brick of scene.bricks) {
    if (isAlive(brick)) drawBrick(ctx, palette, brick);
  }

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

function drawBrick(ctx: CanvasRenderingContext2D, palette: Palette, brick: Brick): void {
  const tones = HP_TONES[brick.maxHp] ?? HP_TONES[1];
  if (!tones) return;
  const [full, light, edge] = tones;
  const damaged = brick.hp < brick.maxHp;

  ctx.fillStyle = palette[damaged ? light : full];
  ctx.beginPath();
  ctx.roundRect(brick.x, brick.y, BRICK.width, BRICK.height, BRICK.radius);
  ctx.fill();

  if (damaged) {
    // Innenkante macht den Schaden auch in Graustufen sichtbar.
    ctx.strokeStyle = palette[edge];
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(brick.x + 0.5, brick.y + 0.5, BRICK.width - 1, BRICK.height - 1, BRICK.radius);
    ctx.stroke();
  }

  drawHpMarkers(ctx, palette, brick);

  if (brick.flash > 0) {
    ctx.save();
    ctx.globalAlpha = 0.85 * (brick.flash / BRICK.hitFlashDuration);
    ctx.fillStyle = palette['--brick-flash'];
    ctx.beginPath();
    ctx.roundRect(brick.x, brick.y, BRICK.width, BRICK.height, BRICK.radius);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Null, ein oder zwei Punkte für HP 1 bis 3. Das Design kodiert die HP nur über den
 * Farbton; Rot und Gelb sind bei Rotgrünblindheit kaum zu trennen (DECISIONS.md).
 */
function drawHpMarkers(ctx: CanvasRenderingContext2D, palette: Palette, brick: Brick): void {
  const count = brick.hp - 1;
  if (count <= 0) return;

  const centerX = brick.x + BRICK.width / 2;
  const centerY = brick.y + BRICK.height / 2;
  const offset = ((count - 1) * MARKER_SPACING) / 2;

  ctx.fillStyle = palette['--brick-marker'];
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.arc(centerX - offset + i * MARKER_SPACING, centerY, MARKER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
}
