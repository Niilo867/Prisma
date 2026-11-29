import { describe, expect, it } from 'vitest';
import { BRICK, FIELD, LEVELS, PADDLE } from '../../src/config';
import { Game } from '../../src/core/game';
import { createRng } from '../../src/core/rng';
import { brickBox } from '../../src/entities/brick';
import { ALL_LEVELS } from '../../src/levels';
import { playCurrentLevel } from '../helpers/auto-play';
import {
  bricksFromLevel,
  countBricks,
  countHits,
  LevelError,
  parseLevel,
} from '../../src/levels/schema';

const STEP = 1 / 120;

/** Gültiges Minimallevel, aus dem die Fehlerfälle abgeleitet werden. */
const VALID_ROW: readonly number[] = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const VALID = { name: 'Test', rows: [VALID_ROW] };

describe('Levelregister', () => {
  it('enthält genau zehn Level', () => {
    expect(ALL_LEVELS).toHaveLength(LEVELS.count);
  });

  it('jedes Level hat einen Namen und Blöcke', () => {
    for (const level of ALL_LEVELS) {
      expect(level.name.trim()).not.toBe('');
      expect(countBricks(level)).toBeGreaterThan(0);
    }
  });

  it('die Namen sind eindeutig', () => {
    const names = ALL_LEVELS.map((level) => level.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('jeder Block liegt im Feld und über dem Paddle', () => {
    for (const level of ALL_LEVELS) {
      for (const brick of bricksFromLevel(level)) {
        const box = brickBox(brick);
        expect(box.minX).toBeGreaterThanOrEqual(BRICK.margin);
        expect(box.maxX).toBeLessThanOrEqual(FIELD.width - BRICK.margin);
        expect(box.minY).toBeGreaterThanOrEqual(BRICK.top);
        expect(box.maxY).toBeLessThan(PADDLE.y);
      }
    }
  });

  it('härtere Blöcke erst ab Level 4, HP 3 ab Level 6', () => {
    const maxHpPerLevel = ALL_LEVELS.map((level) =>
      Math.max(...level.rows.map((row) => Math.max(...row))),
    );

    expect(maxHpPerLevel.slice(0, 3)).toEqual([1, 1, 1]);
    expect(maxHpPerLevel[3]).toBe(2);
    expect(maxHpPerLevel.slice(5)).toEqual([3, 3, 3, 3, 3]);
  });

  it('das Pensum wächst von Level 1 bis 10', () => {
    const hits = ALL_LEVELS.map(countHits);
    const first = hits[0];
    const last = hits[hits.length - 1];
    if (first === undefined || last === undefined) throw new Error('keine Level');

    expect(last).toBe(Math.max(...hits));
    expect(first).toBe(Math.min(...hits));
    // Kein Level fällt unter das Pensum von Level 1.
    for (const count of hits) expect(count).toBeGreaterThanOrEqual(first);
  });
});

describe('parseLevel', () => {
  it('nimmt ein gültiges Level an', () => {
    expect(parseLevel(VALID, 'test').name).toBe('Test');
  });

  it.each([
    ['kein Objekt', 42],
    ['Array statt Objekt', [[1]]],
    ['name fehlt', { rows: VALID.rows }],
    ['name leer', { name: '   ', rows: VALID.rows }],
    ['rows fehlt', { name: 'Test' }],
    ['rows leer', { name: 'Test', rows: [] }],
    ['Reihe zu kurz', { name: 'Test', rows: [[1, 0, 0]] }],
    ['Reihe zu lang', { name: 'Test', rows: [[...VALID_ROW, 1]] }],
    ['Zelle keine Zahl', { name: 'Test', rows: [['1', 0, 0, 0, 0, 0, 0, 0, 0, 0]] }],
    ['Zelle nicht ganzzahlig', { name: 'Test', rows: [[1.5, 0, 0, 0, 0, 0, 0, 0, 0, 0]] }],
    ['HP zu hoch', { name: 'Test', rows: [[4, 0, 0, 0, 0, 0, 0, 0, 0, 0]] }],
    ['HP negativ', { name: 'Test', rows: [[-1, 0, 0, 0, 0, 0, 0, 0, 0, 0]] }],
    ['kein Block', { name: 'Test', rows: [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0]] }],
  ])('weist %s ab', (_label, input) => {
    expect(() => parseLevel(input, 'test')).toThrow(LevelError);
  });

  it('weist zu viele Reihen ab', () => {
    const rows = Array.from({ length: BRICK.maxRows + 1 }, () => VALID_ROW);
    expect(() => parseLevel({ name: 'Test', rows }, 'test')).toThrow(LevelError);
  });

  it('nennt die Fundstelle im Fehlertext', () => {
    expect(() =>
      parseLevel({ name: 'Test', rows: [[9, 0, 0, 0, 0, 0, 0, 0, 0, 0]] }, 'level-07'),
    ).toThrow(/level-07.*Reihe 0, Spalte 0/);
  });
});

describe('alle Level sind lösbar', () => {
  it('spielt Level 1 bis 10 in Folge durch', () => {
    const game = new Game(ALL_LEVELS, { dropChance: 0 });
    const rng = createRng(20260918);
    game.startGame();

    const report: string[] = [];

    for (let level = 1; level <= ALL_LEVELS.length; level++) {
      expect(game.level).toBe(level);
      const expectedBricks = countBricks(ALL_LEVELS[level - 1] ?? { name: '', rows: [] });

      const result = playCurrentLevel(game, rng, STEP);
      report.push(
        `Level ${String(level)}: ${result.outcome}, ${String(result.destroyed)} Blöcke, ` +
          `${String(result.steps)} Schritte, ${String(result.livesLost)} Leben verloren`,
      );

      expect(result.outcome, report.join('\n')).toBe('levelComplete');
      expect(result.destroyed).toBe(expectedBricks);
      // Der automatische Spieler fängt jeden Ball; ein Verlust wäre ein echter Fehler.
      expect(result.livesLost).toBe(0);

      game.advanceLevel();
    }

    expect(game.won).toBe(true);
    expect(game.machine.state).toBe('gameOver');
    expect(game.score.score).toBeGreaterThan(0);
  }, 60_000);
});
