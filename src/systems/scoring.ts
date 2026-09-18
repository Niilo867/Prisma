import { LIVES, SCORING } from '../config';

/**
 * Punkte, Combo und Leben.
 *
 * Der Combo-Multiplikator ist **global**, nicht einer pro Ball: bei Multiball wäre
 * eine Buchhaltung pro Ball im HUD nicht darstellbar (siehe DECISIONS.md). Er steigt
 * mit jedem zerstörten Block und fällt bei jedem Paddle-Kontakt zurück.
 */
export interface ScoreState {
  score: number;
  /** Multiplikator für den nächsten zerstörten Block, 1 bis 5. */
  combo: number;
  lives: number;
}

export function createScoreState(): ScoreState {
  return { score: 0, combo: SCORING.comboMin, lives: LIVES.start };
}

/** Punkte einer HP-Stufe, ohne Combo. */
export function pointsForHp(maxHp: number): number {
  const table = SCORING.pointsByHp as Readonly<Record<number, number | undefined>>;
  return table[maxHp] ?? 0;
}

/**
 * Verbucht einen zerstörten Block und gibt die vergebenen Punkte zurück.
 * Der Multiplikator gilt für diesen Block und steigt danach.
 */
export function registerBrickDestroyed(state: ScoreState, maxHp: number): number {
  const points = pointsForHp(maxHp) * state.combo;
  state.score += points;
  state.combo = Math.min(state.combo + 1, SCORING.comboMax);
  return points;
}

/** Paddle-Kontakt beendet die Serie. */
export function registerPaddleHit(state: ScoreState): void {
  state.combo = SCORING.comboMin;
}

/**
 * Extraleben. Bei vollen Leben gibt es Punkte statt eines weiteren Lebens, damit
 * der Pickup nie wirkungslos ist.
 */
export function grantExtraLife(state: ScoreState): 'life' | 'points' {
  if (state.lives >= LIVES.max) {
    state.score += SCORING.extraLifeAtMaxPoints;
    return 'points';
  }
  state.lives++;
  return 'life';
}

/** Zieht ein Leben ab und meldet, ob noch eines übrig ist. */
export function loseLife(state: ScoreState): boolean {
  state.lives = Math.max(state.lives - 1, 0);
  state.combo = SCORING.comboMin;
  return state.lives > 0;
}
