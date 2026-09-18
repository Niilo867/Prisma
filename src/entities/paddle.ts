import { FIELD, PADDLE } from '../config';

export interface Paddle {
  /** Mitte des Paddles in logischen Pixeln. */
  x: number;
  /** Abgeleitet aus transition; Renderer und Kollision lesen nur das. */
  width: number;
  /** Zielzustand des Power-ups. */
  wide: boolean;
  /** Fortschritt der Breitenanimation, 0 = normal, 1 = breit. */
  transition: number;
}

/** Nur das, was das Paddle von der Eingabe braucht — entkoppelt von input/. */
export interface PaddleCommand {
  readonly axis: number;
  /** Absolutes Ziel der Paddle-Mitte (Touch), oder null wenn die Tastatur führt. */
  readonly targetX: number | null;
}

export function createPaddle(): Paddle {
  return { x: FIELD.width / 2, width: PADDLE.width, wide: false, transition: 0 };
}

export function setPaddleWide(paddle: Paddle, wide: boolean): void {
  paddle.wide = wide;
}

/** Springt ohne Animation auf die Zielbreite, z. B. beim Levelstart. */
export function snapPaddleWidth(paddle: Paddle): void {
  paddle.transition = paddle.wide ? 1 : 0;
  paddle.width = widthFor(paddle.transition);
}

export function paddleLeft(paddle: Paddle): number {
  return paddle.x - paddle.width / 2;
}

export function paddleRight(paddle: Paddle): number {
  return paddle.x + paddle.width / 2;
}

function widthFor(transition: number): number {
  return PADDLE.width + (PADDLE.widthWide - PADDLE.width) * transition;
}

export function updatePaddle(paddle: Paddle, command: PaddleCommand, dt: number): void {
  // Die Animation läuft über einen Fortschritt von 0 bis 1, nicht über die Breite
  // selbst: so trifft sie die Zielbreite exakt, ohne Rundungsfehler aufzusammeln.
  const target = paddle.wide ? 1 : 0;
  if (paddle.transition !== target) {
    const direction = paddle.wide ? 1 : -1;
    const next = paddle.transition + (direction * dt) / PADDLE.resizeDuration;
    paddle.transition = Math.min(Math.max(next, 0), 1);
    paddle.width = widthFor(paddle.transition);
  }

  if (command.targetX !== null) paddle.x = command.targetX;
  else paddle.x += command.axis * PADDLE.keyboardSpeed * dt;

  const half = paddle.width / 2;
  paddle.x = Math.min(Math.max(paddle.x, half), FIELD.width - half);
}
