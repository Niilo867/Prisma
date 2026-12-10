import { LEVELS, STORAGE } from '../config';
import type { Game } from '../core/game';
import type { GameState } from '../core/state-machine';
import type { IconName } from '../render/icons';
import { rankFor, type SaveStore, type Settings } from '../storage/save';
import { formatScore, formatTime } from './format';
import { createHighscoresView } from './highscores';
import type { Strings } from './i18n';
import { createIcon } from './icon';
import { createSettingsView } from './settings';

/**
 * Bildschirme über dem Spielfeld: Startmenü, Pause, Level geschafft, Spielende,
 * Einstellungen und Highscores (Design 6.1 bis 6.7). Reines DOM, damit alles
 * vorlesbar und per Tastatur bedienbar ist.
 *
 * Beim Öffnen bekommt der Hauptbutton den Fokus. Leertaste und Enter lösen dann
 * den Button aus, nicht das Spiel (input/keyboard.ts überlässt sie ihm).
 *
 * Einstellungen und Highscores sind Unterseiten des gerade offenen Bildschirms,
 * keine Spielzustände: die Zustandsmaschine bleibt in `menu`, `paused` oder
 * `gameOver`, und "Zurück" führt dorthin zurück.
 */
export interface Overlays {
  update(game: Game): void;
}

export interface OverlayActions {
  readonly newGame: () => void;
  /** Gespeicherten Durchgang fortsetzen (Menü "Weiter"). */
  readonly continueGame: () => void;
  readonly resume: () => void;
  readonly restartLevel: () => void;
  readonly nextLevel: () => void;
  readonly toMenu: () => void;
}

export interface OverlayContext {
  readonly store: SaveStore;
  /** Wirksamer Reduced-Motion-Zustand für die Anzeige des Schalters. */
  readonly reducedMotion: () => boolean;
  readonly changeSettings: (patch: Partial<Settings>) => void;
  /** Level des fortsetzbaren Durchgangs, oder null, wenn es keinen gibt. */
  readonly continueLevel: () => number | null;
  readonly resetProgress: () => void;
  /** Text in the current language; a change redraws the open screen. */
  readonly strings: () => Strings;
}

type View = 'main' | 'settings' | 'highscores';

interface Button {
  readonly label: string;
  readonly variant: 'primary' | 'secondary' | 'ghost';
  readonly icon?: IconName;
  readonly action: () => void;
}

interface Card {
  readonly element: HTMLElement;
  readonly label: string;
  /** Vollflächiger Bildschirm statt Karte über abgedunkeltem Spielfeld. */
  readonly screen: boolean;
  readonly focus?: HTMLElement;
}

export function createOverlays(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  actions: OverlayActions,
  context: OverlayContext,
): Overlays {
  const root = document.createElement('div');
  root.className = 'overlay';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  stage.append(root);

  let lastKey = '';
  let lastWidth = '';
  let lastHeight = '';
  let lastState: GameState | null = null;
  let view: View = 'main';
  /** Erhöht sich bei jeder Änderung, die ein Neuzeichnen braucht (Ansicht, Eintrag). */
  let revision = 0;
  /** Platz des Eintrags aus diesem Spielende, damit das Formular nur einmal kommt. */
  let savedRank: number | null = null;

  const show = (next: View): void => {
    view = next;
    revision++;
  };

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
      if (state !== lastState) {
        // Jeder neue Spielzustand beginnt auf seiner Hauptseite.
        view = 'main';
        if (state === 'gameOver') savedRank = null;
        lastState = state;
      }

      const s = context.strings();
      const key = `${state}|${String(game.won)}|${String(game.level)}|${view}|${String(revision)}|${s.locale}`;
      if (key === lastKey) return;
      lastKey = key;

      const back = (): void => {
        show('main');
      };
      let card: Card | null;
      if (view === 'settings') {
        const settings = createSettingsView({
          settings: context.store.settings,
          reducedMotion: context.reducedMotion(),
          onChange: context.changeSettings,
          hasProgress: context.continueLevel() !== null,
          onResetProgress: context.resetProgress,
          onBack: back,
          strings: s,
        });
        card = { ...settings, label: s.settings.title, screen: true };
      } else if (view === 'highscores') {
        const list = createHighscoresView(context.store.highscores, savedRank, back, s);
        card = { ...list, label: s.highscores.title, screen: true };
      } else {
        card = mainCard(state, game, actions, {
          strings: s,
          store: context.store,
          continueLevel: context.continueLevel(),
          savedRank,
          open: show,
          save: (name) => {
            savedRank = context.store.addHighscore({
              name,
              score: game.score.score,
              level: game.level,
              date: new Date().toISOString(),
            });
            show('highscores');
          },
        });
      }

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

interface MainContext {
  readonly strings: Strings;
  readonly store: SaveStore;
  readonly continueLevel: number | null;
  readonly savedRank: number | null;
  readonly open: (view: View) => void;
  readonly save: (name: string) => void;
}

function mainCard(
  state: GameState,
  game: Game,
  actions: OverlayActions,
  context: MainContext,
): Card | null {
  switch (state) {
    case 'boot':
    case 'menu':
      return menu(actions, context);
    case 'paused':
      return pause(actions, context);
    case 'levelComplete':
      return levelComplete(game, actions, context.strings);
    case 'gameOver':
      return gameOver(game, actions, context);
    case 'ready':
    case 'playing':
      return null;
  }
}

function menu(actions: OverlayActions, context: MainContext): Card {
  const s = context.strings;
  const element = div('menu');

  const head = div('menu__head');
  const kicker = text('div', 'menu__kicker', s.menu.kicker);
  const title = text('h1', 'menu__title', 'PRISMA');
  const bars = div('menu__bars');
  for (const color of ['red', 'yellow', 'green', 'blue']) {
    bars.append(div(`menu__bar menu__bar--${color}`));
  }
  head.append(kicker, title, bars);

  const items = div('menu__items');
  // Mit offenem Durchgang ist "Weiter" die Hauptaktion, ein neues Spiel die zweite.
  const resume = context.continueLevel;
  const play =
    resume === null
      ? menuButton('menu__play', s.menu.play, s.level(String(LEVELS.first)))
      : menuButton('menu__play', s.menu.continue, s.level(String(resume)));
  play.addEventListener('click', resume === null ? actions.newGame : actions.continueGame);
  items.append(play);

  if (resume !== null) {
    const fresh = menuButton('menu__item', s.menu.newGame, s.level(String(LEVELS.first)));
    fresh.addEventListener('click', actions.newGame);
    items.append(fresh);
  }

  const best = context.store.highscores[0];
  const scores = menuButton(
    'menu__item',
    s.menu.highscores,
    best ? formatScore(best.score, s.locale) : '–',
  );
  scores.addEventListener('click', () => {
    context.open('highscores');
  });

  const settings = menuButton('menu__item', s.menu.settings);
  settings.append(createIcon('chevron-right', 'icon menu__chevron'));
  settings.addEventListener('click', () => {
    context.open('settings');
  });
  items.append(scores, settings);

  const hints = div('menu__hints');
  hints.append(
    text('span', '', resume === null ? s.menu.hintStart : s.menu.hintContinue),
    text('span', '', s.menu.hintKeys),
    text('span', '', s.menu.hintTouch),
  );

  element.append(head, items, hints);
  return { element, label: s.menu.label, screen: true, focus: play };
}

function menuButton(className: string, label: string, meta?: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.append(text('span', '', label));
  if (meta !== undefined) button.append(text('span', 'menu__meta num', meta));
  return button;
}

function pause(actions: OverlayActions, context: MainContext): Card {
  const s = context.strings;
  const { element, buttons } = dialog(
    [text('h2', 'dialog__title', s.pause.title), text('p', 'dialog__hint', s.pause.hint)],
    [
      { label: s.pause.resume, variant: 'primary', icon: 'play', action: actions.resume },
      {
        label: s.pause.restart,
        variant: 'secondary',
        icon: 'restart',
        action: actions.restartLevel,
      },
      {
        label: s.pause.settings,
        variant: 'ghost',
        icon: 'gear',
        action: () => {
          context.open('settings');
        },
      },
      { label: s.pause.mainMenu, variant: 'ghost', icon: 'home', action: actions.toMenu },
    ],
    'dialog--narrow dialog--stack',
  );
  return { element, label: s.pause.label, screen: false, ...first(buttons) };
}

function levelComplete(game: Game, actions: OverlayActions, s: Strings): Card {
  const { stats } = game;
  const level = String(game.level).padStart(2, '0');
  const gained = game.score.score - stats.scoreAtStart;

  const grid = div('stats');
  const entries: [string, string][] = [
    [s.levelComplete.bricks, `${String(stats.bricksDestroyed)} / ${String(stats.bricksTotal)}`],
    [s.levelComplete.time, formatTime(stats.time)],
    [s.levelComplete.multiplier, `×${String(stats.maxCombo)}`],
    [s.levelComplete.powerUps, String(stats.powerUpsCaught)],
  ];
  for (const [key, value] of entries) {
    const cell = div('stats__cell');
    cell.append(text('div', 'stats__key', key), text('div', 'stats__value num', value));
    grid.append(cell);
  }

  const { element, buttons } = dialog(
    [
      text('div', 'dialog__kicker dialog__kicker--success', s.levelComplete.title(level)),
      text('h2', 'dialog__title num', `+ ${formatScore(gained, s.locale)}`),
      grid,
    ],
    [
      {
        label: s.levelComplete.next,
        variant: 'primary',
        icon: 'chevron-right',
        action: actions.nextLevel,
      },
      { label: s.levelComplete.mainMenu, variant: 'ghost', icon: 'home', action: actions.toMenu },
    ],
    'dialog--wide',
  );
  return { element, label: s.levelComplete.title(level), screen: false, ...first(buttons) };
}

/**
 * Spielende (6.5). Reicht der Score für die Liste und ist er noch nicht
 * eingetragen, gibt es das Namensfeld und "Speichern" als Hauptaktion.
 */
function gameOver(game: Game, actions: OverlayActions, context: MainContext): Card {
  const s = context.strings;
  const level = String(game.level).padStart(2, '0');
  const score = game.score.score;
  const kicker = game.won
    ? text('div', 'dialog__kicker dialog__kicker--success', s.gameOver.won)
    : text('div', 'dialog__kicker dialog__kicker--danger', s.gameOver.kicker(level));

  const rank = context.savedRank === null ? rankFor(context.store.highscores, score) : null;
  const total = STORAGE.highscoreCount;
  let hint = s.gameOver.points;
  if (context.savedRank !== null) hint = s.gameOver.rank(context.savedRank, total);
  else if (rank !== null) hint = s.gameOver.rankEnter(rank, total);

  const content: HTMLElement[] = [
    kicker,
    text('h2', 'dialog__title num', formatScore(score, s.locale)),
    text('p', 'dialog__hint', hint),
  ];

  const again: Button = {
    label: s.gameOver.again,
    variant: rank === null ? 'primary' : 'secondary',
    icon: 'restart',
    action: actions.newGame,
  };
  const menuButtonSpec: Button = {
    label: s.gameOver.menu,
    variant: 'ghost',
    icon: 'home',
    action: actions.toMenu,
  };

  if (rank === null) {
    const { element, buttons } = dialog(content, [again, menuButtonSpec], 'dialog--wide');
    return { element, label: gameOverLabel(game, s), screen: false, ...first(buttons) };
  }

  const form = document.createElement('form');
  form.className = 'entry';
  const id = 'entry-name';
  const caption = text('label', 'entry__label', s.gameOver.nameLabel(STORAGE.nameMaxLength));
  caption.htmlFor = id;
  const field = div('entry__field');
  const input = document.createElement('input');
  input.id = id;
  input.className = 'entry__input';
  input.maxLength = STORAGE.nameMaxLength;
  input.setAttribute('autocomplete', 'nickname');
  input.spellcheck = false;
  input.enterKeyHint = 'done';
  const count = text('span', 'entry__count num', `0/${String(STORAGE.nameMaxLength)}`);
  input.addEventListener('input', () => {
    count.textContent = `${String(Array.from(input.value).length)}/${String(STORAGE.nameMaxLength)}`;
  });
  field.append(input, count);
  form.append(caption, field);
  content.push(form);

  const submit = (): void => {
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    context.save(name);
  };
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit();
  });

  const { element } = dialog(
    content,
    [
      { label: s.gameOver.save, variant: 'primary', icon: 'trophy', action: submit },
      again,
      menuButtonSpec,
    ],
    'dialog--wide',
  );
  return { element, label: gameOverLabel(game, s), screen: false, focus: input };
}

function gameOverLabel(game: Game, s: Strings): string {
  return game.won ? s.gameOver.won : s.gameOver.label;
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
