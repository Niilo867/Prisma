import { describe, expect, it } from 'vitest';
import { isApproaching, reflect, sweepCircleAabb, type Aabb } from '../../src/systems/collision';

/** Einheitsblock: 100..200 waagrecht, 100..120 senkrecht. */
const BOX: Aabb = { minX: 100, minY: 100, maxX: 200, maxY: 120 };
const R = 8;

describe('sweepCircleAabb', () => {
  it('findet die untere Fläche und gibt die Normale nach unten', () => {
    // Ball unter dem Block, fliegt senkrecht nach oben.
    const hit = sweepCircleAabb(150, 200, R, 0, -100, BOX);
    expect(hit).not.toBeNull();
    expect(hit?.nx).toBe(0);
    expect(hit?.ny).toBe(1);
    // Kontakt bei y = 120 + 8 = 128, also nach 72 von 100 px.
    expect(hit?.t).toBeCloseTo(0.72, 10);
  });

  it('findet die linke Fläche und gibt die Normale nach links', () => {
    const hit = sweepCircleAabb(50, 110, R, 100, 0, BOX);
    expect(hit?.nx).toBe(-1);
    expect(hit?.ny).toBe(0);
    expect(hit?.t).toBeCloseTo(0.42, 10);
  });

  it('meldet nichts, wenn die Bewegung zu kurz ist', () => {
    expect(sweepCircleAabb(150, 200, R, 0, -10, BOX)).toBeNull();
  });

  it('meldet nichts bei Bewegung am Block vorbei', () => {
    expect(sweepCircleAabb(50, 300, R, 500, 0, BOX)).toBeNull();
  });

  it('meldet nichts ohne Bewegung', () => {
    expect(sweepCircleAabb(150, 128, R, 0, 0, BOX)).toBeNull();
  });

  it('behandelt Ecken als Viertelkreis, nicht als rechten Winkel', () => {
    // Diagonal auf die linke untere Ecke (100, 120) zu.
    const hit = sweepCircleAabb(60, 160, R, 100, -100, BOX);
    expect(hit).not.toBeNull();
    const nx = hit?.nx ?? 0;
    const ny = hit?.ny ?? 0;
    // Diagonale Normale, kein achsenparalleler Abprall.
    expect(nx).toBeLessThan(0);
    expect(ny).toBeGreaterThan(0);
    expect(Math.hypot(nx, ny)).toBeCloseTo(1, 10);
    // Der Kontaktpunkt liegt genau einen Radius von der Ecke entfernt.
    const t = hit?.t ?? 0;
    expect(Math.hypot(60 + 100 * t - 100, 160 - 100 * t - 120)).toBeCloseTo(R, 8);
  });

  it('streift die Ecke knapp und meldet dann nichts', () => {
    // Bahn verläuft weiter als ein Radius an der Ecke vorbei.
    expect(sweepCircleAabb(60, 200, R, 30, -85, BOX)).toBeNull();
  });

  it('meldet nichts, wenn der Mittelpunkt bereits im Block steckt', () => {
    expect(sweepCircleAabb(150, 110, R, 0, -50, BOX)).toBeNull();
  });

  it('erkennt den Kontakt auch bei sehr grossem Schritt (kein Tunneling)', () => {
    const hit = sweepCircleAabb(150, 5000, R, 0, -10_000, BOX);
    expect(hit).not.toBeNull();
    expect(hit?.ny).toBe(1);
  });
});

describe('reflect', () => {
  it('spiegelt an einer waagrechten Fläche', () => {
    expect(reflect(3, -4, 0, 1)).toEqual({ vx: 3, vy: 4 });
  });

  it('spiegelt an einer senkrechten Fläche', () => {
    expect(reflect(3, -4, 1, 0)).toEqual({ vx: -3, vy: -4 });
  });

  it('behält das Tempo', () => {
    const n = 1 / Math.SQRT2;
    const out = reflect(5, 7, n, n);
    expect(Math.hypot(out.vx, out.vy)).toBeCloseTo(Math.hypot(5, 7), 10);
  });
});

describe('isApproaching', () => {
  it('unterscheidet Anflug von Abflug', () => {
    expect(isApproaching(0, -5, 0, 1)).toBe(true);
    expect(isApproaching(0, 5, 0, 1)).toBe(false);
  });
});
