import { BALL, BRICK, FIELD, LEVELS, LIVES, PADDLE, POWERUP, SCORING } from '../config';
import {
  createBall,
  dockBall,
  launchBall,
  setBallSpeed,
  speedForLevel,
  type Ball,
} from '../entities/ball';
import { brickBox, isAlive, type Brick } from '../entities/brick';
import { bulletBox, fireSalvo, isBulletGone, updateBullet, type Bullet } from '../entities/bullet';
import {
  createPaddle,
  paddleLeft,
  paddleRight,
  setPaddleWide,
  snapPaddleWidth,
  updatePaddle,
  type Paddle,
  type PaddleCommand,
} from '../entities/paddle';
import {
  capsuleBox,
  createCapsule,
  rollDrop,
  updateCapsule,
  type Capsule,
  type PowerUpKind,
  type TimedPowerUp,
} from '../entities/powerup';
import type { InputSnapshot } from '../input/input-state';
import { bricksFromLevel, type LevelDefinition } from '../levels/schema';
import { overlaps, type Aabb } from '../systems/collision';
import { stepBall } from '../systems/physics';
import {
  activateTimed,
  createPowerUpState,
  laserReady,
  resetPowerUps,
  slowMultiplier,
  splitBall,
  tickTimers,
  updateSlowBlend,
  type PowerUpState,
} from '../systems/powerups';
import {
  createScoreState,
  grantExtraLife,
  loseLife,
  registerBrickDestroyed,
  registerPaddleHit,
  type ScoreState,
} from '../systems/scoring';
import { createRng, type Rng } from './rng';
import { StateMachine } from './state-machine';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface DestroyedBrick extends Point {
  readonly maxHp: number;
  readonly points: number;
  /** Flugrichtung des Treffers, normiert: Ball vor dem Abprall oder Laser nach oben. */
  readonly dirX: number;
  readonly dirY: number;
}

/** Richtung eines Treffers, normiert. */
interface Direction {
  readonly x: number;
  readonly y: number;
}

const LASER_DIRECTION: Direction = { x: 0, y: -1 };

export interface CaughtPowerUp {
  readonly kind: PowerUpKind;
  /** Nur beim Extraleben: ein Leben dazu oder, bei vollen Leben, Punkte. */
  readonly result?: 'life' | 'points';
}

/** Was in einem Physikschritt passiert ist. Partikel und Sound hängen sich hier ein. */
export interface StepEvents {
  /** Treffer, die den Block nicht zerstört haben: Mittelpunkt des Blocks. */
  readonly bricksHit: Point[];
  readonly bricksDestroyed: DestroyedBrick[];
  /** Neu fallende Kapseln, Kopie des Startzustands. */
  readonly capsulesDropped: Capsule[];
  readonly powerUpsCaught: CaughtPowerUp[];
  readonly powerUpsExpired: TimedPowerUp[];
  shotsFired: number;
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
  };
}

function brickCenter(brick: Brick): Point {
  return { x: brick.x + BRICK.width / 2, y: brick.y + BRICK.height / 2 };
}

function paddleBox(paddle: Paddle): Aabb {
  return {
    minX: paddleLeft(paddle),
    maxX: paddleRight(paddle),
    minY: PADDLE.y,
    maxY: PADDLE.y + PADDLE.height,
  };
}

/** Zahlen für den Abschlussbildschirm eines Levels. */
export interface LevelStats {
  bricksTotal: number;
  bricksDestroyed: number;
  /** Gespielte Zeit in Sekunden, ohne Pause und ohne Wartezeit vor dem Start. */
  time: number;
  /** Höchster Multiplikator, mit dem ein Block in diesem Level gezählt wurde. */
  maxCombo: number;
  powerUpsCaught: number;
  scoreAtStart: number;
}

function emptyStats(scoreAtStart: number, bricksTotal: number): LevelStats {
  return {
    bricksTotal,
    bricksDestroyed: 0,
    time: 0,
    maxCombo: SCORING.comboMin,
    powerUpsCaught: 0,
    scoreAtStart,
  };
}

/**
 * Ein laufender Durchgang, so weit, dass er sich nach dem Hauptmenü oder einem
 * Neuladen fortsetzen lässt: Level, Punkte beim Levelstart und die Leben von jetzt.
 * Ein Level beginnt beim Fortsetzen von vorn, wie bei "Level neu starten".
 */
export interface RunState {
  readonly level: number;
  readonly score: number;
  readonly lives: number;
}

export interface GameOptions {
  /** Seed für Power-up-Drops. Gleicher Seed und gleiche Eingaben ergeben dieselbe Partie. */
  readonly seed?: number;
  /** Überschreibt POWERUP.dropChance, z. B. 0 für Tests ohne Power-ups. */
  readonly dropChance?: number;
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
  readonly powerUps: PowerUpState = createPowerUpState();
  balls: Ball[] = [];
  bricks: Brick[] = [];
  capsules: Capsule[] = [];
  bullets: Bullet[] = [];
  level: number = LEVELS.first;
  stats: LevelStats = emptyStats(0, 0);
  /**
   * Durchgang, den die Leertaste im Menü fortsetzt. Ohne ihn startet sie ein neues
   * Spiel. Gesetzt von aussen (Speicher), damit Taste und Menü-Button dasselbe tun.
   */
  resumable: RunState | null = null;
  /** Alle Level geschafft — nur für die Beschriftung des Abschlussbildschirms. */
  won = false;

  private command: PaddleCommand = { axis: 0, targetX: null };
  /** Fire-Flanke aus handleInput, wird im nächsten Physikschritt verbraucht. */
  private fireRequested = false;
  private readonly rng: Rng;
  private readonly dropChance: number;

  constructor(
    private readonly levels: readonly LevelDefinition[],
    options: GameOptions = {},
  ) {
    this.rng = createRng(options.seed ?? 1);
    this.dropChance = options.dropChance ?? POWERUP.dropChance;
    this.machine.send('booted');
  }

  get levelName(): string {
    return this.levels[this.level - 1]?.name ?? '';
  }

  get bricksRemaining(): number {
    return this.bricks.filter(isAlive).length;
  }

  get laserActive(): boolean {
    return this.powerUps.timers.laser > 0;
  }

  /** Grundtempo des Levels, vor Slow Motion. */
  get baseSpeed(): number {
    return speedForLevel(this.level);
  }

  /**
   * Neues Spiel ab Level 1, oder mit `run` die Fortsetzung eines gespeicherten
   * Durchgangs. Ein ungültiger Stand (Level, das es nicht gibt; keine Leben) startet
   * neu, statt in einem kaputten Zustand zu landen.
   */
  startGame(run?: RunState): void {
    const resume = run && this.isValidRun(run) ? run : null;
    this.score.score = resume?.score ?? 0;
    this.score.lives = resume?.lives ?? LIVES.start;
    this.score.combo = SCORING.comboMin;
    this.level = resume?.level ?? LEVELS.first;
    this.won = false;
    this.machine.send('startGame');
    this.loadLevel();
  }

  /** Aus der Pause zurück, in den Zustand, aus dem sie kam. */
  resume(): void {
    this.machine.send('resume');
  }

  /**
   * Aus der Pause: dasselbe Level von vorn. Der Score fällt auf den Stand beim
   * Levelstart zurück, die Leben bleiben, wie sie sind — sonst liessen sich
   * verlorene Leben per Neustart zurückholen.
   */
  restartLevel(): void {
    if (!this.machine.send('restartLevel')) return;
    this.score.score = this.stats.scoreAtStart;
    this.score.combo = SCORING.comboMin;
    this.loadLevel();
  }

  /**
   * Was sich vom aktuellen Durchgang speichern lässt, oder null, wenn es nichts
   * fortzusetzen gibt (Spielende, letztes Level geschafft). Im Menü gibt es keinen
   * laufenden Durchgang; dort entscheidet der Aufrufer, den alten zu behalten.
   */
  get run(): RunState | null {
    switch (this.machine.state) {
      case 'ready':
      case 'playing':
      case 'paused':
        return { level: this.level, score: this.stats.scoreAtStart, lives: this.score.lives };
      case 'levelComplete':
        // Geschafft ist geschafft: fortgesetzt wird im nächsten Level.
        return this.level < this.levels.length
          ? { level: this.level + 1, score: this.score.score, lives: this.score.lives }
          : null;
      case 'boot':
      case 'menu':
      case 'gameOver':
        return null;
    }
  }

  isValidRun(run: RunState): boolean {
    return (
      Number.isSafeInteger(run.level) &&
      run.level >= LEVELS.first &&
      run.level <= this.levels.length &&
      Number.isSafeInteger(run.lives) &&
      run.lives >= 1 &&
      run.lives <= LIVES.max &&
      Number.isSafeInteger(run.score) &&
      run.score >= 0
    );
  }

  toMenu(): void {
    this.machine.send('toMenu');
  }

  handleInput(input: InputSnapshot): void {
    this.command = { axis: input.axis, targetX: input.targetX };
    if (input.fire && this.machine.state === 'playing') this.fireRequested = true;

    if (input.pause && !this.machine.send('pause')) {
      this.machine.send('resume');
    }

    if (!input.launch) return;

    switch (this.machine.state) {
      case 'menu':
        this.startGame(this.resumable ?? undefined);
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

    this.stats.time += dt;
    this.updatePowerUps(dt, events);
    this.updateBullets(dt, events);

    const survivors: Ball[] = [];
    for (const ball of this.balls) {
      // Die Richtung vor dem Schritt: nach dem Abprall zeigte sie vom Block weg.
      const length = Math.hypot(ball.vx, ball.vy) || 1;
      const incoming: Direction = { x: ball.vx / length, y: ball.vy / length };
      const result = stepBall(ball, dt, { paddle: this.paddle, bricks: this.bricks });

      if (result.paddleHits > 0) {
        events.paddleHits += result.paddleHits;
        registerPaddleHit(this.score);
      }
      events.wallHits += result.wallHits;

      for (const index of result.brickHits) this.damageBrick(index, incoming, events);

      if (result.lost) events.ballsLost++;
      else survivors.push(ball);
    }
    this.balls = survivors;

    this.updateCapsules(dt, events);

    // Erst wenn der letzte Ball unten durch ist, kostet es ein Leben.
    if (this.balls.length === 0) {
      events.lifeLost = true;
      this.clearPowerUps();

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
    this.stats = emptyStats(this.score.score, this.bricks.length);
    this.clearPowerUps();
    this.spawnBall();
  }

  private spawnBall(): void {
    this.balls = [createBall(this.paddle.x, this.baseSpeed)];
  }

  /** Ein Treffer auf einen Block, egal ob von Ball oder Laser. */
  private damageBrick(index: number, direction: Direction, events: StepEvents): void {
    const brick = this.bricks[index];
    if (!brick || !isAlive(brick)) return;

    brick.hp--;
    brick.flash = BRICK.hitFlashDuration;

    const center = brickCenter(brick);
    if (isAlive(brick)) {
      events.bricksHit.push(center);
      return;
    }

    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.score.combo);
    this.stats.bricksDestroyed++;
    const points = registerBrickDestroyed(this.score, brick.maxHp);
    events.bricksDestroyed.push({
      ...center,
      maxHp: brick.maxHp,
      points,
      dirX: direction.x,
      dirY: direction.y,
    });

    const kind = rollDrop(this.rng, this.dropChance);
    if (kind) {
      const capsule = createCapsule(center.x, center.y, kind);
      this.capsules.push(capsule);
      events.capsulesDropped.push({ ...capsule });
    }
  }

  /** Laufzeiten, Slow-Motion-Übergang und Laser-Salven. */
  private updatePowerUps(dt: number, events: StepEvents): void {
    for (const kind of tickTimers(this.powerUps, dt)) {
      events.powerUpsExpired.push(kind);
      if (kind === 'wide') setPaddleWide(this.paddle, false);
    }

    updateSlowBlend(this.powerUps, dt);
    const speed = Math.min(this.baseSpeed * slowMultiplier(this.powerUps), BALL.maxSpeed);
    for (const ball of this.balls) {
      if (ball.speed !== speed) setBallSpeed(ball, speed);
    }

    if (laserReady(this.powerUps, dt, this.fireRequested)) {
      const salvo = fireSalvo(this.paddle);
      this.bullets.push(...salvo);
      events.shotsFired += salvo.length;
    }
    this.fireRequested = false;
  }

  /**
   * Laserschüsse fliegen knapp 6 px pro Schritt gegen 20 px Blockhöhe, ein statischer
   * Überlappungstest reicht. Überlappt ein Schuss mehrere Blöcke, zählt der unterste:
   * den hat er zuerst erreicht.
   */
  private updateBullets(dt: number, events: StepEvents): void {
    const remaining: Bullet[] = [];
    for (const bullet of this.bullets) {
      updateBullet(bullet, dt);
      const box = bulletBox(bullet);

      let target = -1;
      let lowest = Number.NEGATIVE_INFINITY;
      this.bricks.forEach((brick, index) => {
        if (!isAlive(brick) || !overlaps(box, brickBox(brick))) return;
        if (brick.y > lowest) {
          lowest = brick.y;
          target = index;
        }
      });

      if (target >= 0) this.damageBrick(target, LASER_DIRECTION, events);
      else if (!isBulletGone(bullet)) remaining.push(bullet);
    }
    this.bullets = remaining;
  }

  private updateCapsules(dt: number, events: StepEvents): void {
    const paddle = paddleBox(this.paddle);
    const remaining: Capsule[] = [];
    for (const capsule of this.capsules) {
      updateCapsule(capsule, dt);
      const box = capsuleBox(capsule);
      if (overlaps(box, paddle)) {
        this.stats.powerUpsCaught++;
        events.powerUpsCaught.push(this.applyPowerUp(capsule.kind));
      } else if (box.minY <= FIELD.height) remaining.push(capsule);
    }
    this.capsules = remaining;
  }

  private applyPowerUp(kind: PowerUpKind): CaughtPowerUp {
    switch (kind) {
      case 'wide':
        activateTimed(this.powerUps, 'wide');
        setPaddleWide(this.paddle, true);
        return { kind };
      case 'laser':
      case 'slow':
        activateTimed(this.powerUps, kind);
        return { kind };
      case 'multi':
        this.balls.push(...splitBall(this.balls, this.paddle.x));
        return { kind };
      case 'life':
        return { kind, result: grantExtraLife(this.score) };
    }
  }

  /** Nach Lebensverlust und beim Levelstart: alle Effekte sofort aus, Feld leer. */
  private clearPowerUps(): void {
    resetPowerUps(this.powerUps);
    this.capsules = [];
    this.bullets = [];
    this.fireRequested = false;
    setPaddleWide(this.paddle, false);
    snapPaddleWidth(this.paddle);
  }
}
