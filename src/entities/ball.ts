import { BALL, PADDLE } from '../config';

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Sollgeschwindigkeit. Reflexionen ändern die Richtung, nie das Tempo. */
  speed: number;
  /** Liegt auf dem Paddle und wartet auf den Start. */
  docked: boolean;
}

/** Tempo für ein Level, gedeckelt bei BALL.maxSpeed. */
export function speedForLevel(level: number): number {
  const scaled = BALL.startSpeed * BALL.speedPerLevel ** (level - 1);
  return Math.min(scaled, BALL.maxSpeed);
}

export function createBall(paddleX: number, speed: number): Ball {
  return {
    x: paddleX,
    y: PADDLE.y - BALL.radius - BALL.startOffsetY,
    vx: 0,
    vy: 0,
    speed,
    docked: true,
  };
}

/** Hält den Ball auf dem Paddle, solange nicht gestartet wurde. */
export function dockBall(ball: Ball, paddleX: number): void {
  ball.x = paddleX;
  ball.y = PADDLE.y - BALL.radius - BALL.startOffsetY;
  ball.vx = 0;
  ball.vy = 0;
  ball.docked = true;
}

/**
 * Startet den Ball. Der Winkel wird von der Senkrechten aus gemessen, positiv
 * nach rechts, und auf BALL.maxBounceAngle begrenzt.
 */
export function launchBall(ball: Ball, angleFromVertical = 0): void {
  const angle = clampAngle(angleFromVertical);
  ball.vx = Math.sin(angle) * ball.speed;
  ball.vy = -Math.cos(angle) * ball.speed;
  ball.docked = false;
}

/** Ändert das Tempo und behält die Richtung — für Levelaufstieg und Slow Motion. */
export function setBallSpeed(ball: Ball, speed: number): void {
  const current = Math.hypot(ball.vx, ball.vy);
  ball.speed = speed;
  if (current === 0) return;
  ball.vx = (ball.vx / current) * speed;
  ball.vy = (ball.vy / current) * speed;
}

/** Richtet den Ball auf einen Winkel zur Senkrechten aus, Tempo unverändert. */
export function setBallAngle(ball: Ball, angleFromVertical: number, upward: boolean): void {
  const angle = clampAngle(angleFromVertical);
  ball.vx = Math.sin(angle) * ball.speed;
  ball.vy = (upward ? -1 : 1) * Math.cos(angle) * ball.speed;
}

export function ballAngleFromVertical(ball: Ball): number {
  return Math.atan2(ball.vx, -ball.vy);
}

function clampAngle(angle: number): number {
  return Math.min(Math.max(angle, -BALL.maxBounceAngle), BALL.maxBounceAngle);
}
