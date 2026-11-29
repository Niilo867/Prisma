import { describe, expect, it } from 'vitest';
import { BRICK, CAPSULE_LOOK, PARTICLES } from '../../src/config';
import type { StepEvents } from '../../src/core/game';
import { Game } from '../../src/core/game';
import { createRng } from '../../src/core/rng';
import { cubicBezier, ease } from '../../src/render/easing';
import { Effects, fadeDuration } from '../../src/render/effects';
import {
  particleOpacity,
  spawnBurst,
  updateParticles,
  type Burst,
  type Particle,
} from '../../src/render/particles';

const BURST: Burst = { x: 300, y: 200, dirX: 0, dirY: -1, maxHp: 2 };

function events(destroyed: StepEvents['bricksDestroyed']): StepEvents {
  return {
    bricksHit: [],
    bricksDestroyed: destroyed,
    capsulesDropped: [],
    powerUpsCaught: [],
    powerUpsExpired: [],
    shotsFired: 0,
    paddleHits: 0,
    wallHits: 0,
    ballsLost: 0,
    lifeLost: false,
    levelCleared: false,
    gameOver: false,
  };
}

describe('Easing', () => {
  it('beginnt bei 0 und endet bei 1', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
  });

  it('läuft monoton', () => {
    let previous = 0;
    for (let t = 0.01; t <= 1; t += 0.01) {
      const value = ease(t);
      expect(value).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = value;
    }
  });

  it('startet schnell: nach einem Drittel der Zeit ist der Grossteil geschafft', () => {
    expect(ease(1 / 3)).toBeGreaterThan(0.7);
  });

  it('linear bleibt linear', () => {
    const linear = cubicBezier(0, 0, 1, 1);
    for (const t of [0.1, 0.25, 0.5, 0.9]) expect(linear(t)).toBeCloseTo(t, 5);
  });
});

describe('Partikel', () => {
  it('erzeugt PARTICLES.countPerBrick pro Block in den Farben der HP-Stufe', () => {
    const particles: Particle[] = [];
    spawnBurst(particles, BURST, createRng(1));
    expect(particles).toHaveLength(PARTICLES.countPerBrick);
    const light = particles.filter((p) => p.tone === '--color-yellow-300').length;
    const fill = particles.filter((p) => p.tone === '--color-yellow-500').length;
    expect(light + fill).toBe(PARTICLES.countPerBrick);
    expect(light).toBe(Math.round(PARTICLES.countPerBrick * PARTICLES.lightShare));
  });

  it('bleibt in den Grenzen der Motion-Spec', () => {
    const particles: Particle[] = [];
    spawnBurst(particles, BURST, createRng(2));
    for (const p of particles) {
      expect(p.size).toBeGreaterThanOrEqual(PARTICLES.minSize);
      expect(p.size).toBeLessThan(PARTICLES.maxSize);
      expect(p.lifetime).toBeGreaterThanOrEqual(PARTICLES.minLifetime);
      expect(p.lifetime).toBeLessThan(PARTICLES.maxLifetime);
      const speed = Math.hypot(p.vx, p.vy);
      expect(speed).toBeGreaterThanOrEqual(PARTICLES.minSpeed - 1e-9);
      expect(speed).toBeLessThan(PARTICLES.maxSpeed);
    }
  });

  it('ein Teil fliegt im Kegel um die Aufprallrichtung', () => {
    const particles: Particle[] = [];
    spawnBurst(particles, BURST, createRng(3));
    const directed = Math.round(PARTICLES.countPerBrick * PARTICLES.directedShare);
    for (const p of particles.slice(0, directed)) {
      const angle = Math.atan2(p.vy, p.vx);
      const offset = Math.abs(angle - Math.atan2(-1, 0));
      expect(offset).toBeLessThanOrEqual(PARTICLES.spread + 1e-9);
    }
  });

  it('verwirft über der Obergrenze die ältesten', () => {
    const particles: Particle[] = [];
    const rng = createRng(4);
    spawnBurst(particles, { ...BURST, maxHp: 1 }, rng);
    const bursts = Math.ceil(PARTICLES.maxConcurrent / PARTICLES.countPerBrick) + 2;
    for (let i = 0; i < bursts; i++) spawnBurst(particles, { ...BURST, maxHp: 3 }, rng);
    expect(particles).toHaveLength(PARTICLES.maxConcurrent);
    // Die blauen des ersten Blocks sind die ältesten und als erste weg.
    expect(particles.some((p) => p.tone.includes('blue'))).toBe(false);
  });

  it('fallen mit der Schwerkraft und verschwinden nach ihrer Lebensdauer', () => {
    const particles: Particle[] = [];
    spawnBurst(particles, BURST, createRng(5));
    const first = particles[0];
    if (!first) throw new Error('keine Partikel');
    const vy = first.vy;
    updateParticles(particles, 0.01);
    expect(first.vy).toBeCloseTo(vy + PARTICLES.gravity * 0.01);
    updateParticles(particles, PARTICLES.maxLifetime);
    expect(particles).toHaveLength(0);
  });

  it('blenden erst über die letzten 40 Prozent aus', () => {
    const particle: Particle = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      age: 0,
      lifetime: 1,
      tone: '--ball',
    };
    expect(particleOpacity(particle)).toBe(1);
    particle.age = 1 - PARTICLES.fadeFraction;
    expect(particleOpacity(particle)).toBeCloseTo(1);
    particle.age = 1 - PARTICLES.fadeFraction / 2;
    expect(particleOpacity(particle)).toBeCloseTo(0.5);
    particle.age = 1;
    expect(particleOpacity(particle)).toBe(0);
  });
});

describe('Effekte', () => {
  const destroyed = [{ x: 100, y: 100, maxHp: 1, points: 50, dirX: 0, dirY: -1 }];

  it('ein zerstörter Block erzeugt Partikel und eine Zerfallsanimation', () => {
    const effects = new Effects(createRng(1));
    effects.absorb(events(destroyed), false);
    expect(effects.particles).toHaveLength(PARTICLES.countPerBrick);
    expect(effects.fading).toHaveLength(1);
    expect(effects.fading[0]?.x).toBe(100 - BRICK.width / 2);

    effects.update(BRICK.destroyDuration, false, false);
    expect(effects.fading).toHaveLength(0);
  });

  it('Reduced Motion: keine Partikel, nur der kurze Flash', () => {
    const effects = new Effects(createRng(1));
    effects.absorb(events(destroyed), true);
    expect(effects.particles).toHaveLength(0);
    expect(effects.fading).toHaveLength(1);
    expect(fadeDuration(true)).toBe(BRICK.hitFlashDuration);
    effects.update(BRICK.hitFlashDuration, false, true);
    expect(effects.fading).toHaveLength(0);
  });

  it('Laser-Aufsätze blenden in CAPSULE_LOOK.muzzleFadeIn ein und sofort aus', () => {
    const effects = new Effects(createRng(1));
    effects.update(CAPSULE_LOOK.muzzleFadeIn / 2, true, false);
    expect(effects.muzzle).toBeCloseTo(0.5);
    effects.update(CAPSULE_LOOK.muzzleFadeIn, true, false);
    expect(effects.muzzle).toBe(1);
    effects.update(0.01, false, false);
    expect(effects.muzzle).toBe(0);
  });

  it('clear räumt das Feld', () => {
    const effects = new Effects(createRng(1));
    effects.absorb(events(destroyed), false);
    effects.clear();
    expect(effects.particles).toHaveLength(0);
    expect(effects.fading).toHaveLength(0);
  });
});

describe('Aufprallrichtung im Ereignis', () => {
  it('zeigt bei einem Balltreffer in Flugrichtung vor dem Abprall', () => {
    const game = new Game([{ name: 'Mitte', rows: [[0, 0, 0, 0, 1, 1, 0, 0, 0, 0]] }], {
      dropChance: 0,
    });
    game.startGame();
    game.handleInput({ axis: 0, targetX: null, launch: true, fire: false, pause: false });
    for (let i = 0; i < 600; i++) {
      const step = game.step(1 / 120);
      const hit = step.bricksDestroyed[0];
      if (hit) {
        expect(hit.dirY).toBeCloseTo(-1);
        expect(Math.hypot(hit.dirX, hit.dirY)).toBeCloseTo(1);
        return;
      }
    }
    throw new Error('Block wurde nicht getroffen');
  });
});
