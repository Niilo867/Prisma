import { PARTICLES } from '../config';
import type { Rng } from '../core/rng';
import type { PaletteVar } from './theme';

/**
 * Partikel beim Zerstören eines Blocks (Motion-Spec). Reine Daten und Rechnung, kein
 * Canvas: gezeichnet wird in renderer.ts, getestet ohne DOM.
 */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  readonly size: number;
  age: number;
  readonly lifetime: number;
  readonly tone: PaletteVar;
}

/** Füllfarbe und helle 300er Stufe je HP-Stufe. */
const TONES: Readonly<Record<number, readonly [PaletteVar, PaletteVar]>> = {
  1: ['--color-blue-500', '--color-blue-300'],
  2: ['--color-yellow-500', '--color-yellow-300'],
  3: ['--color-red-500', '--color-red-300'],
};

export interface Burst {
  readonly x: number;
  readonly y: number;
  /** Aufprallrichtung, normiert. (0, 0) streut gleichmässig. */
  readonly dirX: number;
  readonly dirY: number;
  readonly maxHp: number;
}

/**
 * Erzeugt die Partikel eines Blocks. Ein Teil fliegt im Kegel ± PARTICLES.spread um
 * die Aufprallrichtung, der Rest in alle Richtungen. Über PARTICLES.maxConcurrent
 * fallen die ältesten weg — sie stehen vorn im Array.
 */
export function spawnBurst(particles: Particle[], burst: Burst, rng: Rng): void {
  const [fill, light] = TONES[burst.maxHp] ?? TONES[1] ?? ['--ball', '--ball'];
  const hasDirection = burst.dirX !== 0 || burst.dirY !== 0;
  const heading = Math.atan2(burst.dirY, burst.dirX);
  const directed = Math.round(PARTICLES.countPerBrick * PARTICLES.directedShare);
  const lightCount = Math.round(PARTICLES.countPerBrick * PARTICLES.lightShare);

  for (let i = 0; i < PARTICLES.countPerBrick; i++) {
    const angle =
      hasDirection && i < directed
        ? heading + rng.range(-PARTICLES.spread, PARTICLES.spread)
        : rng.range(0, Math.PI * 2);
    const speed = rng.range(PARTICLES.minSpeed, PARTICLES.maxSpeed);
    particles.push({
      x: burst.x,
      y: burst.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: rng.range(PARTICLES.minSize, PARTICLES.maxSize),
      age: 0,
      lifetime: rng.range(PARTICLES.minLifetime, PARTICLES.maxLifetime),
      // Jeder zweite bis dritte in der hellen Stufe, verteilt statt am Stück.
      tone: (i * lightCount) % PARTICLES.countPerBrick < lightCount ? light : fill,
    });
  }

  const excess = particles.length - PARTICLES.maxConcurrent;
  if (excess > 0) particles.splice(0, excess);
}

/** Bewegt alle Partikel und entfernt abgelaufene. Arbeitet auf dem Array selbst. */
export function updateParticles(particles: Particle[], dt: number): void {
  let write = 0;
  for (const particle of particles) {
    particle.age += dt;
    if (particle.age >= particle.lifetime) continue;
    particle.vy += PARTICLES.gravity * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particles[write++] = particle;
  }
  particles.length = write;
}

/** Deckkraft: voll, dann linear auf 0 über den letzten Teil der Lebensdauer. */
export function particleOpacity(particle: Particle): number {
  const fadeStart = particle.lifetime * (1 - PARTICLES.fadeFraction);
  if (particle.age <= fadeStart) return 1;
  const fadeLength = particle.lifetime - fadeStart;
  return Math.max(1 - (particle.age - fadeStart) / fadeLength, 0);
}
