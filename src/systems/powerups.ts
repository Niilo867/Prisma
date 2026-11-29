import { BALL, LASER, PADDLE, POWERUP } from '../config';
import type { Ball } from '../entities/ball';
import { TIMED_POWERUPS, type TimedPowerUp } from '../entities/powerup';

/**
 * Laufzeiten und Übergänge der Power-ups. Multiball und Extraleben haben keinen
 * Zustand, sie wirken im Moment des Fangens (core/game.ts).
 */
export interface PowerUpState {
  /** Restzeit in Sekunden, 0 heisst inaktiv. */
  readonly timers: Record<TimedPowerUp, number>;
  /** Fortschritt der Slow Motion, 0 = normales Tempo, 1 = voll verlangsamt. */
  slowBlend: number;
  /** Zeit bis zur nächsten Salve. */
  laserCooldown: number;
}

export function createPowerUpState(): PowerUpState {
  return { timers: { wide: 0, laser: 0, slow: 0 }, slowBlend: 0, laserCooldown: 0 };
}

/** Alles aus, ohne Übergang — nach Lebensverlust und beim Levelstart. */
export function resetPowerUps(state: PowerUpState): void {
  for (const kind of TIMED_POWERUPS) state.timers[kind] = 0;
  state.slowBlend = 0;
  state.laserCooldown = 0;
}

export function isActive(state: PowerUpState, kind: TimedPowerUp): boolean {
  return state.timers[kind] > 0;
}

/**
 * Startet ein zeitbasiertes Power-up. Ist es schon aktiv, verlängert sich die
 * Restzeit um die volle Dauer; die Wirkung stapelt nicht.
 */
export function activateTimed(state: PowerUpState, kind: TimedPowerUp): void {
  state.timers[kind] += POWERUP.durations[kind];
}

/** Zählt die Laufzeiten herunter und gibt zurück, was in diesem Schritt abgelaufen ist. */
export function tickTimers(state: PowerUpState, dt: number): TimedPowerUp[] {
  const expired: TimedPowerUp[] = [];
  for (const kind of TIMED_POWERUPS) {
    const before = state.timers[kind];
    if (before <= 0) continue;
    state.timers[kind] = Math.max(before - dt, 0);
    if (state.timers[kind] === 0) expired.push(kind);
  }
  return expired;
}

/** Führt den Slow-Motion-Übergang in POWERUP.slowRamp Sekunden zum Ziel. */
export function updateSlowBlend(state: PowerUpState, dt: number): void {
  const target = isActive(state, 'slow') ? 1 : 0;
  if (state.slowBlend === target) return;
  const delta = dt / POWERUP.slowRamp;
  state.slowBlend =
    target > state.slowBlend
      ? Math.min(state.slowBlend + delta, target)
      : Math.max(state.slowBlend - delta, target);
}

/** Faktor auf das Balltempo: 1 ohne Slow Motion, POWERUP.slowFactor bei vollem Übergang. */
export function slowMultiplier(state: PowerUpState): number {
  return 1 - (1 - POWERUP.slowFactor) * state.slowBlend;
}

/**
 * Zählt den Laser-Cooldown herunter und meldet, ob eine Salve fällig ist.
 * Mit autoFire (Standard LASER.autoFire) feuert der Laser selbst, sonst nur auf
 * Anforderung durch Leertaste oder Klick.
 */
export function laserReady(
  state: PowerUpState,
  dt: number,
  requested: boolean,
  autoFire: boolean = LASER.autoFire,
): boolean {
  if (!isActive(state, 'laser')) {
    state.laserCooldown = 0;
    return false;
  }
  state.laserCooldown = Math.max(state.laserCooldown - dt, 0);
  if (state.laserCooldown > 0 || (!autoFire && !requested)) return false;
  state.laserCooldown = LASER.cooldown;
  return true;
}

/**
 * Der Ball, von dem Multiball ausgeht: der dem Paddle am nächsten. Bei Gleichstand
 * gewinnt der kleinere Index, damit das Ergebnis deterministisch ist.
 */
export function closestToPaddle(balls: readonly Ball[], paddleX: number): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  balls.forEach((ball, index) => {
    const distance = Math.hypot(ball.x - paddleX, ball.y - PADDLE.y);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

/**
 * Multiball: zwei neue Bälle an der Position der Quelle, um ± POWERUP.multiSpread
 * gegen ihre Flugrichtung gedreht. Nie mehr als BALL.maxCount Bälle insgesamt.
 * Gibt die neuen Bälle zurück; die Quelle bleibt unverändert.
 *
 * Gemessen wird zur Senkrechten in Flugrichtung (auf- oder abwärts), damit kein neuer
 * Ball flacher fliegt als BALL.maxBounceAngle — ein fast waagerechter Ball bräuchte
 * ewig. Stösst ein Winkel an die Grenze, verschiebt sich das ganze Paar, der Abstand
 * zwischen den beiden bleibt erhalten.
 */
export function splitBall(balls: readonly Ball[], paddleX: number): Ball[] {
  const source = balls[closestToPaddle(balls, paddleX)];
  if (!source || source.docked) return [];

  const room = BALL.maxCount - balls.length;
  if (room <= 0) return [];

  const upward = source.vy <= 0;
  const speed = Math.hypot(source.vx, source.vy);
  const base = Math.atan2(source.vx, upward ? -source.vy : source.vy);
  const limit = BALL.maxBounceAngle;
  const spread = Math.min(POWERUP.multiSpread, limit);

  let low = base - spread;
  let high = base + spread;
  if (high > limit) {
    low -= high - limit;
    high = limit;
  } else if (low < -limit) {
    high += -limit - low;
    low = -limit;
  }

  const spawned: Ball[] = [];
  for (const angle of [low, high].slice(0, room)) {
    spawned.push({
      x: source.x,
      y: source.y,
      vx: Math.sin(angle) * speed,
      vy: (upward ? -1 : 1) * Math.cos(angle) * speed,
      speed: source.speed,
      docked: false,
    });
  }
  return spawned;
}
