import { BRICK, CAPSULE_LOOK } from '../config';
import type { StepEvents } from '../core/game';
import type { Rng } from '../core/rng';
import { spawnBurst, updateParticles, type Particle } from './particles';

/** Ein Block in seiner Zerstörungsanimation. Linke obere Ecke wie im Spiel. */
export interface FadingBrick {
  readonly x: number;
  readonly y: number;
  readonly maxHp: number;
  age: number;
}

/**
 * Alles, was nur fürs Auge da ist und Zeit braucht: Partikel, zerfallende Blöcke,
 * Einblenden der Laser-Aufsätze, Kapsel-Puls. Die Spiellogik weiss davon nichts;
 * gefüttert wird aus den StepEvents, die Zeit ist die echte Frame-Zeit.
 *
 * Reduced Motion: keine Partikel und kein Wachsen, stattdessen ein kurzer Flash des
 * Block-Rechtecks (Motion-Spec). Das Spiel selbst bleibt unverändert.
 */
export class Effects {
  readonly particles: Particle[] = [];
  readonly fading: FadingBrick[] = [];
  /** Laufende Zeit für periodische Animationen wie den Kapsel-Puls. */
  time = 0;
  /** Einblenden der Laser-Aufsätze, 0 bis 1. */
  muzzle = 0;

  constructor(private readonly rng: Rng) {}

  /** Ereignisse eines Physikschritts übernehmen. */
  absorb(events: StepEvents, reducedMotion: boolean): void {
    for (const brick of events.bricksDestroyed) {
      this.fading.push({
        x: brick.x - BRICK.width / 2,
        y: brick.y - BRICK.height / 2,
        maxHp: brick.maxHp,
        age: 0,
      });
      if (!reducedMotion) {
        spawnBurst(
          this.particles,
          { x: brick.x, y: brick.y, dirX: brick.dirX, dirY: brick.dirY, maxHp: brick.maxHp },
          this.rng,
        );
      }
    }
  }

  /** Einmal pro Frame mit der echten Frame-Zeit. */
  update(dt: number, laserActive: boolean, reducedMotion: boolean): void {
    this.time += dt;
    updateParticles(this.particles, dt);

    const duration = fadeDuration(reducedMotion);
    let write = 0;
    for (const brick of this.fading) {
      brick.age += dt;
      if (brick.age < duration) this.fading[write++] = brick;
    }
    this.fading.length = write;

    if (reducedMotion) {
      this.muzzle = laserActive ? 1 : 0;
    } else if (laserActive) {
      this.muzzle = Math.min(this.muzzle + dt / CAPSULE_LOOK.muzzleFadeIn, 1);
    } else {
      this.muzzle = 0;
    }
  }

  /** Neues Level, neues Spiel: nichts Altes soll über das Feld fliegen. */
  clear(): void {
    this.particles.length = 0;
    this.fading.length = 0;
    this.muzzle = 0;
  }
}

/** Zerfall über BRICK.destroyDuration, bei Reduced Motion nur der kurze Flash. */
export function fadeDuration(reducedMotion: boolean): number {
  return reducedMotion ? BRICK.hitFlashDuration : BRICK.destroyDuration;
}
