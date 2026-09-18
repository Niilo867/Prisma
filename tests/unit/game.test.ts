import { describe, expect, it } from 'vitest';
import { BALL, FIELD, LIVES, PADDLE, SCORING } from '../../src/config';
import { Game } from '../../src/core/game';
import { createRng } from '../../src/core/rng';
import type { Ball } from '../../src/entities/ball';
import { isAlive } from '../../src/entities/brick';
import type { InputSnapshot } from '../../src/input/input-state';
import type { LevelDefinition } from '../../src/levels/schema';
import level01 from '../../src/levels/level-01.json';

const STEP = 1 / 120;

const IDLE: InputSnapshot = {
  axis: 0,
  targetX: null,
  launch: false,
  fire: false,
  pause: false,
};

function snapshot(overrides: Partial<InputSnapshot>): InputSnapshot {
  return { ...IDLE, ...overrides };
}

/** Ein Level mit genau einem Block in der linken oberen Ecke. */
function tinyLevel(hp = 1): LevelDefinition {
  return { name: 'Test', rows: [[hp]] };
}

function startedGame(levels: readonly LevelDefinition[]): Game {
  const game = new Game(levels);
  game.startGame();
  return game;
}

function launch(game: Game): void {
  game.handleInput(snapshot({ launch: true }));
}

describe('Spielstart', () => {
  it('lädt das Level und legt einen Ball auf das Paddle', () => {
    const game = startedGame([level01]);
    expect(game.machine.state).toBe('ready');
    expect(game.bricksRemaining).toBe(38);
    expect(game.balls).toHaveLength(1);
    expect(game.balls[0]?.docked).toBe(true);
    expect(game.levelName).toBe('Aufwärmen');
  });

  it('der ruhende Ball folgt dem Paddle', () => {
    const game = startedGame([level01]);
    game.handleInput(snapshot({ targetX: 180 }));
    game.step(STEP);
    expect(game.paddle.x).toBe(180);
    expect(game.balls[0]?.x).toBe(180);
  });

  it('die Leertaste startet den Ball', () => {
    const game = startedGame([level01]);
    launch(game);
    expect(game.machine.state).toBe('playing');
    expect(game.balls[0]?.docked).toBe(false);
    expect(game.balls[0]?.vy).toBeLessThan(0);
  });
});

describe('Pause', () => {
  it('schaltet hin und zurück', () => {
    const game = startedGame([level01]);
    launch(game);

    game.handleInput(snapshot({ pause: true }));
    expect(game.machine.state).toBe('paused');

    game.handleInput(snapshot({ pause: true }));
    expect(game.machine.state).toBe('playing');
  });

  it('friert die Simulation ein', () => {
    const game = startedGame([level01]);
    launch(game);
    const ball = game.balls[0];
    if (!ball) throw new Error('kein Ball');

    game.handleInput(snapshot({ pause: true }));
    const frozen = { x: ball.x, y: ball.y };
    for (let i = 0; i < 100; i++) game.step(STEP);
    expect(ball.x).toBe(frozen.x);
    expect(ball.y).toBe(frozen.y);
  });
});

describe('Blöcke und Punkte', () => {
  /** Setzt den Ball direkt unter den einzigen Block und schickt ihn hoch. */
  function aimAtBrick(game: Game): Ball {
    launch(game);
    const brick = game.bricks[0];
    const ball = game.balls[0];
    if (!brick || !ball) throw new Error('Aufbau unvollständig');

    ball.x = brick.x + 25;
    ball.y = brick.y + 60;
    ball.vx = 0;
    ball.vy = -ball.speed;
    ball.docked = false;
    return ball;
  }

  it('ein Treffer zerstört einen Block mit HP 1 und gibt Punkte', () => {
    const game = startedGame([tinyLevel(1)]);
    aimAtBrick(game);

    let destroyed = 0;
    for (let i = 0; i < 20 && destroyed === 0; i++) {
      destroyed += game.step(STEP).bricksDestroyed.length;
    }

    expect(destroyed).toBe(1);
    expect(game.score.score).toBe(50);
    expect(game.bricksRemaining).toBe(0);
  });

  it('ein Block mit HP 3 braucht drei Treffer und gibt erst dann Punkte', () => {
    const game = startedGame([tinyLevel(3)]);
    const ball = aimAtBrick(game);
    const brick = game.bricks[0];
    if (!brick) throw new Error('kein Block');

    let hits = 0;
    let destroyed = 0;
    for (let i = 0; i < 2000 && destroyed === 0; i++) {
      const events = game.step(STEP);
      hits += events.bricksHit.length;
      destroyed += events.bricksDestroyed.length;

      // Nach jedem Abprall wieder auf den Block richten, ohne das Tempo zu ändern.
      if (ball.vy > 0) {
        ball.y = brick.y + 60;
        ball.vy = -ball.speed;
        ball.vx = 0;
      }
    }

    expect(hits).toBe(2);
    expect(destroyed).toBe(1);
    expect(brick.hp).toBe(0);
    // Combo bleibt bei 1, weil zwischendurch kein weiterer Block fiel.
    expect(game.score.score).toBe(150);
  });

  it('ein Treffer setzt den Flash und läuft ab', () => {
    const game = startedGame([tinyLevel(3)]);
    aimAtBrick(game);
    const brick = game.bricks[0];
    if (!brick) throw new Error('kein Block');

    for (let i = 0; i < 20 && brick.flash === 0; i++) game.step(STEP);
    expect(brick.flash).toBeGreaterThan(0);

    for (let i = 0; i < 40; i++) game.step(STEP);
    expect(brick.flash).toBe(0);
  });
});

describe('Leben', () => {
  /**
   * Setzt den einzigen Ball an die Unterkante, nach unten gerichtet. Verloren ist
   * er erst, wenn er das Feld ganz verlassen hat, also einen Radius darunter —
   * ein Schritt reicht von hier aus.
   */
  function dropBall(game: Game): void {
    const ball = game.balls[0];
    if (!ball) throw new Error('kein Ball');
    ball.x = 20;
    ball.y = FIELD.height + BALL.radius;
    ball.vx = 0;
    ball.vy = ball.speed;
    ball.docked = false;
  }

  it('der letzte verlorene Ball kostet ein Leben und legt neu auf', () => {
    const game = startedGame([level01]);
    launch(game);
    dropBall(game);

    const events = game.step(STEP);
    expect(events.lifeLost).toBe(true);
    expect(game.score.lives).toBe(LIVES.start - 1);
    expect(game.machine.state).toBe('ready');
    expect(game.balls).toHaveLength(1);
    expect(game.balls[0]?.docked).toBe(true);
  });

  it('ein verlorener Ball kostet nichts, solange noch einer im Spiel ist', () => {
    const game = startedGame([level01]);
    launch(game);

    const first = game.balls[0];
    if (!first) throw new Error('kein Ball');
    const second: Ball = { ...first, x: 300, y: 400, vx: 0, vy: -first.speed };
    game.balls = [first, second];
    dropBall(game);

    const events = game.step(STEP);
    expect(events.lifeLost).toBe(false);
    expect(events.ballsLost).toBe(1);
    expect(game.score.lives).toBe(LIVES.start);
    expect(game.balls).toHaveLength(1);
    expect(game.machine.state).toBe('playing');
  });

  it('das breite Paddle fällt beim Ballverlust auf Normalbreite zurück', () => {
    const game = startedGame([level01]);
    launch(game);
    game.paddle.wide = true;
    game.paddle.transition = 1;
    game.paddle.width = PADDLE.widthWide;

    dropBall(game);
    game.step(STEP);
    expect(game.paddle.width).toBe(PADDLE.width);
    expect(game.paddle.wide).toBe(false);
  });

  it('ohne Leben ist das Spiel vorbei', () => {
    const game = startedGame([level01]);

    for (let life = 0; life < LIVES.start; life++) {
      launch(game);
      dropBall(game);
      game.step(STEP);
    }

    expect(game.score.lives).toBe(0);
    expect(game.machine.state).toBe('gameOver');
    expect(game.won).toBe(false);
  });
});

describe('Levelwechsel', () => {
  it('nach dem letzten Level ist das Spiel gewonnen', () => {
    const game = startedGame([tinyLevel(1)]);
    game.bricks.forEach((brick) => (brick.hp = 0));
    launch(game);
    game.step(STEP);
    expect(game.machine.state).toBe('levelComplete');

    game.handleInput(snapshot({ launch: true }));
    expect(game.won).toBe(true);
    expect(game.machine.state).toBe('gameOver');
  });

  it('sonst geht es ins nächste Level, schneller und mit neuen Blöcken', () => {
    const game = startedGame([tinyLevel(1), level01]);
    const firstSpeed = game.balls[0]?.speed ?? 0;

    game.bricks.forEach((brick) => (brick.hp = 0));
    launch(game);
    game.step(STEP);
    game.handleInput(snapshot({ launch: true }));

    expect(game.level).toBe(2);
    expect(game.machine.state).toBe('ready');
    expect(game.bricksRemaining).toBe(38);
    expect(game.balls[0]?.speed).toBeGreaterThan(firstSpeed);
  });
});

describe('ein Level komplett durchspielen', () => {
  it('räumt Level 1 ab, ohne dass die Punkte auseinanderlaufen', () => {
    const game = startedGame([level01]);
    const rng = createRng(20260918);

    let expectedScore = 0;
    let destroyed = 0;
    let steps = 0;
    // Versetzt den Aufprallpunkt auf dem Paddle, damit der Ball nicht senkrecht
    // in einer Spalte gefangen bleibt.
    let jitter = 0;
    let wasFalling = false;

    while (game.machine.state !== 'levelComplete' && steps < 400_000) {
      const ball = game.balls[0];
      if (!ball) throw new Error('kein Ball');

      const falling = ball.vy > 0;
      if (falling && !wasFalling) {
        jitter = rng.range(-PADDLE.width * 0.42, PADDLE.width * 0.42);
      }
      wasFalling = falling;

      const targetX = Math.min(Math.max(ball.x + jitter, 0), FIELD.width);
      game.handleInput(snapshot({ targetX, launch: game.machine.state === 'ready' }));

      const events = game.step(STEP);
      for (const brick of events.bricksDestroyed) {
        expectedScore += brick.points;
        destroyed++;
      }
      steps++;
    }

    expect(game.machine.state).toBe('levelComplete');
    expect(destroyed).toBe(38);
    expect(game.bricks.every((brick) => !isAlive(brick))).toBe(true);
    // Die Punkte stammen ausschliesslich aus zerstörten Blöcken.
    expect(game.score.score).toBe(expectedScore);
    // Untergrenze: 38 Blöcke à 50 Punkte, ohne jede Combo.
    expect(game.score.score).toBeGreaterThanOrEqual(38 * 50);
    // Obergrenze: alle Blöcke mit dem höchsten Multiplikator.
    expect(game.score.score).toBeLessThanOrEqual(38 * 50 * SCORING.comboMax);
    expect(game.score.lives).toBeGreaterThan(0);
  });
});

describe('Combo im Spielverlauf', () => {
  it('der Paddle-Kontakt setzt die Serie zurück', () => {
    const game = startedGame([level01]);
    launch(game);
    const ball = game.balls[0];
    if (!ball) throw new Error('kein Ball');

    game.score.combo = 4;
    // Ball direkt über dem Paddle, nach unten: der nächste Schritt trifft.
    ball.x = game.paddle.x;
    ball.y = PADDLE.y - BALL.radius - 2;
    ball.vx = 0;
    ball.vy = ball.speed;

    const events = game.step(STEP);
    expect(events.paddleHits).toBe(1);
    expect(game.score.combo).toBe(SCORING.comboMin);
  });
});
