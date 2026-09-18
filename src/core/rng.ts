/**
 * mulberry32: kleiner, schneller 32-Bit-Generator mit gutem Verhalten für
 * Spielzwecke. Kein Kryptomaterial. Der Seed macht Power-up-Drops und Tests
 * reproduzierbar (siehe CLAUDE.md, Determinismus).
 */
export interface Rng {
  /** Gleichverteilt in [0, 1). */
  next(): number;
  /** Gleichverteilt in [min, max). */
  range(min: number, max: number): number;
  /** Ganzzahl in [0, count). */
  int(count: number): number;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (count) => Math.floor(next() * count),
  };
}
