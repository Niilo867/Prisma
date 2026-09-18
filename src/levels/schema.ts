import { BRICK } from '../config';
import { brickPosition, createBrick, type Brick } from '../entities/brick';

/**
 * Ein Level ist ein Raster aus HP-Werten. 0 heisst Lücke, 1 bis 3 sind Blöcke mit
 * der jeweiligen Trefferzahl. Jede Reihe hat genau so viele Einträge wie das Raster
 * Spalten hat — eine kürzere Reihe wäre meist ein vergessenes Komma, kein Entwurf.
 */
export interface LevelDefinition {
  readonly name: string;
  readonly rows: readonly (readonly number[])[];
}

export class LevelError extends Error {
  constructor(source: string, detail: string) {
    super(`${source}: ${detail}`);
    this.name = 'LevelError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Prüft eine Leveldatei und gibt sie typisiert zurück. Wirft {@link LevelError} mit
 * Fundstelle, damit ein Tippfehler im JSON nicht erst als leeres Spielfeld auffällt.
 */
export function parseLevel(input: unknown, source: string): LevelDefinition {
  if (!isRecord(input)) throw new LevelError(source, 'Objekt erwartet');

  const { name, rows } = input;
  if (typeof name !== 'string' || name.trim() === '') {
    throw new LevelError(source, 'name fehlt oder ist leer');
  }
  if (!Array.isArray(rows)) throw new LevelError(source, 'rows muss ein Array sein');
  if (rows.length === 0) throw new LevelError(source, 'rows ist leer');
  if (rows.length > BRICK.maxRows) {
    throw new LevelError(
      source,
      `${String(rows.length)} Reihen, erlaubt sind ${String(BRICK.maxRows)}`,
    );
  }

  const parsed: number[][] = [];
  let bricks = 0;

  for (const [index, row] of rows.entries()) {
    if (!Array.isArray(row)) throw new LevelError(source, `Reihe ${String(index)} ist kein Array`);
    if (row.length !== BRICK.cols) {
      throw new LevelError(
        source,
        `Reihe ${String(index)} hat ${String(row.length)} Felder, erwartet ${String(BRICK.cols)}`,
      );
    }

    const cells: number[] = [];
    for (const [column, cell] of row.entries()) {
      if (typeof cell !== 'number' || !Number.isInteger(cell)) {
        throw new LevelError(
          source,
          `Reihe ${String(index)}, Spalte ${String(column)}: ganze Zahl erwartet`,
        );
      }
      if (cell < 0 || cell > BRICK.maxHp) {
        throw new LevelError(
          source,
          `Reihe ${String(index)}, Spalte ${String(column)}: ${String(cell)} liegt nicht zwischen 0 und ${String(BRICK.maxHp)}`,
        );
      }
      if (cell > 0) bricks++;
      cells.push(cell);
    }
    parsed.push(cells);
  }

  if (bricks === 0) throw new LevelError(source, 'kein einziger Block');

  return { name, rows: parsed };
}

/** Baut die Blöcke eines Levels. */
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

/** Summe aller nötigen Treffer, also das Arbeitspensum eines Levels. */
export function countHits(level: LevelDefinition): number {
  return level.rows.reduce((sum, row) => sum + row.reduce((rowSum, hp) => rowSum + hp, 0), 0);
}
