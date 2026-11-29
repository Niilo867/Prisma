import { LASER, PADDLE } from '../config';
import type { Aabb } from '../systems/collision';
import { paddleLeft, paddleRight, type Paddle } from './paddle';

/** Laserschuss. x ist die Mitte, y die Spitze. */
export interface Bullet {
  x: number;
  y: number;
}

export function bulletBox(bullet: Bullet): Aabb {
  return {
    minX: bullet.x - LASER.width / 2,
    maxX: bullet.x + LASER.width / 2,
    minY: bullet.y,
    maxY: bullet.y + LASER.height,
  };
}

export function updateBullet(bullet: Bullet, dt: number): void {
  bullet.y -= LASER.speed * dt;
}

/** Ganz oben aus dem Feld heraus. */
export function isBulletGone(bullet: Bullet): boolean {
  return bullet.y + LASER.height < 0;
}

/** Mitte der beiden Laser-Aufsätze, je einer an jeder Paddle-Kante. */
export function muzzlePositions(paddle: Paddle): readonly [number, number] {
  const inset = LASER.muzzleWidth / 2;
  return [paddleLeft(paddle) + inset, paddleRight(paddle) - inset];
}

/**
 * Eine Salve: ein Schuss pro Aufsatz. Die Schüsse starten an der Oberkante der
 * Aufsätze, nicht im Paddle.
 */
export function fireSalvo(paddle: Paddle): Bullet[] {
  const top = PADDLE.y - LASER.muzzleHeight - LASER.height;
  const muzzles = muzzlePositions(paddle);
  const shots: Bullet[] = [];
  for (let i = 0; i < LASER.shotsPerSalvo; i++) {
    shots.push({ x: muzzles[i % muzzles.length] ?? paddle.x, y: top });
  }
  return shots;
}
