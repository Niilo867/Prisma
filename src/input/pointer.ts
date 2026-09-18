import type { InputState } from './input-state';
import type { Surface } from '../render/canvas';

/**
 * Maus und Stift: absolute Steuerung, die Paddle-Mitte folgt dem Cursor.
 * Touch läuft über {@link attachTouch}, weil es relativ gezogen wird.
 */
export function attachPointer(surface: Surface, state: InputState): () => void {
  const canvas = surface.canvas;

  const onMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    state.setPointerX(surface.toLogicalX(event.clientX));
  };

  const onDown = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    state.setPointerX(surface.toLogicalX(event.clientX));
    state.trigger('launch');
    event.preventDefault();
  };

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  return () => {
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
  };
}
