import { LEVELS } from '../config';
import type { Game } from '../core/game';
import type { GameState } from '../core/state-machine';
import type { IconName } from '../render/icons';
import { formatScore, formatTime } from './format';
import { createIcon } from './icon';

/**
 * Bildschirme über dem Spielfeld: Startmenü, Pause, Level geschafft, Spielende
 * (Design 6.1 bis 6.5). Reines DOM, damit alles vorlesbar und per Tastatur
 * bedienbar ist.
 *
 * Beim Öffnen bekommt der Hauptbutton den Fokus. Leertaste und Enter lösen dann
 * den Button aus, nicht das Spiel (input/keyboard.ts überlässt sie ihm). Einstellungen,
 * Highscores und die Namenseingabe kommen mit dem Speicher in M7.
 */
export interface Overlays {
  update(game: Game): void;
}

export interface OverlayActions {
  readonly newGame: () => void;
  readonly resume: () => void;
  readonly restartLevel: () => void;
  readonly nextLevel: () => void;
  readonly toMenu: () => void;
}

interface Button {
  readonly label: string;
  readonly variant: 'primary' | 'secondary' | 'ghost';
  readonly icon?: IconName;
  readonly action: () => void;
}

export function createOverlays(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  actions: OverlayActions,
): Overlays {
  const root = document.createElement('div');
  root.className = 'overlay';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  stage.append(root);

  let lastKey = '';
  let lastWidth = '';
  let lastHeight = '';

  return {
    update(game) {
      // Das Overlay deckt genau das Spielfeld ab, nicht den ganzen freien Platz.
      const { width, height } = canvas.style;
      if (width !== lastWidth || height !== lastHeight) {
        root.style.width = width;
        root.style.height = height;
        lastWidth = width;
        lastHeight = height;
      }

      const state = game.machine.state;
      const key = `${state}|${String(game.won)}|${String(game.level)}`;
      if (key === lastKey) return;
      lastKey = key;

      const card = contentFor(state, game, actions);
      if (!card) {
        close(root);
        return;
      }
      root.replaceChildren(card.element);
      root.classList.toggle('overlay--screen', card.screen);
      root.setAttribute('aria-label', card.label);
      open(root);
      card.focus?.focus({ preventScroll: true });
    },
  };
}

function open(root: HTMLElement): void {
  root.classList.add('is-open');
  root.inert = false;
}

function close(root: HTMLElement): void {
  if (root.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  root.classList.remove('is-open');
  // Geschlossene Overlays sind weder fokussier- noch vorlesbar.
  root.inert = true;
}

interface Card {
  readonly element: HTMLElement;
  readonly label: string;
  /** Vollflächiger Bildschirm statt Karte über abgedunkeltem Spielfeld. */
  readonly screen: boolean;
  readonly focus?: HTMLButtonElement;
}

function contentFor(state: GameState, game: Game, actions: OverlayActions): Card | null {
  switch (state) {
    case 'boot':
    case 'menu':
      return menu(actions);
    case 'paused':
      return pause(actions);
    case 'levelComplete':
      return levelComplete(game, actions);
    case 'gameOver':
      return gameOver(game, actions);
    case 'ready':
    case 'playing':
      return null;
  }
}

function menu(actions: OverlayActions): Card {
  const element = div('menu');

  const head = div('menu__head');
  const kicker = text('div', 'menu__kicker', 'Breakout');
  const title = text('h1', 'menu__title', 'PRISMA');
  const bars = div('menu__bars');
  for (const color of ['red', 'yellow', 'green', 'blue']) {
    bars.append(div(`menu__bar menu__bar--${color}`));
  }
  head.append(kicker, title, bars);

  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'menu__play';
  play.append(
    text('span', '', 'Spielen'),
    text('span', 'menu__meta num', `Level ${String(LEVELS.first)}`),
  );
  play.addEventListener('click', actions.newGame);

  const hints = div('menu__hints');
  hints.append(
    text('span', '', 'Leertaste startet'),
    text('span', '', '← → oder A/D steuert'),
    text('span', '', 'Auf dem Handy: ziehen'),
  );

  element.append(head, play, hints);
  return { element, label: 'Startmenü', screen: true, focus: play };
}

function pause(actions: OverlayActions): Card {
  const { element, buttons } = dialog(
    [text('h2', 'dialog__title', 'Pausiert'), text('p', 'dialog__hint', 'Esc setzt fort.')],
    [
      { label: 'Weiter', variant: 'primary', icon: 'play', action: actions.resume },
      {
        label: 'Level neu starten',
        variant: 'secondary',
        icon: 'restart',
        action: actions.restartLevel,
      },
      { label: 'Hauptmenü', variant: 'ghost', icon: 'home', action: actions.toMenu },
    ],
    'dialog--narrow dialog--stack',
  );
  return { element, label: 'Pause', screen: false, ...first(buttons) };
}

function levelComplete(game: Game, actions: OverlayActions): Card {
  const { stats } = game;
  const level = String(game.level).padStart(2, '0');
  const gained = game.score.score - stats.scoreAtStart;

  const grid = div('stats');
  const entries: [string, string][] = [
    ['Blöcke', `${String(stats.bricksDestroyed)} / ${String(stats.bricksTotal)}`],
    ['Zeit', formatTime(stats.time)],
    ['Multiplikator', `×${String(stats.maxCombo)}`],
    ['Power-ups', String(stats.powerUpsCaught)],
  ];
  for (const [key, value] of entries) {
    const cell = div('stats__cell');
    cell.append(text('div', 'stats__key', key), text('div', 'stats__value num', value));
    grid.append(cell);
  }

  const { element, buttons } = dialog(
    [
      text('div', 'dialog__kicker dialog__kicker--success', `Level ${level} geschafft`),
      text('h2', 'dialog__title num', `+ ${formatScore(gained)}`),
      grid,
    ],
    [
      {
        label: 'Nächstes Level',
        variant: 'primary',
        icon: 'chevron-right',
        action: actions.nextLevel,
      },
      { label: 'Hauptmenü', variant: 'ghost', icon: 'home', action: actions.toMenu },
    ],
    'dialog--wide',
  );
  return { element, label: `Level ${level} geschafft`, screen: false, ...first(buttons) };
}

function gameOver(game: Game, actions: OverlayActions): Card {
  const level = String(game.level).padStart(2, '0');
  const kicker = game.won
    ? text('div', 'dialog__kicker dialog__kicker--success', 'Alle Level geschafft')
    : text('div', 'dialog__kicker dialog__kicker--danger', `Game Over · Level ${level}`);

  const { element, buttons } = dialog(
    [
      kicker,
      text('h2', 'dialog__title num', formatScore(game.score.score)),
      text('p', 'dialog__hint', 'Punkte'),
    ],
    [
      { label: 'Nochmal', variant: 'primary', icon: 'restart', action: actions.newGame },
      { label: 'Menü', variant: 'ghost', icon: 'home', action: actions.toMenu },
    ],
    'dialog--wide',
  );
  return {
    element,
    label: game.won ? 'Alle Level geschafft' : 'Game Over',
    screen: false,
    ...first(buttons),
  };
}

function dialog(
  content: HTMLElement[],
  buttons: readonly Button[],
  modifier: string,
): { element: HTMLElement; buttons: HTMLButtonElement[] } {
  const element = div(`dialog ${modifier}`);
  const row = div('dialog__actions');
  const created = buttons.map((spec) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `btn btn--${spec.variant}`;
    if (spec.icon) button.append(createIcon(spec.icon));
    button.append(text('span', '', spec.label));
    button.addEventListener('click', spec.action);
    row.append(button);
    return button;
  });
  element.append(...content, row);
  return { element, buttons: created };
}

function first(buttons: HTMLButtonElement[]): { focus?: HTMLButtonElement } {
  const button = buttons[0];
  return button ? { focus: button } : {};
}

function div(className: string): HTMLDivElement {
  const element = document.createElement('div');
  element.className = className;
  return element;
}

function text<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  content: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = content;
  return element;
}
