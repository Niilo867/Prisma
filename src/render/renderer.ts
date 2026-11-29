import { BALL, BRICK, CAPSULE_LOOK, FIELD, LASER, PADDLE, PARTICLES, POWERUP } from '../config';
import type { Ball } from '../entities/ball';
import { isAlive, type Brick } from '../entities/brick';
import { muzzlePositions, type Bullet } from '../entities/bullet';
import { paddleLeft, type Paddle } from '../entities/paddle';
import type { Capsule, PowerUpKind } from '../entities/powerup';
import type { Surface } from './canvas';
import { ease } from './easing';
import { fadeDuration, type Effects, type FadingBrick } from './effects';
import { ICON_GRID, ICON_PATHS, type IconName } from './icons';
import { particleOpacity } from './particles';
import type { Palette, PaletteVar } from './theme';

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

/**
 * Kapseln laut DECISIONS.md: die vier Markenfarben für die Power-ups des Designs,
 * neutral und invertiert für das Extraleben.
 */
const CAPSULES: Readonly<
  Record<PowerUpKind, { fill: PaletteVar; ink: PaletteVar; icon: IconName }>
> = {
  wide: { fill: '--color-blue-500', ink: '--color-neutral-950', icon: 'powerup-wide' },
  laser: { fill: '--color-red-500', ink: '--color-neutral-950', icon: 'powerup-laser' },
  multi: { fill: '--color-yellow-500', ink: '--color-neutral-950', icon: 'powerup-multi' },
  slow: { fill: '--color-green-500', ink: '--color-neutral-950', icon: 'powerup-slow' },
  life: { fill: '--text', ink: '--bg', icon: 'heart' },
};

/** Path2D braucht das DOM, deshalb erst beim ersten Zeichnen und dann zwischengespeichert. */
const iconCache = new Map<IconName, Path2D>();

function iconPath(name: IconName): Path2D {
  let path = iconCache.get(name);
  if (!path) {
    path = new Path2D();
    for (const d of ICON_PATHS[name]) path.addPath(new Path2D(d));
    iconCache.set(name, path);
  }
  return path;
}

export interface Scene {
  readonly paddle: Paddle;
  readonly balls: readonly Ball[];
  readonly bricks: readonly Brick[];
  readonly capsules: readonly Capsule[];
  readonly bullets: readonly Bullet[];
}

export interface Decoration {
  readonly effects: Effects;
  readonly reducedMotion: boolean;
}

export function renderFrame(
  surface: Surface,
  palette: Palette,
  scene: Scene,
  decoration: Decoration,
): void {
  const { ctx } = surface;
  const { effects, reducedMotion } = decoration;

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
  for (const brick of effects.fading) drawFadingBrick(ctx, palette, brick, reducedMotion);

  drawParticles(ctx, palette, effects);

  ctx.fillStyle = palette['--color-red-500'];
  for (const bullet of scene.bullets) {
    ctx.fillRect(bullet.x - LASER.width / 2, bullet.y, LASER.width, LASER.height);
  }

  for (const capsule of scene.capsules) {
    drawCapsule(ctx, palette, capsule, effects.time, reducedMotion);
  }

  drawPaddle(ctx, palette, scene.paddle, effects.muzzle);

  if (!reducedMotion) drawTrails(ctx, palette, scene.balls);
  ctx.fillStyle = palette['--ball'];
  for (const ball of scene.balls) {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPaddle(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  paddle: Paddle,
  muzzle: number,
): void {
  if (muzzle > 0) {
    // Aufsatz blendet ein und wächst dabei von unten auf volle Höhe.
    const progress = ease(muzzle);
    const height =
      LASER.muzzleHeight *
      (CAPSULE_LOOK.muzzleStartScaleY + (1 - CAPSULE_LOOK.muzzleStartScaleY) * progress);
    ctx.save();
    ctx.globalAlpha = progress;
    ctx.fillStyle = palette['--color-red-500'];
    for (const x of muzzlePositions(paddle)) {
      ctx.beginPath();
      ctx.roundRect(x - LASER.muzzleWidth / 2, PADDLE.y - height, LASER.muzzleWidth, height, [
        CAPSULE_LOOK.muzzleRadius,
        CAPSULE_LOOK.muzzleRadius,
        0,
        0,
      ]);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.fillStyle = palette['--paddle'];
  ctx.beginPath();
  ctx.roundRect(paddleLeft(paddle), PADDLE.y, paddle.width, PADDLE.height, PADDLE.radius);
  ctx.fill();
}

/**
 * Nachbild aus sechs Segmenten entlang des Bewegungsvektors (Motion-Spec). Aus der
 * aktuellen Richtung gerechnet statt aus einer Positions-Historie: kurz nach einem
 * Abprall zeigt der Trail damit schon in die neue Richtung, dafür gibt es keinen
 * Zustand, der bei Multiball oder Lebensverlust aufgeräumt werden müsste.
 */
function drawTrails(ctx: CanvasRenderingContext2D, palette: Palette, balls: readonly Ball[]): void {
  ctx.save();
  ctx.fillStyle = palette['--ball'];
  for (const ball of balls) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (ball.docked || speed === 0) continue;
    const dx = -ball.vx / speed;
    const dy = -ball.vy / speed;
    for (let i = 0; i < BALL.trailSegments; i++) {
      const t = (i + 1) / BALL.trailSegments;
      ctx.globalAlpha = BALL.trailOpacity * (1 - t);
      const radius = BALL.radius * (1 - (1 - BALL.trailMinScale) * t);
      const distance = (i + 1) * BALL.trailSpacing;
      ctx.beginPath();
      ctx.arc(ball.x + dx * distance, ball.y + dy * distance, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, palette: Palette, effects: Effects): void {
  if (effects.particles.length === 0) return;
  ctx.save();
  for (const particle of effects.particles) {
    ctx.globalAlpha = particleOpacity(particle);
    ctx.fillStyle = palette[particle.tone];
    const half = particle.size / 2;
    ctx.beginPath();
    ctx.roundRect(
      particle.x - half,
      particle.y - half,
      particle.size,
      particle.size,
      PARTICLES.cornerRadius,
    );
    ctx.fill();
  }
  ctx.restore();
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  capsule: Capsule,
  time: number,
  reducedMotion: boolean,
): void {
  const look = CAPSULES[capsule.kind];
  const width = POWERUP.capsuleWidth;
  const height = POWERUP.capsuleHeight;
  const left = capsule.x - width / 2;
  const top = capsule.y - height / 2;

  // Puls 1 ↔ 0,7, alternierend; bei Reduced Motion volle Deckkraft.
  let opacity = 1;
  if (!reducedMotion) {
    const phase = (time % CAPSULE_LOOK.pulsePeriod) / CAPSULE_LOOK.pulsePeriod;
    const wave = 1 - Math.abs(phase * 2 - 1);
    opacity = 1 - (1 - CAPSULE_LOOK.pulseMinOpacity) * wave;
  }

  ctx.save();
  const halo = CAPSULE_LOOK.haloWidth;
  ctx.globalAlpha = CAPSULE_LOOK.haloOpacity * opacity;
  ctx.fillStyle = palette[look.fill];
  ctx.beginPath();
  ctx.roundRect(left - halo, top - halo, width + 2 * halo, height + 2 * halo, height / 2 + halo);
  ctx.fill();

  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.roundRect(left, top, width, height, height / 2);
  ctx.fill();

  const size = CAPSULE_LOOK.iconSize;
  const scale = size / ICON_GRID;
  ctx.translate(capsule.x - size / 2, capsule.y - size / 2);
  ctx.scale(scale, scale);
  ctx.strokeStyle = palette[look.ink];
  ctx.lineWidth = CAPSULE_LOOK.iconStroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(iconPath(look.icon));
  ctx.restore();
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
    drawFlash(ctx, palette, brick.x, brick.y, brick.flash / BRICK.hitFlashDuration);
  }
}

/**
 * Zerstörung: wächst auf BRICK.destroyScale und blendet aus. Bei Reduced Motion nur
 * ein weisser Flash auf dem Block-Rechteck, ohne Bewegung.
 */
function drawFadingBrick(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  brick: FadingBrick,
  reducedMotion: boolean,
): void {
  const progress = Math.min(brick.age / fadeDuration(reducedMotion), 1);
  if (reducedMotion) {
    drawFlash(ctx, palette, brick.x, brick.y, 1 - progress);
    return;
  }

  const eased = ease(progress);
  const scale = 1 + (BRICK.destroyScale - 1) * eased;
  const tones = HP_TONES[brick.maxHp] ?? HP_TONES[1];
  if (!tones) return;

  const width = BRICK.width * scale;
  const height = BRICK.height * scale;
  ctx.save();
  ctx.globalAlpha = 1 - eased;
  ctx.fillStyle = palette[tones[0]];
  ctx.beginPath();
  ctx.roundRect(
    brick.x + (BRICK.width - width) / 2,
    brick.y + (BRICK.height - height) / 2,
    width,
    height,
    BRICK.radius,
  );
  ctx.fill();
  ctx.restore();
}

function drawFlash(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  x: number,
  y: number,
  strength: number,
): void {
  ctx.save();
  ctx.globalAlpha = BRICK.hitFlashOpacity * strength;
  ctx.fillStyle = palette['--brick-flash'];
  ctx.beginPath();
  ctx.roundRect(x, y, BRICK.width, BRICK.height, BRICK.radius);
  ctx.fill();
  ctx.restore();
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
