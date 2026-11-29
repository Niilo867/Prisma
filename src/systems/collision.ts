/**
 * Swept Collision: Kreis gegen achsenparalleles Rechteck.
 *
 * Statt die Position nach der Bewegung zu prüfen, wird die Bewegung selbst
 * geschnitten. Damit kann kein Ball durch einen Block hindurchrutschen, auch
 * wenn der Schritt grösser wäre als der Block.
 *
 * Verfahren: das Rechteck wird um den Ballradius aufgeblasen (Minkowski-Summe),
 * dann ein Strahl-Slab-Test darauf. Liegt der Eintrittspunkt in der Eckzone des
 * aufgeblasenen Rechtecks, ist die echte Kontur dort ein Viertelkreis — dieser
 * Fall wird eigens als Strahl-Kreis-Schnitt gelöst. Ohne das würden Ecken als
 * rechtwinklig behandelt und lieferten falsche Normalen.
 */

export interface Aabb {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface Hit {
  /** Anteil der Bewegung bis zum Kontakt, 0 bis 1. */
  readonly t: number;
  /** Einheitsnormale der Oberfläche am Kontaktpunkt. */
  readonly nx: number;
  readonly ny: number;
}

/**
 * Schneidet die Bewegung (dx, dy) eines Kreises mit einem Rechteck.
 * Gibt null zurück, wenn es im Schritt keinen Kontakt gibt oder der Kreis
 * bereits im Rechteck steckt.
 */
export function sweepCircleAabb(
  cx: number,
  cy: number,
  radius: number,
  dx: number,
  dy: number,
  box: Aabb,
): Hit | null {
  if (dx === 0 && dy === 0) return null;

  // Ein Mittelpunkt im Rechteck heisst: der Ball steckt schon drin. Dafür ist
  // dieser Test nicht zuständig, sonst käme eine willkürliche Normale heraus.
  if (cx > box.minX && cx < box.maxX && cy > box.minY && cy < box.maxY) return null;

  const minX = box.minX - radius;
  const minY = box.minY - radius;
  const maxX = box.maxX + radius;
  const maxY = box.maxY + radius;

  let enter = 0;
  let exit = 1;

  if (dx === 0) {
    if (cx < minX || cx > maxX) return null;
  } else {
    const t1 = (minX - cx) / dx;
    const t2 = (maxX - cx) / dx;
    enter = Math.max(enter, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
  }

  if (dy === 0) {
    if (cy < minY || cy > maxY) return null;
  } else {
    const t1 = (minY - cy) / dy;
    const t2 = (maxY - cy) / dy;
    enter = Math.max(enter, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
  }

  if (enter > exit) return null;

  const hitX = cx + dx * enter;
  const hitY = cy + dy * enter;
  const besideX = hitY >= box.minY && hitY <= box.maxY;
  const besideY = hitX >= box.minX && hitX <= box.maxX;

  if (besideX && besideY) return null; // Mittelpunkt im Rechteck, s. o.
  if (besideX) return { t: enter, nx: hitX < box.minX ? -1 : 1, ny: 0 };
  if (besideY) return { t: enter, nx: 0, ny: hitY < box.minY ? -1 : 1 };

  const cornerX = hitX < box.minX ? box.minX : box.maxX;
  const cornerY = hitY < box.minY ? box.minY : box.maxY;
  return sweepCircleCorner(cx, cy, radius, dx, dy, cornerX, cornerY);
}

/** Strahl gegen den Viertelkreis an einer Ecke. */
function sweepCircleCorner(
  cx: number,
  cy: number,
  radius: number,
  dx: number,
  dy: number,
  cornerX: number,
  cornerY: number,
): Hit | null {
  const ox = cx - cornerX;
  const oy = cy - cornerY;
  const a = dx * dx + dy * dy;
  const b = 2 * (dx * ox + dy * oy);
  const c = ox * ox + oy * oy - radius * radius;

  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;

  const t = (-b - Math.sqrt(discriminant)) / (2 * a);
  if (t < 0 || t > 1) return null;

  const nx = (ox + dx * t) / radius;
  const ny = (oy + dy * t) / radius;
  return { t, nx, ny };
}

/** Spiegelt einen Vektor an einer Einheitsnormalen. */
export function reflect(
  vx: number,
  vy: number,
  nx: number,
  ny: number,
): { vx: number; vy: number } {
  const dot = vx * nx + vy * ny;
  return { vx: vx - 2 * dot * nx, vy: vy - 2 * dot * ny };
}

/** Bewegt sich der Vektor in die Fläche hinein? Nur dann ist ein Kontakt echt. */
export function isApproaching(vx: number, vy: number, nx: number, ny: number): boolean {
  return vx * nx + vy * ny < 0;
}

/** Statischer Überlappungstest zweier Rechtecke. Berühren zählt nicht. */
export function overlaps(a: Aabb, b: Aabb): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}
