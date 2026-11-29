import { describe, expect, it } from 'vitest';
import { AUDIO, SOUNDS } from '../../src/config';
import type { StepEvents } from '../../src/core/game';
import { cuesFor, transpose, volumeToGain, type SoundName } from '../../src/audio/sfx';

function events(overrides: Partial<StepEvents> = {}): StepEvents {
  return {
    bricksHit: [],
    bricksDestroyed: [],
    capsulesDropped: [],
    powerUpsCaught: [],
    powerUpsExpired: [],
    shotsFired: 0,
    paddleHits: 0,
    wallHits: 0,
    ballsLost: 0,
    lifeLost: false,
    levelCleared: false,
    gameOver: false,
    ...overrides,
  };
}

function destroyed(points: number, maxHp = 1): StepEvents['bricksDestroyed'][number] {
  return { x: 0, y: 0, maxHp, points, dirX: 0, dirY: -1 };
}

function names(frame: StepEvents[]): SoundName[] {
  return cuesFor(frame).map((cue) => cue.name);
}

describe('cuesFor', () => {
  it('ein ruhiger Frame bleibt still', () => {
    expect(cuesFor([])).toEqual([]);
    expect(cuesFor([events(), events()])).toEqual([]);
  });

  it('ordnet jedem Ereignis seinen Klang zu', () => {
    expect(names([events({ paddleHits: 1 })])).toEqual(['paddle']);
    expect(names([events({ wallHits: 1 })])).toEqual(['wall']);
    expect(names([events({ bricksHit: [{ x: 0, y: 0 }] })])).toEqual(['brickHit']);
    expect(names([events({ bricksDestroyed: [destroyed(50)] })])).toEqual(['brickBreak']);
    expect(names([events({ shotsFired: 2 })])).toEqual(['laser']);
    expect(names([events({ powerUpsCaught: [{ kind: 'wide' }] })])).toEqual(['powerUp']);
    expect(names([events({ powerUpsCaught: [{ kind: 'life', result: 'life' }] })])).toEqual([
      'extraLife',
    ]);
    expect(names([events({ powerUpsExpired: ['slow'] })])).toEqual(['powerDown']);
    expect(names([events({ levelCleared: true })])).toEqual(['levelClear']);
    expect(names([events({ lifeLost: true })])).toEqual(['lifeLost']);
  });

  it('Spielende ersetzt den Ton für das verlorene Leben', () => {
    expect(names([events({ lifeLost: true, gameOver: true })])).toEqual(['gameOver']);
  });

  it('gleiche Töne klingen einmal pro Frame, über alle Physikschritte', () => {
    const frame = [events({ wallHits: 1 }), events({ wallHits: 3 }), events({ wallHits: 1 })];
    expect(cuesFor(frame)).toEqual([{ name: 'wall', semitones: 0 }]);
  });

  it('die Combo hebt den Zerstörungston, der höchste zählt', () => {
    const frame = [
      events({ bricksDestroyed: [destroyed(50), destroyed(100)] }),
      events({ bricksDestroyed: [destroyed(450, 3)] }),
    ];
    const [cue] = cuesFor(frame);
    // 450 Punkte für einen HP-3-Block (150) sind Combo ×3, also zwei Stufen über der Basis.
    expect(cue).toEqual({ name: 'brickBreak', semitones: 2 * AUDIO.comboSemitones });
  });

  it('Spielzustand geht vor Treffern und das Limit pro Frame hält', () => {
    const busy = events({
      paddleHits: 1,
      wallHits: 1,
      bricksHit: [{ x: 0, y: 0 }],
      bricksDestroyed: [destroyed(50)],
      shotsFired: 2,
      powerUpsCaught: [{ kind: 'multi' }],
      powerUpsExpired: ['wide'],
      levelCleared: true,
    });
    const cues = names([busy]);
    expect(cues[0]).toBe('levelClear');
    expect(cues).toHaveLength(AUDIO.maxCuesPerFrame);
    expect(cues).not.toContain('wall');
  });
});

describe('Hilfen', () => {
  it('transpose: zwölf Halbtöne sind eine Oktave', () => {
    expect(transpose(440, 12)).toBeCloseTo(880);
    expect(transpose(440, 0)).toBe(440);
    expect(transpose(440, -12)).toBeCloseTo(220);
  });

  it('volumeToGain: aus ist still, voll ist der Master-Pegel', () => {
    expect(volumeToGain(1, false)).toBe(0);
    expect(volumeToGain(0, true)).toBe(0);
    expect(volumeToGain(1, true)).toBe(AUDIO.masterGain);
    expect(volumeToGain(0.5, true)).toBeCloseTo(0.25 * AUDIO.masterGain);
    expect(volumeToGain(7, true)).toBe(AUDIO.masterGain);
  });

  it('alle Rezepte bleiben unter Vollaussteuerung und haben hörbare Frequenzen', () => {
    for (const recipe of Object.values(SOUNDS)) {
      expect(recipe.gain).toBeGreaterThan(0);
      expect(recipe.gain).toBeLessThanOrEqual(1);
      expect(recipe.duration).toBeGreaterThan(AUDIO.attack);
      const frequencies = 'notes' in recipe ? [...recipe.notes] : [recipe.from, recipe.to];
      for (const frequency of frequencies) {
        expect(frequency).toBeGreaterThanOrEqual(20);
        expect(frequency).toBeLessThanOrEqual(20_000);
      }
    }
  });
});
