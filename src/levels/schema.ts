import { BRICK } from '../config';
import { createBrick, brickPosition, type Brick } from '../entities/brick';

/**
 * Ein Level ist ein Raster aus HP-Werten. 0 heisst Lücke, 1 bis 3 sind Blöcke mit
 * der jeweiligen Trefferzahl. Die Schema-Validierung folgt in M4 mit den restlichen
 * neun Leveln.
 */
export interface LevelDefinition {
  readonly name: string;
  readonly rows: readonly (readonly number[])[];
}

/** Baut die Blöcke eines Levels. Werte ausserhalb 1..3 werden übersprungen. */
export function bricksFromLevel(level: LevelDefinition): Brick[] {
  const bricks: Brick[] = [];

  for (let row = 0; row < level.rows.length && row < BRICK.maxRows; row++) {
    const cells = level.rows[row];
    if (!cells) continue;

    for (let col = 0; col < cells.length && col < BRICK.cols; col++) {
      const hp = cells[col] ?? 0;
      if (hp < BRICK.minHp || hp > BRICK.maxHp) continue;
      const { x, y } = brickPosition(col, row);
      bricks.push(createBrick(x, y, hp));
    }
  }

  return bricks;
}

/** Wie viele Blöcke das Level enthält — für Fortschritt und Tests. */
export function countBricks(level: LevelDefinition): number {
  return bricksFromLevel(level).length;
}
