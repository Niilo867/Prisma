import { EASE } from '../config';

/**
 * Kubische Bézierkurve wie in CSS: (0,0), (x1,y1), (x2,y2), (1,1). Zu einem
 * Zeitanteil t wird erst der Kurvenparameter u mit x(u) = t gesucht (Newton, mit
 * Bisektion als Rückfall), dann y(u) zurückgegeben.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const coordinate = (u: number, a: number, b: number): number => {
    const inv = 1 - u;
    return 3 * inv * inv * u * a + 3 * inv * u * u * b + u * u * u;
  };
  const slope = (u: number, a: number, b: number): number => {
    const inv = 1 - u;
    return 3 * inv * inv * a + 6 * inv * u * (b - a) + 3 * u * u * (1 - b);
  };

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    let u = t;
    for (let i = 0; i < 8; i++) {
      const error = coordinate(u, x1, x2) - t;
      if (Math.abs(error) < 1e-6) return coordinate(u, y1, y2);
      const d = slope(u, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      u -= error / d;
    }

    let low = 0;
    let high = 1;
    u = t;
    for (let i = 0; i < 30; i++) {
      const x = coordinate(u, x1, x2);
      if (Math.abs(x - t) < 1e-6) break;
      if (x < t) low = u;
      else high = u;
      u = (low + high) / 2;
    }
    return coordinate(u, y1, y2);
  };
}

/** Die eine Kurve des Designs (--ease). */
export const ease = cubicBezier(EASE.x1, EASE.y1, EASE.x2, EASE.y2);
