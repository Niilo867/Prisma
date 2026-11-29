import { describe, expect, it } from 'vitest';
import { LIVES, SCORING } from '../../src/config';
import { Game } from '../../src/core/game';
import type { InputSnapshot } from '../../src/input/input-state';
import type { LevelDefinition } from '../../src/levels/schema';
import { formatScore, formatTime } from '../../src/ui/format';

const STEP = 1 / 120;
const IDLE: InputSnapshot = { axis: 0, targetX: null, launch: false, fire: false, pause: false };

/** Zwei Blöcke direkt über dem Startpunkt des Balls. */
const CENTER: LevelDefinition = { name: 'Mitte', rows: [[0, 0, 0, 0, 1, 1, 0, 0, 0, 0]] };

function playing(levels: readonly LevelDefinition[] = [CENTER, CENTER]): Game {
  const game = new Game(levels, { dropChance: 0 });
  game.startGame();
  game.handleInput({ ...IDLE, launch: true });
  return game;
}

function runUntil(game: Game, done: () => boolean, maxSteps = 10_000): void {
  for (let i = 0; i < maxSteps && !done(); i++) {
    game.handleInput({ ...IDLE, targetX: game.paddle.x });
    game.step(STEP);
  }
}

describe('Level-Statistik', () => {
  it('zählt Blöcke, Zeit und den höchsten Multiplikator', () => {
    const game = playing();
    expect(game.stats.bricksTotal).toBe(2);
    runUntil(game, () => game.machine.state === 'levelComplete');

    expect(game.stats.bricksDestroyed).toBe(2);
    expect(game.stats.time).toBeGreaterThan(0);
    // Beide Blöcke an der Fuge, im selben Schritt: der zweite zählt mit ×2.
    expect(game.stats.maxCombo).toBe(2);
    expect(game.score.score - game.stats.scoreAtStart).toBe(50 + 100);
  });

  it('zählt die Wartezeit vor dem Start nicht mit', () => {
    const game = new Game([CENTER], { dropChance: 0 });
    game.startGame();
    for (let i = 0; i < 120; i++) game.step(STEP);
    expect(game.stats.time).toBe(0);
  });

  it('beginnt jedes Level neu, mit dem Score beim Levelstart', () => {
    const game = playing();
    runUntil(game, () => game.machine.state === 'levelComplete');
    const score = game.score.score;
    game.advanceLevel();
    expect(game.stats.bricksDestroyed).toBe(0);
    expect(game.stats.scoreAtStart).toBe(score);
  });
});

describe('Level neu starten', () => {
  it('geht nur aus der Pause', () => {
    const game = playing();
    game.restartLevel();
    expect(game.machine.state).toBe('playing');
  });

  it('setzt Blöcke und Score des Levels zurück, die Leben bleiben', () => {
    // Ein Block in der Ecke bleibt stehen, damit das Level nicht endet.
    const level: LevelDefinition = {
      name: 'Rest',
      rows: [
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
      ],
    };
    const game = playing([level]);
    runUntil(game, () => game.stats.bricksDestroyed > 0);
    game.score.lives = LIVES.start - 1;
    game.handleInput({ ...IDLE, pause: true });
    expect(game.machine.state).toBe('paused');

    game.restartLevel();
    expect(game.machine.state).toBe('ready');
    expect(game.bricksRemaining).toBe(3);
    expect(game.score.score).toBe(0);
    expect(game.score.combo).toBe(SCORING.comboMin);
    expect(game.score.lives).toBe(LIVES.start - 1);
    expect(game.balls).toHaveLength(1);
    expect(game.balls[0]?.docked).toBe(true);
  });
});

describe('Menü und Neustart', () => {
  it('aus der Pause ins Menü', () => {
    const game = playing();
    game.handleInput({ ...IDLE, pause: true });
    game.toMenu();
    expect(game.machine.state).toBe('menu');
  });

  it('nach dem Spielende direkt eine neue Partie', () => {
    const game = playing([CENTER]);
    runUntil(game, () => game.machine.state === 'levelComplete');
    game.advanceLevel();
    expect(game.machine.state).toBe('gameOver');

    game.startGame();
    expect(game.machine.state).toBe('ready');
    expect(game.score.score).toBe(0);
    expect(game.level).toBe(1);
    expect(game.won).toBe(false);
  });
});

describe('Formatierung', () => {
  it('Punkte mit Tausenderpunkt', () => {
    expect(formatScore(248650)).toBe('248.650');
    expect(formatScore(0)).toBe('0');
    expect(formatScore(1118400.4)).toBe('1.118.400');
  });

  it('Zeit als Minuten und Sekunden', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(102.9)).toBe('1:42');
    expect(formatTime(600)).toBe('10:00');
  });
});
