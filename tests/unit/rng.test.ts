import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';

describe('createRng', () => {
  it('liefert bei gleichem Seed dieselbe Folge', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const left = Array.from({ length: 50 }, () => a.next());
    const right = Array.from({ length: 50 }, () => b.next());
    expect(left).toEqual(right);
  });

  it('liefert bei anderem Seed eine andere Folge', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('bleibt im Bereich 0 bis unter 1', () => {
    const rng = createRng(7);
    for (let i = 0; i < 10_000; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('range und int respektieren ihre Grenzen', () => {
    const rng = createRng(99);
    for (let i = 0; i < 1000; i++) {
      const value = rng.range(-5, 5);
      expect(value).toBeGreaterThanOrEqual(-5);
      expect(value).toBeLessThan(5);

      const index = rng.int(4);
      expect(Number.isInteger(index)).toBe(true);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(4);
    }
  });

  it('verteilt sich grob gleichmässig über vier Fächer', () => {
    const rng = createRng(2024);
    const buckets = [0, 0, 0, 0];
    const draws = 40_000;
    for (let i = 0; i < draws; i++) {
      const slot = rng.int(4);
      buckets[slot] = (buckets[slot] ?? 0) + 1;
    }
    for (const count of buckets) {
      expect(count).toBeGreaterThan(draws / 4 - draws / 40);
      expect(count).toBeLessThan(draws / 4 + draws / 40);
    }
  });
});
