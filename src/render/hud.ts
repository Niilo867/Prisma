import { LIVES } from '../config';
import type { Game } from '../core/game';

/**
 * HUD als DOM über dem Canvas, nicht im Canvas (siehe DECISIONS.md). Damit ist es
 * für Screenreader lesbar und skaliert mit der Textgrösse des Systems.
 * Die gestalterische Ausarbeitung samt Power-up-Ringen folgt in M6.
 */
export interface Hud {
  update(game: Game): void;
}

export function createHud(container: HTMLElement): Hud {
  container.classList.add('hud');
  container.replaceChildren();

  const level = item(container, 'Level');
  const score = item(container, 'Punkte');
  const lives = item(container, 'Leben');

  let lastSignature = '';

  return {
    update(game) {
      const combo = game.score.combo > 1 ? ` ×${String(game.score.combo)}` : '';
      const signature = [game.level, game.score.score, game.score.lives, combo].join('|');
      // Das HUD hängt an aria-live: nur schreiben, wenn sich etwas geändert hat,
      // sonst plappert der Screenreader jeden Frame.
      if (signature === lastSignature) return;
      lastSignature = signature;

      level.textContent = String(game.level);
      score.textContent = `${String(game.score.score)}${combo}`;
      lives.textContent = '♥'.repeat(game.score.lives).padEnd(LIVES.start, '·');
    },
  };
}

function item(container: HTMLElement, label: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'hud__item';

  const caption = document.createElement('span');
  caption.className = 'hud__label';
  caption.textContent = label;

  const value = document.createElement('span');
  value.className = 'hud__value num';

  wrapper.append(caption, value);
  container.append(wrapper);
  return value;
}
