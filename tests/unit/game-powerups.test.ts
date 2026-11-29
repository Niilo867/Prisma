import { describe, expect, it } from 'vitest';
import { BALL, BRICK, FIELD, LIVES, PADDLE, POWERUP, SCORING } from '../../src/config';
import { Game, type StepEvents } from '../../src/core/game';
import { speedForLevel } from '../../src/entities/ball';
import { createCapsule, type PowerUpKind } from '../../src/entities/powerup';
import type { InputSnapshot } from '../../src/input/input-state';
import type { LevelDefinition } from '../../src/levels/schema';

const STEP = 1 / 120;

const IDLE: InputSnapshot = { axis: 0, targetX: null, launch: false, fire: false, pause: false };

/**
 * Ein Block links oben. Der Ball startet in der Mitte senkrecht und pendelt zwischen
 * Paddle und Decke, ohne ihn je zu treffen — ein stabiler Zustand "playing".
 */
const CORNER: LevelDefinition = { name: 'Ecke', rows: [[1]] };

function playingGame(level: LevelDefinition = CORNER, dropChance = 0): Game {
  const game = new Game([level], { dropChance, seed: 5 });
  game.startGame();
  game.handleInput({ ...IDLE, launch: true });
  return game;
}

/** Lässt eine Kapsel direkt über dem Paddle fallen und wartet, bis sie gefangen ist. */
function catchPowerUp(game: Game, kind: PowerUpKind): StepEvents {
  game.capsules.push(createCapsule(game.paddle.x, PADDLE.y - POWERUP.capsuleHeight, kind));
  for (let i = 0; i < 120; i++) {
    game.handleInput({ ...IDLE, targetX: game.paddle.x });
    const events = game.step(STEP);
    if (events.powerUpsCaught.length > 0) return events;
  }
  throw new Error(`Kapsel ${kind} wurde nicht gefangen`);
}

function run(game: Game, seconds: number, input: Partial<InputSnapshot> = {}): StepEvents[] {
  const all: StepEvents[] = [];
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    game.handleInput({ ...IDLE, targetX: game.paddle.x, ...input });
    all.push(game.step(STEP));
  }
  return all;
}

describe('Kapseln im Spiel', () => {
  it('jeder zerstörte Block droppt bei Chance 1 eine Kapsel an seiner Mitte', () => {
    // Block direkt über der Startposition des Balls.
    const level: LevelDefinition = { name: 'Mitte', rows: [[0, 0, 0, 0, 1, 1, 0, 0, 0, 0]] };
    const game = playingGame(level, 1);
    const events = run(game, 2);
    const dropped = events.flatMap((e) => e.capsulesDropped);
    const destroyed = events.flatMap((e) => e.bricksDestroyed);
    expect(destroyed.length).toBeGreaterThan(0);
    expect(dropped).toHaveLength(destroyed.length);
    expect(dropped[0]?.x).toBeCloseTo(destroyed[0]?.x ?? Number.NaN);
    expect(dropped[0]?.y).toBeCloseTo(BRICK.top + BRICK.height / 2);
  });

  it('gleicher Seed, gleiche Eingaben: gleiche Drops', () => {
    const level: LevelDefinition = {
      name: 'Reihe',
      rows: [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      ],
    };
    const drops = (): string[] => {
      const game = new Game([level], { seed: 99, dropChance: 0.5 });
      game.startGame();
      game.handleInput({ ...IDLE, launch: true });
      return run(game, 6, { targetX: 280 })
        .flatMap((e) => e.capsulesDropped)
        .map((c) => `${c.kind}@${c.x.toFixed(1)}`);
    };
    const first = drops();
    expect(first.length).toBeGreaterThan(0);
    expect(drops()).toEqual(first);
  });

  it('eine verpasste Kapsel verschwindet unten', () => {
    const game = playingGame();
    game.capsules.push(createCapsule(40, 300, 'wide'));
    run(game, (FIELD.height - 300) / POWERUP.fallSpeed + 0.5);
    expect(game.capsules).toHaveLength(0);
    expect(game.powerUps.timers.wide).toBe(0);
  });
});

describe('Breites Paddle', () => {
  it('wächst nach dem Fangen und schrumpft nach Ablauf', () => {
    const game = playingGame();
    catchPowerUp(game, 'wide');
    run(game, PADDLE.resizeDuration + 0.05);
    expect(game.paddle.width).toBe(PADDLE.widthWide);

    const expired = run(game, POWERUP.durations.wide).flatMap((e) => e.powerUpsExpired);
    expect(expired).toEqual(['wide']);
    run(game, PADDLE.resizeDuration + 0.05);
    expect(game.paddle.width).toBe(PADDLE.width);
  });
});

describe('Multiball', () => {
  it('bringt zwei zusätzliche Bälle ins Spiel', () => {
    const game = playingGame();
    run(game, 0.5);
    catchPowerUp(game, 'multi');
    expect(game.balls).toHaveLength(3);
  });

  it('ein verlorener Ball kostet kein Leben, solange einer übrig ist', () => {
    const game = playingGame();
    // Ein zweiter Ball fällt weit neben dem Paddle; der senkrechte in der Mitte bleibt.
    const speed = speedForLevel(1);
    game.balls.push({ x: 40, y: 700, vx: 0, vy: speed, speed, docked: false });
    const events = run(game, 1, { targetX: 300 });
    expect(events.some((e) => e.ballsLost > 0)).toBe(true);
    expect(events.some((e) => e.lifeLost)).toBe(false);
    expect(game.score.lives).toBe(LIVES.start);
    expect(game.balls.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Slow Motion', () => {
  it('bremst alle Bälle auf POWERUP.slowFactor und gibt das Tempo zurück', () => {
    const game = playingGame();
    const base = speedForLevel(1);
    catchPowerUp(game, 'slow');
    run(game, POWERUP.slowRamp + 0.05);
    for (const ball of game.balls) {
      expect(ball.speed).toBeCloseTo(base * POWERUP.slowFactor);
      expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(base * POWERUP.slowFactor);
    }

    run(game, POWERUP.durations.slow + POWERUP.slowRamp);
    for (const ball of game.balls) expect(ball.speed).toBeCloseTo(base);
  });

  it('Kapseln fallen trotzdem mit voller Geschwindigkeit', () => {
    const game = playingGame();
    catchPowerUp(game, 'slow');
    run(game, POWERUP.slowRamp + 0.05);
    game.capsules.push(createCapsule(40, 200, 'wide'));
    run(game, 1);
    expect(game.capsules[0]?.y).toBeCloseTo(200 + POWERUP.fallSpeed, 0);
  });
});

describe('Extraleben', () => {
  it('gibt ein Leben dazu', () => {
    const game = playingGame();
    const events = catchPowerUp(game, 'life');
    expect(events.powerUpsCaught[0]).toEqual({ kind: 'life', result: 'life' });
    expect(game.score.lives).toBe(LIVES.start + 1);
  });

  it('gibt bei vollen Leben Punkte statt eines Lebens', () => {
    const game = playingGame();
    game.score.lives = LIVES.max;
    const before = game.score.score;
    const events = catchPowerUp(game, 'life');
    expect(events.powerUpsCaught[0]).toEqual({ kind: 'life', result: 'points' });
    expect(game.score.lives).toBe(LIVES.max);
    expect(game.score.score).toBe(before + SCORING.extraLifeAtMaxPoints);
  });
});

describe('Laser', () => {
  it('feuert automatisch und zerstört Blöcke über dem Paddle', () => {
    const game = playingGame();
    catchPowerUp(game, 'laser');
    // Linker Aufsatz unter dem Block in Spalte 0.
    const events = run(game, 1.5, { targetX: BRICK.margin + PADDLE.width / 2 });
    expect(events.reduce((sum, e) => sum + e.shotsFired, 0)).toBeGreaterThan(0);
    const destroyed = events.flatMap((e) => e.bricksDestroyed);
    expect(destroyed).toHaveLength(1);
    expect(events.some((e) => e.levelCleared)).toBe(true);
  });

  it('Laserpunkte fliessen in den Score wie Ballpunkte', () => {
    const game = playingGame();
    catchPowerUp(game, 'laser');
    const events = run(game, 1.5, { targetX: BRICK.margin + PADDLE.width / 2 });
    const sum = events.flatMap((e) => e.bricksDestroyed).reduce((s, b) => s + b.points, 0);
    expect(game.score.score).toBe(sum);
  });

  it('feuert nicht ohne Power-up', () => {
    const game = playingGame();
    const events = run(game, 1, { fire: true });
    expect(events.reduce((sum, e) => sum + e.shotsFired, 0)).toBe(0);
    expect(game.bullets).toHaveLength(0);
  });
});

describe('Lebensverlust und Levelstart', () => {
  it('setzen alle Power-ups ohne Übergang zurück', () => {
    const game = playingGame();
    catchPowerUp(game, 'wide');
    catchPowerUp(game, 'laser');
    catchPowerUp(game, 'slow');
    game.capsules.push(createCapsule(40, 200, 'multi'));

    // Paddle aus dem Weg: der Ball geht verloren.
    const events = run(game, 6, { targetX: FIELD.width - PADDLE.widthWide / 2 });
    expect(events.some((e) => e.lifeLost)).toBe(true);
    expect(game.powerUps.timers).toEqual({ wide: 0, laser: 0, slow: 0 });
    expect(game.powerUps.slowBlend).toBe(0);
    expect(game.paddle.width).toBe(PADDLE.width);
    expect(game.capsules).toHaveLength(0);
    expect(game.bullets).toHaveLength(0);
    expect(game.balls).toHaveLength(1);
    expect(game.balls[0]?.speed).toBe(speedForLevel(1));
  });

  it('hält die Ballzahl auch bei wiederholtem Multiball unter BALL.maxCount', () => {
    const game = playingGame();
    run(game, 0.5);
    for (let i = 0; i < 6; i++) catchPowerUp(game, 'multi');
    expect(game.balls.length).toBeLessThanOrEqual(BALL.maxCount);
  });
});
