import { describe, expect, it } from 'vitest';
import { LIVES, SCORING } from '../../src/config';
import {
  createScoreState,
  grantExtraLife,
  loseLife,
  pointsForHp,
  registerBrickDestroyed,
  registerPaddleHit,
} from '../../src/systems/scoring';

describe('Punkte', () => {
  it('folgt der Tabelle aus dem Design', () => {
    expect(pointsForHp(1)).toBe(50);
    expect(pointsForHp(2)).toBe(100);
    expect(pointsForHp(3)).toBe(150);
  });

  it('gibt für unbekannte Stufen nichts', () => {
    expect(pointsForHp(4)).toBe(0);
  });

  it('der erste Block nach Paddle-Kontakt zählt einfach', () => {
    const state = createScoreState();
    expect(registerBrickDestroyed(state, 1)).toBe(50);
    expect(state.score).toBe(50);
  });
});

describe('Combo', () => {
  it('steigt mit jedem Block und multipliziert die Punkte', () => {
    const state = createScoreState();
    const points = [1, 2, 3, 4, 5].map(() => registerBrickDestroyed(state, 1));
    expect(points).toEqual([50, 100, 150, 200, 250]);
    expect(state.score).toBe(750);
  });

  it('bleibt bei fünf stehen', () => {
    const state = createScoreState();
    for (let i = 0; i < 10; i++) registerBrickDestroyed(state, 1);
    expect(state.combo).toBe(SCORING.comboMax);
    expect(registerBrickDestroyed(state, 1)).toBe(50 * SCORING.comboMax);
  });

  it('fällt bei Paddle-Kontakt zurück', () => {
    const state = createScoreState();
    registerBrickDestroyed(state, 1);
    registerBrickDestroyed(state, 1);
    expect(state.combo).toBe(3);

    registerPaddleHit(state);
    expect(state.combo).toBe(SCORING.comboMin);
    expect(registerBrickDestroyed(state, 2)).toBe(100);
  });

  it('fällt auch bei einem verlorenen Leben zurück', () => {
    const state = createScoreState();
    registerBrickDestroyed(state, 1);
    loseLife(state);
    expect(state.combo).toBe(SCORING.comboMin);
  });
});

describe('Leben', () => {
  it('startet mit drei und endet bei null', () => {
    const state = createScoreState();
    expect(state.lives).toBe(LIVES.start);
    expect(loseLife(state)).toBe(true);
    expect(loseLife(state)).toBe(true);
    expect(loseLife(state)).toBe(false);
    expect(state.lives).toBe(0);
  });

  it('geht nicht unter null', () => {
    const state = createScoreState();
    for (let i = 0; i < 10; i++) loseLife(state);
    expect(state.lives).toBe(0);
  });

  it('das Extraleben zählt bis zum Maximum', () => {
    const state = createScoreState();
    expect(grantExtraLife(state)).toBe('life');
    expect(state.lives).toBe(LIVES.start + 1);
    expect(grantExtraLife(state)).toBe('life');
    expect(state.lives).toBe(LIVES.max);
  });

  it('bei vollen Leben gibt es Punkte statt eines Lebens', () => {
    const state = createScoreState();
    state.lives = LIVES.max;
    expect(grantExtraLife(state)).toBe('points');
    expect(state.lives).toBe(LIVES.max);
    expect(state.score).toBe(SCORING.extraLifeAtMaxPoints);
  });
});
