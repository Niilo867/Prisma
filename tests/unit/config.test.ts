import { describe, expect, it } from 'vitest';
import {
  BALL,
  BRICK,
  FIELD,
  GRID_WIDTH,
  LASER,
  LEVELS,
  LIVES,
  LOOP,
  PADDLE,
  PARTICLES,
  POWERUP,
  SCORING,
} from '../../src/config';

describe('Feldgeometrie', () => {
  it('Blockraster passt exakt in die logische Feldbreite', () => {
    expect(GRID_WIDTH).toBe(FIELD.width);
  });

  it('alle Blockreihen liegen oberhalb des Paddles', () => {
    const gridBottom = BRICK.top + BRICK.maxRows * (BRICK.height + BRICK.gap) - BRICK.gap;
    expect(gridBottom).toBeLessThan(PADDLE.y - BALL.radius * 2);
  });

  it('Paddle passt in jeder Breite ins Feld und lässt Platz darunter', () => {
    expect(PADDLE.widthWide).toBeGreaterThan(PADDLE.width);
    expect(PADDLE.widthWide).toBeLessThanOrEqual(FIELD.width - 2 * BRICK.margin);
    expect(PADDLE.y + PADDLE.height).toBeLessThan(FIELD.height);
  });
});

describe('Physik-Invarianten', () => {
  it('kein Tunneling: Schrittweite bei Maximaltempo bleibt unter Ballradius', () => {
    const stepDistance = BALL.maxSpeed / LOOP.physicsHz;
    expect(stepDistance).toBeLessThan(BALL.radius);
    expect(stepDistance).toBeLessThan(BRICK.height);
  });

  it('Level-Skalierung überschreitet die harte Obergrenze nicht', () => {
    const lastLevelSpeed = BALL.startSpeed * BALL.speedPerLevel ** (LEVELS.count - 1);
    expect(lastLevelSpeed).toBeLessThanOrEqual(BALL.maxSpeed);
  });

  it('Abprallwinkel bleibt unter der Waagerechten', () => {
    expect(BALL.maxBounceAngle).toBeLessThan(Math.PI / 2);
  });
});

describe('Regelwerte', () => {
  it('die Punktetabelle deckt genau die HP-Spanne der Blöcke ab', () => {
    const tiers = Object.keys(SCORING.pointsByHp).map(Number);
    expect(Math.min(...tiers)).toBe(BRICK.minHp);
    expect(Math.max(...tiers)).toBe(BRICK.maxHp);
    expect(tiers).toHaveLength(BRICK.maxHp - BRICK.minHp + 1);
    expect(Object.values(SCORING.pointsByHp).every((points) => points > 0)).toBe(true);
  });

  it('Leben und Combo haben gültige Grenzen', () => {
    expect(LIVES.start).toBeLessThanOrEqual(LIVES.max);
    expect(SCORING.comboMin).toBeLessThan(SCORING.comboMax);
  });

  it('fünf Power-ups, alle mit positivem Gewicht', () => {
    const weights = Object.values(POWERUP.weights);
    expect(weights).toHaveLength(5);
    expect(weights.every((w) => w > 0)).toBe(true);
  });

  it('zeitbasierte Power-ups haben eine Dauer, sofortige nicht', () => {
    expect(Object.keys(POWERUP.durations).sort()).toEqual(['laser', 'slow', 'wide']);
    expect(Object.values(POWERUP.durations).every((d) => d > 0)).toBe(true);
  });

  it('Drop-Chance ist eine Wahrscheinlichkeit', () => {
    expect(POWERUP.dropChance).toBeGreaterThan(0);
    expect(POWERUP.dropChance).toBeLessThan(1);
  });

  it('Laser feuert automatisch, damit Tap nur bewegt', () => {
    expect(LASER.autoFire).toBe(true);
    expect(LASER.cooldown).toBeGreaterThan(0);
  });

  it('Partikelbudget deckt mehrere Blöcke gleichzeitig', () => {
    expect(PARTICLES.maxConcurrent).toBeGreaterThanOrEqual(PARTICLES.countPerBrick * 10);
  });
});
