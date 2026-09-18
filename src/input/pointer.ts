import type { InputState } from './input-state';
import type { Surface } from '../render/canvas';

/**
 * Maus und Stift lösen nur Aktionen aus — Ballstart und Laser. Gesteuert wird das
 * Paddle per Tastatur oder Touch, nicht per Cursor (siehe DECISIONS.md).
 * Touch läuft über {@link attachTouch}, weil es das Paddle relativ zieht.
 */
export function attachPointer(surface: Surface, state: InputState): () => void {
  const canvas = surface.canvas;

  const onDown = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    state.trigger('launch');
    state.trigger('fire');
    event.preventDefault();
  };

  canvas.addEventListener('pointerdown', onDown);
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
  };
}
