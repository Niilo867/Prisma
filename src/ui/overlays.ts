import type { Game } from '../core/game';
import type { GameState } from '../core/state-machine';

/**
 * Overlays für Menü, Pause, Levelabschluss und Spielende. Reines DOM, damit die
 * Texte vorlesbar und per Tastatur erreichbar sind. Die Gestaltung nach Design
 * (Scrim, Karte, Buttons) folgt in M6; hier steht nur, was der Zustand sagt.
 */
export interface Overlays {
  update(game: Game): void;
}

interface Content {
  readonly title: string;
  readonly hint: string;
}

export function createOverlays(stage: HTMLElement): Overlays {
  const root = document.createElement('div');
  root.className = 'overlay';
  root.hidden = true;

  const card = document.createElement('div');
  card.className = 'overlay__card';

  const title = document.createElement('h2');
  const hint = document.createElement('p');
  card.append(title, hint);
  root.append(card);
  stage.append(root);

  let lastState: GameState | null = null;
  let lastTitle = '';

  return {
    update(game) {
      const content = contentFor(game);
      if (game.machine.state === lastState && content?.title === lastTitle) return;
      lastState = game.machine.state;
      lastTitle = content?.title ?? '';

      root.hidden = content === null;
      if (!content) return;
      title.textContent = content.title;
      hint.textContent = content.hint;
    },
  };
}

function contentFor(game: Game): Content | null {
  switch (game.machine.state) {
    case 'boot':
    case 'menu':
      return { title: 'PRISMA', hint: 'Leertaste oder Tippen startet' };
    case 'paused':
      return { title: 'Pause', hint: 'P oder Esc setzt fort' };
    case 'levelComplete':
      return {
        title: `Level ${String(game.level)} geschafft`,
        hint: 'Leertaste oder Tippen für das nächste Level',
      };
    case 'gameOver':
      return game.won
        ? { title: 'Alle Level geschafft', hint: `${String(game.score.score)} Punkte` }
        : { title: 'Game Over', hint: `${String(game.score.score)} Punkte` };
    case 'ready':
    case 'playing':
      return null;
  }
}
