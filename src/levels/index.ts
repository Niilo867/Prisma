import { LEVELS } from '../config';
import level01 from './level-01.json';
import level02 from './level-02.json';
import level03 from './level-03.json';
import level04 from './level-04.json';
import level05 from './level-05.json';
import level06 from './level-06.json';
import level07 from './level-07.json';
import level08 from './level-08.json';
import level09 from './level-09.json';
import level10 from './level-10.json';
import { parseLevel, type LevelDefinition } from './schema';

/**
 * Die zehn Level in Spielreihenfolge. Die Dateien werden beim Build eingebunden und
 * hier einmal geprüft: ein Tippfehler im JSON fällt damit beim Start auf, nicht als
 * leeres Spielfeld mitten im Spiel.
 */
const SOURCES: readonly unknown[] = [
  level01,
  level02,
  level03,
  level04,
  level05,
  level06,
  level07,
  level08,
  level09,
  level10,
];

export const ALL_LEVELS: readonly LevelDefinition[] = SOURCES.map((source, index) =>
  parseLevel(source, `level-${String(index + 1).padStart(2, '0')}.json`),
);

if (ALL_LEVELS.length !== LEVELS.count) {
  throw new Error(`${String(ALL_LEVELS.length)} Level geladen, erwartet ${String(LEVELS.count)}`);
}
