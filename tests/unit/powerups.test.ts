import { describe, expect, it } from 'vitest';
import { BALL, LASER, PADDLE, POWERUP } from '../../src/config';
import { createRng } from '../../src/core/rng';
import type { Ball } from '../../src/entities/ball';
import { fireSalvo, isBulletGone, updateBullet } from '../../src/entities/bullet';
import { createPaddle } from '../../src/entities/paddle';
import {
  createCapsule,
  pickPowerUp,
  POWERUP_KINDS,
  rollDrop,
  updateCapsule,
  type PowerUpKind,
} from '../../src/entities/powerup';
import {
  activateTimed,
  closestToPaddle,
  createPowerUpState,
  laserReady,
  resetPowerUps,
  slowMultiplier,
  splitBall,
  tickTimers,
  updateSlowBlend,
} from '../../src/systems/powerups';

const STEP = 1 / 120;

function movingBall(x: number, y: number, vx: number, vy: number): Ball {
  return { x, y, vx, vy, speed: Math.hypot(vx, vy), docked: false };
}

function angleFromVertical(ball: Ball): number {
  return Math.atan2(ball.vx, ball.vy <= 0 ? -ball.vy : ball.vy);
}

describe('Drops', () => {
  it('sind bei gleichem Seed reproduzierbar', () => {
    const a = createRng(42);
    const b = createRng(42);
    const left = Array.from({ length: 200 }, () => rollDrop(a, POWERUP.dropChance));
    const right = Array.from({ length: 200 }, () => rollDrop(b, POWERUP.dropChance));
    expect(left).toEqual(right);
  });

  it('treffen die Drop-Chance im Mittel', () => {
    const rng = createRng(7);
    const rolls = 20_000;
    let drops = 0;
    for (let i = 0; i < rolls; i++) if (rollDrop(rng, POWERUP.dropChance)) drops++;
    expect(drops / rolls).toBeCloseTo(POWERUP.dropChance, 2);
  });

  it('gibt bei Chance 0 nie etwas und bei Chance 1 immer', () => {
    const rng = createRng(3);
    for (let i = 0; i < 500; i++) {
      expect(rollDrop(rng, 0)).toBeNull();
      expect(rollDrop(rng, 1)).not.toBeNull();
    }
  });

  it('verteilt die Arten nach Gewicht, Extraleben bleibt selten', () => {
    const rng = createRng(11);
    const picks = 50_000;
    const counts = Object.fromEntries(POWERUP_KINDS.map((kind) => [kind, 0])) as Record<
      PowerUpKind,
      number
    >;
    for (let i = 0; i < picks; i++) counts[pickPowerUp(rng)]++;

    const total = POWERUP_KINDS.reduce((sum, kind) => sum + POWERUP.weights[kind], 0);
    for (const kind of POWERUP_KINDS) {
      expect(counts[kind] / picks).toBeCloseTo(POWERUP.weights[kind] / total, 2);
    }
    expect(counts.life).toBeLessThan(counts.slow);
  });
});

describe('Kapsel', () => {
  it('fällt mit fester Geschwindigkeit', () => {
    const capsule = createCapsule(100, 200, 'wide');
    updateCapsule(capsule, 0.5);
    expect(capsule.y).toBeCloseTo(200 + POWERUP.fallSpeed * 0.5);
    expect(capsule.x).toBe(100);
  });
});

describe('Laufzeiten', () => {
  it('ein erneuter Pickup verlängert, statt zu stapeln', () => {
    const state = createPowerUpState();
    activateTimed(state, 'wide');
    tickTimers(state, 5);
    activateTimed(state, 'wide');
    expect(state.timers.wide).toBeCloseTo(POWERUP.durations.wide * 2 - 5);
  });

  it('meldet den Ablauf genau einmal', () => {
    const state = createPowerUpState();
    activateTimed(state, 'laser');
    let expired = 0;
    const steps = Math.ceil(POWERUP.durations.laser / STEP) + 10;
    for (let i = 0; i < steps; i++) {
      expired += tickTimers(state, STEP).filter((kind) => kind === 'laser').length;
    }
    expect(expired).toBe(1);
    expect(state.timers.laser).toBe(0);
  });

  it('reset schaltet alles ohne Übergang ab', () => {
    const state = createPowerUpState();
    activateTimed(state, 'slow');
    state.slowBlend = 1;
    state.laserCooldown = 0.2;
    resetPowerUps(state);
    expect(state.timers).toEqual({ wide: 0, laser: 0, slow: 0 });
    expect(state.slowBlend).toBe(0);
    expect(state.laserCooldown).toBe(0);
  });
});

describe('Slow Motion', () => {
  it('blendet in POWERUP.slowRamp auf den Zielfaktor und zurück', () => {
    const state = createPowerUpState();
    activateTimed(state, 'slow');

    updateSlowBlend(state, POWERUP.slowRamp / 2);
    expect(slowMultiplier(state)).toBeCloseTo(1 - (1 - POWERUP.slowFactor) / 2);

    updateSlowBlend(state, POWERUP.slowRamp);
    expect(slowMultiplier(state)).toBeCloseTo(POWERUP.slowFactor);

    tickTimers(state, POWERUP.durations.slow);
    updateSlowBlend(state, POWERUP.slowRamp);
    expect(slowMultiplier(state)).toBe(1);
  });
});

describe('Laser', () => {
  it('feuert nur, solange er aktiv ist', () => {
    const state = createPowerUpState();
    expect(laserReady(state, STEP, true)).toBe(false);
    activateTimed(state, 'laser');
    expect(laserReady(state, STEP, false)).toBe(true);
  });

  it('hält den Cooldown ein', () => {
    const state = createPowerUpState();
    activateTimed(state, 'laser');
    let salvos = 0;
    const duration = 2;
    for (let t = 0; t < duration; t += STEP) if (laserReady(state, STEP, false)) salvos++;
    expect(salvos).toBe(Math.ceil(duration / LASER.cooldown));
  });

  it('ohne Auto-Fire nur auf Anforderung', () => {
    const state = createPowerUpState();
    activateTimed(state, 'laser');
    expect(laserReady(state, STEP, false, false)).toBe(false);
    expect(laserReady(state, STEP, true, false)).toBe(true);
  });

  it('eine Salve kommt aus beiden Aufsätzen über dem Paddle', () => {
    const paddle = createPaddle();
    const shots = fireSalvo(paddle);
    expect(shots).toHaveLength(LASER.shotsPerSalvo);
    const [left, right] = shots;
    expect(left?.x).toBeCloseTo(paddle.x - PADDLE.width / 2 + LASER.muzzleWidth / 2);
    expect(right?.x).toBeCloseTo(paddle.x + PADDLE.width / 2 - LASER.muzzleWidth / 2);
    for (const shot of shots) expect(shot.y + LASER.height).toBeLessThanOrEqual(PADDLE.y);
  });

  it('Schüsse fliegen nach oben aus dem Feld', () => {
    const [shot] = fireSalvo(createPaddle());
    if (!shot) throw new Error('kein Schuss');
    let steps = 0;
    while (!isBulletGone(shot) && steps < 10_000) {
      updateBullet(shot, STEP);
      steps++;
    }
    expect(isBulletGone(shot)).toBe(true);
    expect(steps).toBeLessThan(PADDLE.y / (LASER.speed * STEP) + 10);
  });
});

describe('Multiball', () => {
  it('geht vom Ball aus, der dem Paddle am nächsten ist', () => {
    const balls = [movingBall(300, 200, 0, -400), movingBall(300, 650, 0, -400)];
    expect(closestToPaddle(balls, 300)).toBe(1);
  });

  it('bei Gleichstand gewinnt der kleinere Index', () => {
    const balls = [movingBall(250, 600, 0, -400), movingBall(350, 600, 0, -400)];
    expect(closestToPaddle(balls, 300)).toBe(0);
  });

  it('erzeugt zwei Bälle, symmetrisch um die Flugrichtung versetzt', () => {
    const source = movingBall(300, 500, 0, -420);
    const spawned = splitBall([source], 300);
    expect(spawned).toHaveLength(2);
    const angles = spawned.map(angleFromVertical);
    expect(angles[0]).toBeCloseTo(-POWERUP.multiSpread);
    expect(angles[1]).toBeCloseTo(POWERUP.multiSpread);
    for (const ball of spawned) {
      expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(420);
      expect(ball.vy).toBeLessThan(0);
      expect(ball.x).toBe(source.x);
    }
  });

  it('behält die vertikale Richtung eines fallenden Balls', () => {
    const spawned = splitBall([movingBall(300, 500, 0, 420)], 300);
    for (const ball of spawned) expect(ball.vy).toBeGreaterThan(0);
  });

  it('kein neuer Ball fliegt flacher als der maximale Abprallwinkel', () => {
    const angle = BALL.maxBounceAngle;
    const source = movingBall(300, 500, Math.sin(angle) * 420, -Math.cos(angle) * 420);
    const spawned = splitBall([source], 300);
    const angles = spawned.map(angleFromVertical);
    for (const a of angles) expect(Math.abs(a)).toBeLessThanOrEqual(angle + 1e-9);
    // Das Paar wird verschoben, der Abstand bleibt.
    expect((angles[1] ?? 0) - (angles[0] ?? 0)).toBeCloseTo(2 * POWERUP.multiSpread);
  });

  it('überschreitet BALL.maxCount nie', () => {
    const balls = Array.from({ length: BALL.maxCount - 1 }, (_, i) =>
      movingBall(100 + i * 40, 400, 0, -400),
    );
    expect(splitBall(balls, 300)).toHaveLength(1);
    const full = [...balls, movingBall(50, 400, 0, -400)];
    expect(splitBall(full, 300)).toHaveLength(0);
  });

  it('teilt keinen Ball, der noch auf dem Paddle liegt', () => {
    const docked: Ball = { x: 300, y: 720, vx: 0, vy: 0, speed: 420, docked: true };
    expect(splitBall([docked], 300)).toHaveLength(0);
  });
});
