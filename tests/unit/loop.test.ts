import { beforeEach, describe, expect, it } from 'vitest';
import { FixedTimestepClock } from '../../src/core/loop';
import { LOOP } from '../../src/config';

describe('FixedTimestepClock', () => {
  let clock: FixedTimestepClock;

  beforeEach(() => {
    clock = new FixedTimestepClock();
  });

  it('läuft im ersten Frame nicht los', () => {
    expect(clock.frame(123)).toEqual({ steps: 0, alpha: 0 });
  });

  it('ergibt genau einen Schritt pro Schrittdauer', () => {
    clock.frame(0);
    const timing = clock.frame(clock.stepSeconds);
    expect(timing.steps).toBe(1);
    expect(timing.alpha).toBeCloseTo(0, 10);
  });

  it('liefert 120 Schritte pro Sekunde, egal wie die Frames fallen', () => {
    clock.frame(0);
    let steps = 0;
    // 60 Frames à 1/60 s: unterschiedliche Frame- und Physikrate.
    for (let i = 1; i <= 60; i++) steps += clock.frame(i / 60).steps;
    expect(steps).toBe(LOOP.physicsHz);
  });

  it('sammelt Teilschritte, statt sie zu verlieren', () => {
    clock.frame(0);
    expect(clock.frame(clock.stepSeconds * 0.6).steps).toBe(0);
    const timing = clock.frame(clock.stepSeconds * 1.2);
    expect(timing.steps).toBe(1);
    expect(timing.alpha).toBeCloseTo(0.2, 10);
  });

  it('alpha bleibt im Bereich 0 bis unter 1', () => {
    clock.frame(0);
    for (let i = 1; i <= 50; i++) {
      const { alpha } = clock.frame(i * 0.00873);
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThan(1);
    }
  });

  it('kappt lange Frames, statt die Standzeit aufzuholen', () => {
    clock.frame(0);
    const timing = clock.frame(30);
    expect(timing.steps).toBe(LOOP.maxFrameTime * LOOP.physicsHz);
  });

  it('ignoriert rückwärts laufende Zeit', () => {
    clock.frame(10);
    expect(clock.frame(9).steps).toBe(0);
  });

  it('holt nach reset nichts nach', () => {
    clock.frame(0);
    clock.reset();
    expect(clock.frame(100).steps).toBe(0);
    expect(clock.frame(100 + clock.stepSeconds).steps).toBe(1);
  });
});
