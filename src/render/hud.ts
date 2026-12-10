import { HUD, LIVES } from '../config';
import type { Game } from '../core/game';
import { TIMED_POWERUPS, type TimedPowerUp } from '../entities/powerup';
import { formatScore } from '../ui/format';
import type { Strings } from '../ui/i18n';
import { createIcon } from '../ui/icon';
import { ease } from './easing';
import type { IconName } from './icons';

/**
 * HUD als DOM über dem Canvas, nicht im Canvas (siehe DECISIONS.md): Score, Leben,
 * Level, Countdown-Ringe der aktiven Power-ups und ein Pause-Button.
 *
 * Vorgelesen wird nur eine eigene, unsichtbare Statuszeile, und nur bei Level- oder
 * Lebenswechsel. Score und Ringe ändern sich jeden Frame und würden den
 * Screenreader zuschütten.
 */
export interface Hud {
  update(game: Game, dt: number, reducedMotion: boolean): void;
  /** Relabels everything for another language; numbers follow on the next update. */
  setStrings(strings: Strings): void;
}

export interface HudOptions {
  readonly onPause: () => void;
  readonly strings: Strings;
}

const RINGS: Readonly<Record<TimedPowerUp, { icon: IconName; color: string }>> = {
  wide: { icon: 'powerup-wide', color: 'var(--color-blue-500)' },
  laser: { icon: 'powerup-laser', color: 'var(--color-red-500)' },
  slow: { icon: 'powerup-slow', color: 'var(--color-green-500)' },
};

export function createHud(container: HTMLElement, options: HudOptions): Hud {
  container.classList.add('hud');
  container.removeAttribute('aria-live');
  container.replaceChildren();

  let strings = options.strings;

  const score = group(container, 'hud__group--score');
  const scoreValue = value(score, 'hud__score num');
  const comboValue = value(score, 'hud__combo num');

  const livesGroup = group(container, 'hud__group--lives');
  const lifeRow = document.createElement('div');
  lifeRow.className = 'hud__lives';
  livesGroup.append(lifeRow);

  const levelGroup = group(container, 'hud__group--level');
  const levelValue = value(levelGroup, 'hud__level num');

  const tools = document.createElement('div');
  tools.className = 'hud__tools';
  container.append(tools);

  const rings = new Map<TimedPowerUp, HTMLElement>();
  for (const kind of TIMED_POWERUPS) {
    const look = RINGS[kind];
    const ring = document.createElement('div');
    ring.className = 'ring';
    ring.hidden = true;
    ring.setAttribute('role', 'img');
    ring.style.setProperty('--ring-color', look.color);
    ring.append(createIcon(look.icon, 'ring__icon'));
    tools.append(ring);
    rings.set(kind, ring);
  }

  const pause = document.createElement('button');
  pause.type = 'button';
  pause.className = 'btn btn--icon hud__pause';
  pause.append(createIcon('pause'));
  pause.addEventListener('click', () => {
    options.onPause();
    pause.blur();
  });
  tools.append(pause);

  const status = document.createElement('p');
  status.className = 'visually-hidden';
  status.setAttribute('aria-live', 'polite');
  container.append(status);

  /** Gezeigter Score läuft dem echten hinterher. */
  let shownScore = 0;
  let countFrom = 0;
  let countTarget = 0;
  let countAge: number = HUD.scoreCountDuration;
  let lastScoreText = '';
  let lastCombo = -1;
  let lastLives = -1;
  let lastLevel = -1;
  /** Gesamtdauer je Ring: wächst bei Verlängerung, damit der Ring nicht überläuft. */
  const totals: Record<TimedPowerUp, number> = { wide: 0, laser: 0, slow: 0 };

  /** Static labels: captions, ring names, pause button. */
  const applyStrings = (): void => {
    const hud = strings.hud;
    setCaption(score, hud.score);
    setCaption(livesGroup, hud.lives);
    setCaption(levelGroup, hud.level);
    for (const [kind, ring] of rings) ring.setAttribute('aria-label', hud[kind]);
    pause.setAttribute('aria-label', hud.pause);
  };
  applyStrings();

  return {
    setStrings(next) {
      if (next === strings) return;
      strings = next;
      applyStrings();
      // Numbers and the lives label are rewritten on the next update.
      lastScoreText = '';
      lastLives = -1;
      lastLevel = -1;
    },

    update(game, dt, reducedMotion) {
      // Score: in 300 ms mit --ease zum Ziel, bei Reduced Motion sofort.
      const target = game.score.score;
      if (target !== countTarget) {
        countFrom = target < countTarget ? target : shownScore;
        countTarget = target;
        countAge = 0;
      }
      countAge += dt;
      const progress = reducedMotion ? 1 : Math.min(countAge / HUD.scoreCountDuration, 1);
      shownScore = countFrom + (countTarget - countFrom) * ease(progress);
      const scoreText = formatScore(shownScore, strings.locale);
      if (scoreText !== lastScoreText) {
        scoreValue.textContent = scoreText;
        lastScoreText = scoreText;
      }

      const combo = game.score.combo;
      if (combo !== lastCombo) {
        comboValue.textContent = combo > 1 ? `×${String(combo)}` : '';
        lastCombo = combo;
      }

      const lives = game.score.lives;
      const level = game.level;
      if (lives !== lastLives) {
        renderLives(lifeRow, lives, lastLives, reducedMotion, strings);
      }
      if (level !== lastLevel) levelValue.textContent = String(level).padStart(2, '0');
      if (lives !== lastLives || level !== lastLevel) {
        status.textContent = strings.hud.status(level, lives);
        lastLives = lives;
        lastLevel = level;
      }

      for (const kind of TIMED_POWERUPS) {
        const ring = rings.get(kind);
        if (!ring) continue;
        const remaining = game.powerUps.timers[kind];
        if (remaining <= 0) {
          totals[kind] = 0;
          ring.hidden = true;
          continue;
        }
        if (remaining > totals[kind]) totals[kind] = remaining;
        ring.hidden = false;
        // Reduced Motion: der Ring springt in ganzen Sekunden statt zu fliessen.
        const shown = reducedMotion ? Math.ceil(remaining) : remaining;
        const fraction = Math.min(shown / totals[kind], 1);
        ring.style.setProperty('--progress', fraction.toFixed(4));
        ring.classList.toggle('ring--warn', remaining < HUD.ringWarnUnder);
      }

      const state = game.machine.state;
      pause.hidden = state !== 'playing' && state !== 'ready';
      // Das Startmenü ist ein eigener Bildschirm, ohne Spielstand darüber.
      container.classList.toggle('hud--idle', state === 'menu' || state === 'boot');
    },
  };
}

/**
 * Leben als Punkte: mindestens LIVES.start Plätze, leere als Mulde. Ein gerade
 * verlorenes Leben spielt seine Animation (1 → 1,3 → 0), dann wird es zur Mulde.
 */
function renderLives(
  row: HTMLElement,
  lives: number,
  before: number,
  reducedMotion: boolean,
  strings: Strings,
): void {
  const slots = Math.min(Math.max(LIVES.start, lives), LIVES.max);
  row.replaceChildren();
  for (let i = 0; i < slots; i++) {
    const dot = document.createElement('span');
    dot.className = 'hud__life';
    if (i < lives) dot.classList.add('hud__life--full');
    else if (!reducedMotion && before > lives && i < before) {
      dot.classList.add('hud__life--losing');
      dot.addEventListener('animationend', () => {
        dot.classList.remove('hud__life--losing');
      });
    }
    row.append(dot);
  }
  row.setAttribute('aria-label', strings.hud.livesLabel(lives));
}

function group(container: HTMLElement, modifier: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = `hud__group ${modifier}`;
  const caption = document.createElement('span');
  caption.className = 'hud__label';
  wrapper.append(caption);
  container.append(wrapper);
  return wrapper;
}

function setCaption(group: HTMLElement, label: string): void {
  const caption = group.querySelector('.hud__label');
  if (caption) caption.textContent = label;
}

function value(parent: HTMLElement, className: string): HTMLElement {
  const element = document.createElement('span');
  element.className = className;
  parent.append(element);
  return element;
}
