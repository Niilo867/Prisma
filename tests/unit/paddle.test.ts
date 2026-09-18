import { describe, expect, it } from 'vitest';
import { FIELD, PADDLE } from '../../src/config';
import {
  createPaddle,
  paddleLeft,
  paddleRight,
  setPaddleWide,
  snapPaddleWidth,
  updatePaddle,
} from '../../src/entities/paddle';

const STEP = 1 / 120;
const IDLE = { axis: 0, targetX: null } as const;

describe('Paddle', () => {
  it('startet zentriert und normal breit', () => {
    const paddle = createPaddle();
    expect(paddle.x).toBe(FIELD.width / 2);
    expect(paddle.width).toBe(PADDLE.width);
  });

  it('springt auf ein absolutes Ziel (Touch)', () => {
    const paddle = createPaddle();
    updatePaddle(paddle, { axis: 0, targetX: 210 }, STEP);
    expect(paddle.x).toBe(210);
  });

  it('bewegt sich per Tastatur mit der konfigurierten Geschwindigkeit', () => {
    const paddle = createPaddle();
    const start = paddle.x;
    // Kurzer Schritt, damit die Wand das Ergebnis nicht begrenzt.
    updatePaddle(paddle, { axis: 1, targetX: null }, 0.1);
    expect(paddle.x - start).toBeCloseTo(PADDLE.keyboardSpeed * 0.1, 10);
  });

  it('bleibt an beiden Rändern im Feld', () => {
    const paddle = createPaddle();
    updatePaddle(paddle, { axis: 0, targetX: -500 }, STEP);
    expect(paddleLeft(paddle)).toBe(0);

    updatePaddle(paddle, { axis: 0, targetX: FIELD.width + 500 }, STEP);
    expect(paddleRight(paddle)).toBe(FIELD.width);
  });

  it('das breite Paddle bleibt ebenfalls im Feld', () => {
    const paddle = createPaddle();
    setPaddleWide(paddle, true);
    snapPaddleWidth(paddle);
    updatePaddle(paddle, { axis: 0, targetX: FIELD.width + 100 }, STEP);
    expect(paddleRight(paddle)).toBe(FIELD.width);
    expect(paddleLeft(paddle)).toBe(FIELD.width - PADDLE.widthWide);
  });

  it('Breitenwechsel dauert genau resizeDuration', () => {
    const paddle = createPaddle();
    setPaddleWide(paddle, true);

    const steps = Math.ceil(PADDLE.resizeDuration / STEP);
    for (let i = 0; i < steps - 1; i++) updatePaddle(paddle, IDLE, STEP);
    expect(paddle.width).toBeLessThan(PADDLE.widthWide);

    updatePaddle(paddle, IDLE, STEP);
    expect(paddle.width).toBe(PADDLE.widthWide);
  });

  it('schrumpft wieder genau auf Normalbreite', () => {
    const paddle = createPaddle();
    setPaddleWide(paddle, true);
    snapPaddleWidth(paddle);
    setPaddleWide(paddle, false);
    for (let i = 0; i < Math.ceil(PADDLE.resizeDuration / STEP); i++) {
      updatePaddle(paddle, IDLE, STEP);
    }
    expect(paddle.width).toBe(PADDLE.width);
  });

  it('die Breitenanimation schiebt das Paddle nicht aus dem Feld', () => {
    const paddle = createPaddle();
    updatePaddle(paddle, { axis: 0, targetX: FIELD.width }, STEP);
    setPaddleWide(paddle, true);
    for (let i = 0; i < Math.ceil(PADDLE.resizeDuration / STEP); i++) {
      updatePaddle(paddle, IDLE, STEP);
      expect(paddleRight(paddle)).toBeLessThanOrEqual(FIELD.width);
      expect(paddleLeft(paddle)).toBeGreaterThanOrEqual(0);
    }
  });

  it('der Fortschritt der Breitenanimation bleibt zwischen 0 und 1', () => {
    const paddle = createPaddle();
    setPaddleWide(paddle, true);
    for (let i = 0; i < 100; i++) {
      updatePaddle(paddle, IDLE, STEP);
      expect(paddle.transition).toBeGreaterThanOrEqual(0);
      expect(paddle.transition).toBeLessThanOrEqual(1);
      expect(paddle.width).toBeLessThanOrEqual(PADDLE.widthWide);
    }
    expect(paddle.width).toBe(PADDLE.widthWide);
  });
});
