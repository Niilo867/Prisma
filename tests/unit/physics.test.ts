import { describe, expect, it } from 'vitest';
import { BALL, BRICK, FIELD, PADDLE } from '../../src/config';
import { createRng } from '../../src/core/rng';
import { ballAngleFromVertical, createBall, launchBall, type Ball } from '../../src/entities/ball';
import { brickBox, createBrick, isAlive, type Brick } from '../../src/entities/brick';
import { createPaddle, type Paddle } from '../../src/entities/paddle';
import { stepBall, type World } from '../../src/systems/physics';

const DEGREE = Math.PI / 180;

function world(bricks: Brick[] = [], paddle: Paddle = createPaddle()): World {
  return { paddle, bricks };
}

function movingBall(x: number, y: number, vx: number, vy: number): Ball {
  return { x, y, vx, vy, speed: Math.hypot(vx, vy), docked: false };
}

describe('Abprall am Paddle', () => {
  const speed = BALL.startSpeed;

  function bounceOffPaddle(offsetFromCenter: number): Ball {
    const paddle = createPaddle();
    const ball = movingBall(paddle.x + offsetFromCenter, PADDLE.y - BALL.radius - 4, 0, speed);
    stepBall(ball, 0.05, world([], paddle));
    return ball;
  }

  it('die Mitte spielt gerade nach oben', () => {
    const ball = bounceOffPaddle(0);
    expect(ball.vy).toBeLessThan(0);
    expect(ball.vx).toBeCloseTo(0, 10);
  });

  it('die rechte Kante gibt den maximalen Winkel nach rechts', () => {
    const ball = bounceOffPaddle(PADDLE.width / 2);
    expect(ballAngleFromVertical(ball) / DEGREE).toBeCloseTo(60, 6);
  });

  it('die linke Kante gibt den maximalen Winkel nach links', () => {
    const ball = bounceOffPaddle(-PADDLE.width / 2);
    expect(ballAngleFromVertical(ball) / DEGREE).toBeCloseTo(-60, 6);
  });

  it('die halbe Kante gibt den halben Winkel', () => {
    const ball = bounceOffPaddle(PADDLE.width / 4);
    expect(ballAngleFromVertical(ball) / DEGREE).toBeCloseTo(30, 6);
  });

  it('jenseits der Kante wird der Winkel begrenzt, nicht ueberdreht', () => {
    const paddle = createPaddle();
    // Treffer auf die rechte obere Ecke des Paddles.
    const ball = movingBall(paddle.x + PADDLE.width / 2 + 4, PADDLE.y - BALL.radius - 4, 0, speed);
    stepBall(ball, 0.05, world([], paddle));
    expect(Math.abs(ballAngleFromVertical(ball))).toBeLessThanOrEqual(BALL.maxBounceAngle + 1e-9);
    expect(ball.vy).toBeLessThan(0);
  });

  it('das Tempo bleibt erhalten', () => {
    const ball = bounceOffPaddle(PADDLE.width / 3);
    expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(speed, 8);
  });

  it('zaehlt den Paddle-Kontakt', () => {
    const paddle = createPaddle();
    const ball = movingBall(paddle.x, PADDLE.y - BALL.radius - 4, 0, speed);
    const result = stepBall(ball, 0.05, world([], paddle));
    expect(result.paddleHits).toBe(1);
  });
});

describe('Waende', () => {
  it('spiegelt an der linken Wand', () => {
    const ball = movingBall(20, 400, -600, 0);
    const result = stepBall(ball, 0.05, world());
    expect(ball.vx).toBeGreaterThan(0);
    expect(ball.x).toBeGreaterThanOrEqual(BALL.radius);
    expect(result.wallHits).toBe(1);
  });

  it('spiegelt an der rechten Wand', () => {
    const ball = movingBall(FIELD.width - 20, 400, 600, 0);
    stepBall(ball, 0.05, world());
    expect(ball.vx).toBeLessThan(0);
    expect(ball.x).toBeLessThanOrEqual(FIELD.width - BALL.radius);
  });

  it('spiegelt an der Decke', () => {
    const ball = movingBall(300, 20, 0, -600);
    stepBall(ball, 0.05, world());
    expect(ball.vy).toBeGreaterThan(0);
    expect(ball.y).toBeGreaterThanOrEqual(BALL.radius);
  });

  it('meldet den Verlust unten', () => {
    const ball = movingBall(300, FIELD.height - 10, 0, 600);
    const result = stepBall(ball, 0.1, world());
    expect(result.lost).toBe(true);
  });

  it('meldet keinen Verlust, solange der Ball im Feld ist', () => {
    const ball = movingBall(300, 400, 0, 600);
    expect(stepBall(ball, 0.01, world()).lost).toBe(false);
  });
});

describe('Bloecke', () => {
  it('trifft die Unterseite und kehrt senkrecht um', () => {
    const brick = createBrick(200, 300, 1);
    const ball = movingBall(225, 340, 0, -600);
    const result = stepBall(ball, 0.05, world([brick]));
    expect(result.brickHits).toEqual([0]);
    expect(ball.vy).toBeGreaterThan(0);
    expect(ball.vx).toBeCloseTo(0, 10);
  });

  it('trifft die Seite und kehrt waagrecht um', () => {
    const brick = createBrick(200, 300, 1);
    const ball = movingBall(160, 310, 600, 0);
    // 0.1 s bei 600 px/s sind 60 px; die Kante liegt 32 px entfernt.
    const result = stepBall(ball, 0.1, world([brick]));
    expect(result.brickHits).toEqual([0]);
    expect(ball.vx).toBeLessThan(0);
    expect(ball.vy).toBeCloseTo(0, 10);
  });

  it('ignoriert zerstoerte Bloecke', () => {
    const brick = createBrick(200, 300, 1);
    brick.hp = 0;
    const ball = movingBall(225, 340, 0, -600);
    const result = stepBall(ball, 0.05, world([brick]));
    expect(result.brickHits).toEqual([]);
    expect(ball.vy).toBeLessThan(0);
  });

  it('loest mehrere Treffer in einem Schritt nach Zeitpunkt auf', () => {
    const upper = createBrick(200, 100, 1);
    const lower = createBrick(200, 200, 1);
    // Zwischen beiden nach oben: erst die Unterseite von oben, dann zurueck auf unten.
    const ball = movingBall(225, 160, 0, -BALL.maxSpeed);
    const result = stepBall(ball, 0.2, world([upper, lower]));
    expect(result.brickHits).toEqual([0, 1]);
  });

  it('prallt an der Fuge zwischen zwei Bloecken gerade zurueck und trifft beide', () => {
    const left = createBrick(100, 100, 1);
    const right = createBrick(100 + BRICK.width + BRICK.gap, 100, 1);
    const seam = 100 + BRICK.width + BRICK.gap / 2;
    const ball = movingBall(seam, 200, 0, -600);

    const result = stepBall(ball, 0.15, world([left, right]));
    expect([...result.brickHits].sort()).toEqual([0, 1]);
    expect(ball.vy).toBeGreaterThan(0);
    expect(ball.vx).toBeCloseTo(0, 8);
  });

  it('passt nicht durch die Fuge, auch nicht bei Hoechsttempo', () => {
    const left = createBrick(100, 100, 1);
    const right = createBrick(100 + BRICK.width + BRICK.gap, 100, 1);
    const seam = 100 + BRICK.width + BRICK.gap / 2;
    const ball = movingBall(seam, 300, 0, -BALL.maxSpeed);

    stepBall(ball, 0.5, world([left, right]));
    expect(ball.y).toBeGreaterThan(100 + BRICK.height);
  });
});

describe('kein Tunneling', () => {
  it('erkennt einen Block auch bei einem Schritt ueber 300 px', () => {
    const brick = createBrick(200, 100, 1);
    const ball = movingBall(225, 500, 0, -BALL.maxSpeed);
    // 0.7 s bei 720 px/s sind 504 px, ein Vielfaches der Blockhoehe.
    const result = stepBall(ball, 0.7, world([brick]));
    expect(result.brickHits).toEqual([0]);
    expect(ball.y).toBeGreaterThan(brickBox(brick).maxY);
  });

  it('bleibt ueber tausende Schritte bei Hoechsttempo im Feld', () => {
    const rng = createRng(4711);
    const bricks: Brick[] = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < BRICK.cols; col++) {
        bricks.push(
          createBrick(
            BRICK.margin + col * (BRICK.width + BRICK.gap),
            BRICK.top + row * (BRICK.height + BRICK.gap),
            // Haelt durch, damit das Feld voll bleibt.
            9,
          ),
        );
      }
    }

    const paddle = createPaddle();
    const ball = createBall(paddle.x, BALL.maxSpeed);
    launchBall(ball, rng.range(-BALL.maxBounceAngle, BALL.maxBounceAngle));

    // Verstoesse werden gesammelt und einmal geprueft: 20.000 mal expect() aufzurufen
    // kostet mehr Zeit als die Physik selbst.
    const violations: string[] = [];
    const step = 1 / 120;

    for (let i = 0; i < 20_000; i++) {
      // Das Paddle wandert mit, damit der Ball unten nicht sofort verloren geht.
      paddle.x = Math.min(Math.max(ball.x, paddle.width / 2), FIELD.width - paddle.width / 2);
      const result = stepBall(ball, step, { paddle, bricks });

      if (result.lost) violations.push(`Schritt ${String(i)}: Ball verloren`);
      if (ball.x < BALL.radius - 1e-6 || ball.x > FIELD.width - BALL.radius + 1e-6) {
        violations.push(`Schritt ${String(i)}: x ausserhalb (${String(ball.x)})`);
      }
      if (ball.y < BALL.radius - 1e-6) {
        violations.push(`Schritt ${String(i)}: y ausserhalb (${String(ball.y)})`);
      }
      if (Math.abs(Math.hypot(ball.vx, ball.vy) - BALL.maxSpeed) > 1e-6) {
        violations.push(`Schritt ${String(i)}: Tempo verschoben`);
      }

      // Und niemals in einem Block stecken.
      for (const brick of bricks) {
        if (!isAlive(brick)) continue;
        const box = brickBox(brick);
        if (ball.x > box.minX && ball.x < box.maxX && ball.y > box.minY && ball.y < box.maxY) {
          violations.push(
            `Schritt ${String(i)}: im Block bei (${String(box.minX)}, ${String(box.minY)})`,
          );
        }
      }

      if (violations.length > 0) break;
    }

    expect(violations).toEqual([]);
  });
});

describe('ruhender Ball', () => {
  it('bewegt sich nicht, solange er auf dem Paddle liegt', () => {
    const paddle = createPaddle();
    const ball = createBall(paddle.x, BALL.startSpeed);
    const result = stepBall(ball, 0.1, world([], paddle));
    expect(ball.y).toBe(PADDLE.y - BALL.radius - BALL.startOffsetY);
    expect(result.brickHits).toEqual([]);
  });
});
