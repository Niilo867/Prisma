import type { InputState } from './input-state';

/** Tasten laut Spezifikation 1.6. */
const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const ACTION_KEYS = new Set(['Space', 'Enter']);

/**
 * Minimale Anforderung an das Ziel: window erfüllt sie, ein EventTarget im Test
 * ebenfalls — so ist die Tastenbelegung ohne Browser prüfbar.
 */
/**
 * Leertaste und Enter auf einem Button gehören dem Button: der Browser löst dort
 * selbst einen Klick aus. Würde das Spiel sie zusätzlich als Start werten, liefe
 * jede Aktion doppelt.
 */
function isInteractive(target: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  return target.closest('button, input, select, textarea, a[href]') !== null;
}

/**
 * Eingabefelder und Schieberegler bekommen alle Tasten: im Namensfeld ist "A" ein
 * Buchstabe und kein Paddle-Befehl, am Lautstärkeregler gehören die Pfeiltasten
 * dem Regler.
 */
function isEditable(target: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  return target.closest('input, select, textarea, [contenteditable="true"]') !== null;
}

export type KeyboardTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/** Verdrahtet die Tastatur mit dem Eingabezustand. Gibt die Abmeldefunktion zurück. */
export function attachKeyboard(target: KeyboardTarget, state: InputState): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || isEditable(event.target)) return;
    if (LEFT_KEYS.has(event.code)) state.setDirection('left', true);
    else if (RIGHT_KEYS.has(event.code)) state.setDirection('right', true);
    else if (ACTION_KEYS.has(event.code)) {
      if (isInteractive(event.target)) return;
      state.trigger('launch');
      state.trigger('fire');
    } else if (PAUSE_KEYS.has(event.code)) state.trigger('pause');
    else return;

    // Leertaste scrollt sonst die Seite, Pfeiltasten verschieben den Fokus.
    event.preventDefault();
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    if (LEFT_KEYS.has(event.code)) state.setDirection('left', false);
    else if (RIGHT_KEYS.has(event.code)) state.setDirection('right', false);
  };

  const keyDownListener = onKeyDown as EventListener;
  const keyUpListener = onKeyUp as EventListener;
  target.addEventListener('keydown', keyDownListener);
  target.addEventListener('keyup', keyUpListener);
  return () => {
    target.removeEventListener('keydown', keyDownListener);
    target.removeEventListener('keyup', keyUpListener);
  };
}
