import { POWERUP } from '../config';
import type { Rng } from '../core/rng';
import type { Aabb } from '../systems/collision';

export type PowerUpKind = keyof typeof POWERUP.weights;

/** Power-ups mit Laufzeit. Multiball und Extraleben wirken sofort. */
export type TimedPowerUp = keyof typeof POWERUP.durations;

/** Feste Reihenfolge für die gewichtete Auswahl — sonst hinge sie an der Objekt-Reihenfolge. */
export const POWERUP_KINDS: readonly PowerUpKind[] = ['wide', 'multi', 'laser', 'slow', 'life'];

export const TIMED_POWERUPS: readonly TimedPowerUp[] = ['wide', 'laser', 'slow'];

/** Fallende Kapsel. x und y sind der Mittelpunkt. */
export interface Capsule {
  x: number;
  y: number;
  readonly kind: PowerUpKind;
}

export function createCapsule(x: number, y: number, kind: PowerUpKind): Capsule {
  return { x, y, kind };
}

export function capsuleBox(capsule: Capsule): Aabb {
  const halfW = POWERUP.capsuleWidth / 2;
  const halfH = POWERUP.capsuleHeight / 2;
  return {
    minX: capsule.x - halfW,
    maxX: capsule.x + halfW,
    minY: capsule.y - halfH,
    maxY: capsule.y + halfH,
  };
}

/** Kapseln fallen mit festem Tempo; Slow Motion wirkt nur auf Bälle (DECISIONS.md). */
export function updateCapsule(capsule: Capsule, dt: number): void {
  capsule.y += POWERUP.fallSpeed * dt;
}

/** Gewichtete Auswahl nach POWERUP.weights. */
export function pickPowerUp(rng: Rng): PowerUpKind {
  let total = 0;
  for (const kind of POWERUP_KINDS) total += POWERUP.weights[kind];

  let roll = rng.next() * total;
  for (const kind of POWERUP_KINDS) {
    roll -= POWERUP.weights[kind];
    if (roll < 0) return kind;
  }
  return 'life';
}

/**
 * Würfelt den Drop für einen zerstörten Block. Die Art wird nur bei einem Drop
 * gezogen; bei gleichem Seed und gleicher Trefferfolge ist das Ergebnis identisch.
 */
export function rollDrop(rng: Rng, chance: number): PowerUpKind | null {
  if (rng.next() >= chance) return null;
  return pickPowerUp(rng);
}
