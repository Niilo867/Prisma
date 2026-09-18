import { BRICK } from '../config';
import type { Aabb } from '../systems/collision';

export interface Brick {
  /** Linke obere Ecke in logischen Pixeln. */
  readonly x: number;
  readonly y: number;
  /** Verbleibende Treffer. 0 heisst zerstört. */
  hp: number;
  /** HP beim Levelstart; bestimmt Farbe und Punkte. */
  readonly maxHp: number;
  /** Restzeit des Treffer-Flashs in Sekunden. */
  flash: number;
}

export function createBrick(x: number, y: number, hp: number): Brick {
  return { x, y, hp, maxHp: hp, flash: 0 };
}

export function isAlive(brick: Brick): boolean {
  return brick.hp > 0;
}

export function brickBox(brick: Brick): Aabb {
  return {
    minX: brick.x,
    minY: brick.y,
    maxX: brick.x + BRICK.width,
    maxY: brick.y + BRICK.height,
  };
}

/** Position einer Rasterzelle. Spalten und Reihen sind nullbasiert. */
export function brickPosition(col: number, row: number): { x: number; y: number } {
  return {
    x: BRICK.margin + col * (BRICK.width + BRICK.gap),
    y: BRICK.top + row * (BRICK.height + BRICK.gap),
  };
}
