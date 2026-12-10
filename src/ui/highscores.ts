import { STORAGE } from '../config';
import type { HighscoreEntry } from '../storage/save';
import { formatScore } from './format';
import type { Strings } from './i18n';
import { pageHeader } from './settings';

/** Die ersten drei Plätze tragen die Akzentfarbe. */
const PODIUM = 3;

/**
 * Highscore-Liste (Design 6.7). Ein gerade eingetragener Platz wird kurz
 * hervorgehoben: Hintergrund --accent-wash, nach 1200 ms Halten in 300 ms weg.
 */
export function createHighscoresView(
  highscores: readonly HighscoreEntry[],
  highlightRank: number | null,
  onBack: () => void,
  strings: Strings,
): { element: HTMLElement; focus: HTMLElement } {
  const s = strings.highscores;
  const element = document.createElement('div');
  element.className = 'page';
  const back = pageHeader(
    element,
    s.title,
    strings.settings.back,
    onBack,
    s.aside(STORAGE.highscoreCount),
  );

  const table = document.createElement('div');
  table.className = 'scores';
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', s.title);

  table.append(
    row([s.rank, s.name, s.level, s.score], 'scores__row scores__row--head', 'columnheader'),
  );

  if (highscores.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'scores__empty';
    empty.textContent = s.empty;
    table.append(empty);
  }

  highscores.forEach((entry, index) => {
    const rank = index + 1;
    const classes = ['scores__row'];
    if (rank <= PODIUM) classes.push('scores__row--podium');
    if (rank === highlightRank) classes.push('scores__row--new');
    table.append(
      row(
        [
          String(rank),
          entry.name,
          String(entry.level).padStart(2, '0'),
          formatScore(entry.score, strings.locale),
        ],
        classes.join(' '),
        'cell',
      ),
    );
  });

  element.append(table);
  return { element, focus: back };
}

function row(cells: readonly string[], className: string, role: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.setAttribute('role', 'row');
  const names = ['rank', 'name', 'level', 'score'];
  cells.forEach((content, index) => {
    const cell = document.createElement('div');
    cell.className = `scores__${names[index] ?? 'cell'}`;
    cell.setAttribute('role', role);
    cell.textContent = content;
    element.append(cell);
  });
  return element;
}
