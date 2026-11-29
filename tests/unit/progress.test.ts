import { describe, expect, it } from 'vitest';
import { LIVES } from '../../src/config';
import { Game, type RunState } from '../../src/core/game';
import type { InputSnapshot } from '../../src/input/input-state';
import type { LevelDefinition } from '../../src/levels/schema';
import { parseSave, SaveStore, type KeyValueStore } from '../../src/storage/save';

const STEP = 1 / 120;
const IDLE: InputSnapshot = { axis: 0, targetX: null, launch: false, fire: false, pause: false };

/** Zwei Blöcke direkt über dem Startpunkt: der erste Ball räumt das Level ab. */
const QUICK: LevelDefinition = { name: 'Schnell', rows: [[0, 0, 0, 0, 1, 1, 0, 0, 0, 0]] };
const THREE = [QUICK, QUICK, QUICK];

function clearLevel(game: Game): void {
  game.handleInput({ ...IDLE, launch: true });
  for (let i = 0; i < 10_000 && game.machine.state !== 'levelComplete'; i++) {
    game.handleInput({ ...IDLE, targetX: game.paddle.x });
    game.step(STEP);
  }
  expect(game.machine.state).toBe('levelComplete');
}

function memory(): KeyValueStore {
  const data: Record<string, string> = {};
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe('Durchgang (run)', () => {
  it('im Spiel: aktuelles Level, Punkte beim Levelstart, Leben von jetzt', () => {
    const game = new Game(THREE, { dropChance: 0 });
    game.startGame();
    game.score.lives = 2;
    expect(game.run).toEqual({ level: 1, score: 0, lives: 2 });
  });

  it('nach "Level geschafft" zeigt er auf das nächste Level', () => {
    const game = new Game(THREE, { dropChance: 0 });
    game.startGame();
    clearLevel(game);
    expect(game.run).toEqual({ level: 2, score: game.score.score, lives: LIVES.start });
  });

  it('nach dem letzten Level und nach Game Over gibt es nichts fortzusetzen', () => {
    const game = new Game([QUICK], { dropChance: 0 });
    game.startGame();
    clearLevel(game);
    expect(game.run).toBeNull();
    game.advanceLevel();
    expect(game.machine.state).toBe('gameOver');
    expect(game.run).toBeNull();
  });

  it('im Menü läuft keiner', () => {
    const game = new Game(THREE, { dropChance: 0 });
    expect(game.run).toBeNull();
  });
});

describe('Fortsetzen', () => {
  it('Level 1 schaffen, ins Menü, weiter in Level 2 mit Punkten und Leben', () => {
    const game = new Game(THREE, { dropChance: 0 });
    game.startGame();
    clearLevel(game);
    const saved = game.run;
    const score = game.score.score;
    game.toMenu();
    expect(game.machine.state).toBe('menu');

    game.startGame(saved ?? undefined);
    expect(game.machine.state).toBe('ready');
    expect(game.level).toBe(2);
    expect(game.score.score).toBe(score);
    expect(game.stats.scoreAtStart).toBe(score);
    expect(game.bricksRemaining).toBe(2);
  });

  it('die Leertaste im Menü setzt den angebotenen Durchgang fort', () => {
    const game = new Game(THREE, { dropChance: 0 });
    game.resumable = { level: 3, score: 1234, lives: 1 };
    game.handleInput({ ...IDLE, launch: true });
    expect(game.level).toBe(3);
    expect(game.score.score).toBe(1234);
    expect(game.score.lives).toBe(1);
  });

  it('ohne angebotenen Durchgang startet die Leertaste neu', () => {
    const game = new Game(THREE, { dropChance: 0 });
    game.handleInput({ ...IDLE, launch: true });
    expect(game.level).toBe(1);
  });

  it('ein ungültiger Stand startet neu statt kaputt', () => {
    const bad: RunState[] = [
      { level: 9, score: 0, lives: 3 },
      { level: 0, score: 0, lives: 3 },
      { level: 2, score: -1, lives: 3 },
      { level: 2, score: 0, lives: 0 },
      { level: 2, score: 0, lives: LIVES.max + 1 },
      { level: 1.5, score: 0, lives: 3 },
    ];
    for (const run of bad) {
      const game = new Game(THREE, { dropChance: 0 });
      expect(game.isValidRun(run)).toBe(false);
      game.startGame(run);
      expect(game.level).toBe(1);
      expect(game.score.score).toBe(0);
      expect(game.score.lives).toBe(LIVES.start);
    }
  });
});

describe('Durchgang im Speicher', () => {
  it('wird gespeichert, überlebt das Neuladen und lässt sich zurücksetzen', () => {
    const backend = memory();
    const store = new SaveStore(backend);
    expect(store.run).toBeNull();

    store.saveRun({ level: 2, score: 150, lives: 3 });
    expect(new SaveStore(backend).run).toEqual({ level: 2, score: 150, lives: 3 });

    store.saveRun(null);
    expect(new SaveStore(backend).run).toBeNull();
  });

  it('schreibt nur bei einer Änderung', () => {
    let writes = 0;
    const backend: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        writes++;
      },
    };
    const store = new SaveStore(backend);
    store.saveRun({ level: 2, score: 150, lives: 3 });
    store.saveRun({ level: 2, score: 150, lives: 3 });
    store.saveRun(null);
    store.saveRun(null);
    expect(writes).toBe(2);
  });

  it('alte Stände ohne run und kaputte Werte ergeben keinen Durchgang', () => {
    expect(parseSave(JSON.stringify({ version: 1, highscores: [] })).run).toBeNull();
    expect(
      parseSave(JSON.stringify({ run: { level: 'zwei', score: 0, lives: 3 } })).run,
    ).toBeNull();
    expect(parseSave(JSON.stringify({ run: { level: 2, score: 0, lives: 0 } })).run).toBeNull();
    expect(parseSave(JSON.stringify({ run: { level: 2, score: 50, lives: 2 } })).run).toEqual({
      level: 2,
      score: 50,
      lives: 2,
    });
  });
});
