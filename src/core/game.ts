import { BRICK, LEVELS, LIVES, SCORING } from '../config';
import { createBall, dockBall, launchBall, speedForLevel, type Ball } from '../entities/ball';
import { isAlive, type Brick } from '../entities/brick';
import {
  createPaddle,
  setPaddleWide,
  snapPaddleWidth,
  updatePaddle,
  type Paddle,
  type PaddleCommand,
} from '../entities/paddle';
import type { InputSnapshot } from '../input/input-state';
import { bricksFromLevel, type LevelDefinition } from '../levels/schema';
import { stepBall } from '../systems/physics';
import {
  createScoreState,
  loseLife,
  registerBrickDestroyed,
  registerPaddleHit,
  type ScoreState,
} from '../systems/scoring';
import { StateMachine } from './state-machine';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface DestroyedBrick extends Point {
  readonly maxHp: number;
  readonly points: number;
}

/** Was in einem Physikschritt passiert ist. Partikel und Sound hängen sich hier ein. */
export interface StepEvents {
  /** Treffer, die den Block nicht zerstört haben: Mittelpunkt des Blocks. */
  readonly bricksHit: Point[];
  readonly bricksDestroyed: DestroyedBrick[];
  paddleHits: number;
  wallHits: number;
  ballsLost: number;
  lifeLost: boolean;
  levelCleared: boolean;
  gameOver: boolean;
}

function noEvents(): StepEvents {
  return {
    bricksHit: [],
    bricksDestroyed: [],
    paddleHits: 0,
    wallHits: 0,
    ballsLost: 0,
    lifeLost: false,
    levelCleared: false,
    gameOver: false,
  };
}

function brickCenter(brick: Brick): Point {
  return { x: brick.x + BRICK.width / 2, y: brick.y + BRICK.height / 2 };
}

/**
 * Eine Spielsitzung: Zustandsmaschine, Spielfeldinhalt und Regeln an einem Ort,
 * ohne jede Browser-API. Dadurch lässt sich ein komplettes Level in einem Unit-Test
 * durchspielen (siehe tests/unit/game.test.ts).
 *
 * Aufrufreihenfolge pro Frame: einmal {@link handleInput}, danach {@link step} für
 * jeden fälligen Physikschritt. Eingaben mit Flankencharakter (Pause, Start) dürfen
 * nur einmal pro Frame ausgewertet werden, sonst schaltete die Pause mehrfach um.
 */
export class Game {
  readonly machine = new StateMachine();
  readonly paddle: Paddle = createPaddle();
  readonly score: ScoreState = createScoreState();
  balls: Ball[] = [];
  bricks: Brick[] = [];
  level = LEVELS.first;
  /** Alle Level geschafft — nur für die Beschriftung des Abschlussbildschirms. */
  won = false;

  private command: PaddleCommand = { axis: 0, targetX: null };

  constructor(private readonly levels: readonly LevelDefinition[]) {
    this.machine.send('booted');
  }

  get levelName(): string {
    return this.levels[this.level - 1]?.name ?? '';
  }

  get bricksRemaining(): number {
    return this.bricks.filter(isAlive).length;
  }

  /** Neues Spiel ab Level 1. */
  startGame(): void {
    this.score.score = 0;
    this.score.lives = LIVES.start;
    this.score.combo = SCORING.comboMin;
    this.level = LEVELS.first;
    this.won = false;
    this.machine.send('startGame');
    this.loadLevel();
  }

  handleInput(input: InputSnapshot): void {
    this.command = { axis: input.axis, targetX: input.targetX };

    if (input.pause && !this.machine.send('pause')) {
      this.machine.send('resume');
    }

    if (!input.launch) return;

    switch (this.machine.state) {
      case 'menu':
        this.startGame();
        break;
      case 'ready':
        this.machine.send('launch');
        for (const ball of this.balls) launchBall(ball);
        break;
      case 'levelComplete':
        this.advanceLevel();
        break;
      case 'gameOver':
        this.machine.send('toMenu');
        break;
      default:
        break;
    }
  }

  /** Ein Physikschritt. dt ist der feste Zeitschritt aus core/loop.ts. */
  step(dt: number): StepEvents {
    const events = noEvents();
    if (!this.machine.isRunning) return events;

    updatePaddle(this.paddle, this.command, dt);

    for (const brick of this.bricks) {
      if (brick.flash > 0) brick.flash = Math.max(brick.flash - dt, 0);
    }

    if (this.machine.state === 'ready') {
      for (const ball of this.balls) dockBall(ball, this.paddle.x);
      return events;
    }

    const survivors: Ball[] = [];
    for (const ball of this.balls) {
      const result = stepBall(ball, dt, { paddle: this.paddle, bricks: this.bricks });

      if (result.paddleHits > 0) {
        events.paddleHits += result.paddleHits;
        registerPaddleHit(this.score);
      }
      events.wallHits += result.wallHits;

      for (const index of result.brickHits) {
        const brick = this.bricks[index];
        if (!brick || !isAlive(brick)) continue;

        brick.hp--;
        brick.flash = BRICK.hitFlashDuration;

        if (isAlive(brick)) {
          events.bricksHit.push(brickCenter(brick));
        } else {
          const points = registerBrickDestroyed(this.score, brick.maxHp);
          events.bricksDestroyed.push({ ...brickCenter(brick), maxHp: brick.maxHp, points });
        }
      }

      if (result.lost) events.ballsLost++;
      else survivors.push(ball);
    }
    this.balls = survivors;

    // Erst wenn der letzte Ball unten durch ist, kostet es ein Leben.
    if (this.balls.length === 0) {
      events.lifeLost = true;
      setPaddleWide(this.paddle, false);
      snapPaddleWidth(this.paddle);

      if (loseLife(this.score)) {
        this.machine.send('ballLost');
        this.spawnBall();
      } else {
        this.machine.send('outOfLives');
        events.gameOver = true;
      }
      return events;
    }

    if (this.bricksRemaining === 0) {
      events.levelCleared = true;
      this.machine.send('levelCleared');
    }

    return events;
  }

  /** Nach dem Abschlussbildschirm: nächstes Level oder Spielende. */
  advanceLevel(): void {
    if (this.level >= this.levels.length) {
      // Die Zustandsmaschine kennt kein "gewonnen". Nach dem letzten Level endet
      // das Spiel auf demselben Abschlussbildschirm, nur anders beschriftet
      // (siehe DECISIONS.md).
      this.won = true;
      this.machine.send('nextLevel');
      this.machine.send('launch');
      this.machine.send('outOfLives');
      return;
    }

    this.level++;
    this.machine.send('nextLevel');
    this.loadLevel();
  }

  private loadLevel(): void {
    const definition = this.levels[this.level - 1];
    this.bricks = definition ? bricksFromLevel(definition) : [];
    setPaddleWide(this.paddle, false);
    snapPaddleWidth(this.paddle);
    this.spawnBall();
  }

  private spawnBall(): void {
    this.balls = [createBall(this.paddle.x, speedForLevel(this.level))];
  }
}
