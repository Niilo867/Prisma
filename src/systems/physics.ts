import { BALL, FIELD, PADDLE } from '../config';
import { setBallAngle, type Ball } from '../entities/ball';
import { brickBox, isAlive, type Brick } from '../entities/brick';
import { paddleLeft, paddleRight, type Paddle } from '../entities/paddle';
import { isApproaching, reflect, sweepCircleAabb, type Aabb, type Hit } from './collision';

/**
 * Wie viele Kontakte in einem Schritt hintereinander aufgelöst werden. Bei 120 Hz
 * legt der Ball höchstens 6 px zurück, mehr als zwei Kontakte sind also praktisch
 * unmöglich. Bleibt danach Bewegung übrig, verfällt sie: der Ball kommt minimal zu
 * kurz, statt ungeprüft durch Geometrie zu rutschen.
 */
const MAX_RESOLUTIONS = 4;

/** Kontakte innerhalb dieser Zeitspanne gelten als gleichzeitig. */
const SIMULTANEOUS = 1e-9;

/** Die Wände sind Rechtecke ausserhalb des Feldes — gleicher Test wie für Blöcke. */
const WALL_DEPTH = 10_000;

const WALLS: readonly Aabb[] = [
  { minX: -WALL_DEPTH, maxX: 0, minY: -WALL_DEPTH, maxY: FIELD.height + WALL_DEPTH },
  {
    minX: FIELD.width,
    maxX: FIELD.width + WALL_DEPTH,
    minY: -WALL_DEPTH,
    maxY: FIELD.height + WALL_DEPTH,
  },
  { minX: -WALL_DEPTH, maxX: FIELD.width + WALL_DEPTH, minY: -WALL_DEPTH, maxY: 0 },
];

interface Candidate {
  readonly hit: Hit;
  readonly kind: 'wall' | 'paddle' | 'brick';
  /** Index in world.bricks, oder -1 für Wand und Paddle. */
  readonly index: number;
}

export interface World {
  readonly paddle: Paddle;
  readonly bricks: readonly Brick[];
}

export interface StepResult {
  /** Getroffene Blöcke als Index in world.bricks, frühester Kontakt zuerst. */
  readonly brickHits: number[];
  paddleHits: number;
  wallHits: number;
  /** Der Ball hat das Feld unten verlassen. */
  lost: boolean;
}

function paddleBox(paddle: Paddle): Aabb {
  return {
    minX: paddleLeft(paddle),
    maxX: paddleRight(paddle),
    minY: PADDLE.y,
    maxY: PADDLE.y + PADDLE.height,
  };
}

/**
 * Bewegt einen Ball um dt und löst dabei alle Kontakte auf. Der früheste Kontakt
 * gewinnt; mehrere gleichzeitige Kontakte werden über die Summe ihrer Normalen
 * aufgelöst. Dadurch prallt ein Ball, der genau auf die Fuge zwischen zwei Blöcken
 * trifft, gerade zurück statt willkürlich zur Seite — und beschädigt beide.
 */
export function stepBall(ball: Ball, dt: number, world: World): StepResult {
  const result: StepResult = { brickHits: [], paddleHits: 0, wallHits: 0, lost: false };
  if (ball.docked || dt <= 0) return result;

  let remaining = dt;

  for (let pass = 0; pass < MAX_RESOLUTIONS && remaining > 0; pass++) {
    const dx = ball.vx * remaining;
    const dy = ball.vy * remaining;
    const candidates: Candidate[] = [];

    const add = (hit: Hit | null, kind: Candidate['kind'], index = -1): void => {
      // Nur Kontakte zählen, bei denen der Ball in die Fläche hineinläuft. Das
      // verhindert, dass ein gerade abgeprallter Ball dieselbe Fläche erneut trifft.
      if (hit && isApproaching(ball.vx, ball.vy, hit.nx, hit.ny)) {
        candidates.push({ hit, kind, index });
      }
    };

    for (const wall of WALLS) {
      add(sweepCircleAabb(ball.x, ball.y, BALL.radius, dx, dy, wall), 'wall');
    }
    add(sweepCircleAabb(ball.x, ball.y, BALL.radius, dx, dy, paddleBox(world.paddle)), 'paddle');
    for (let i = 0; i < world.bricks.length; i++) {
      const brick = world.bricks[i];
      if (!brick || !isAlive(brick)) continue;
      add(sweepCircleAabb(ball.x, ball.y, BALL.radius, dx, dy, brickBox(brick)), 'brick', i);
    }

    if (candidates.length === 0) {
      ball.x += dx;
      ball.y += dy;
      break;
    }

    // Der früheste Kontakt gewinnt; was praktisch gleichzeitig passiert, zählt mit.
    let earliest = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) earliest = Math.min(earliest, candidate.hit.t);
    const active = candidates.filter((candidate) => candidate.hit.t <= earliest + SIMULTANEOUS);

    ball.x += dx * earliest;
    ball.y += dy * earliest;
    remaining *= 1 - earliest;

    let nx = 0;
    let ny = 0;
    for (const candidate of active) {
      nx += candidate.hit.nx;
      ny += candidate.hit.ny;
    }

    const paddleContact = active.some((candidate) => candidate.kind === 'paddle');
    if (paddleContact && ny < 0) {
      // Der Abprallwinkel hängt vom Treffpunkt ab, nicht von der Einfallsrichtung.
      bouncePaddle(ball, world.paddle);
    } else {
      const length = Math.hypot(nx, ny);
      if (length > 0) {
        const reflected = reflect(ball.vx, ball.vy, nx / length, ny / length);
        ball.vx = reflected.vx;
        ball.vy = reflected.vy;
      }
    }

    for (const candidate of active) {
      if (candidate.kind === 'brick') result.brickHits.push(candidate.index);
    }
    if (paddleContact) result.paddleHits++;
    if (active.some((candidate) => candidate.kind === 'wall')) result.wallHits++;
  }

  if (ball.y - BALL.radius > FIELD.height) result.lost = true;
  return result;
}

/**
 * Abprall am Paddle: der Treffpunkt bestimmt den Winkel zur Senkrechten, maximal
 * BALL.maxBounceAngle. Die Mitte spielt gerade nach oben, die Kanten am steilsten.
 */
export function bouncePaddle(ball: Ball, paddle: Paddle): void {
  const half = paddle.width / 2;
  const offset = Math.min(Math.max((ball.x - paddle.x) / half, -1), 1);
  setBallAngle(ball, offset * BALL.maxBounceAngle, true);
}
