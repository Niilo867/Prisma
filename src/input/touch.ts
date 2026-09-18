import type { InputState } from './input-state';
import type { Surface } from '../render/canvas';

/**
 * Touch: relatives Ziehen. Beim Aufsetzen wird der Versatz zwischen Finger und
 * Paddle festgehalten, das Paddle springt also nicht unter den Finger. Nur der
 * erste Finger steuert, weitere werden ignoriert.
 */
export function attachTouch(
  surface: Surface,
  state: InputState,
  getPaddleX: () => number,
): () => void {
  const canvas = surface.canvas;
  let activeId: number | null = null;

  const findActive = (list: TouchList): Touch | null => {
    for (let i = 0; i < list.length; i++) {
      const touch = list.item(i);
      if (touch?.identifier === activeId) return touch;
    }
    return null;
  };

  const onStart = (event: TouchEvent): void => {
    const touch = event.changedTouches.item(0);
    if (!touch) return;
    if (activeId === null) {
      activeId = touch.identifier;
      state.beginDrag(surface.toLogicalX(touch.clientX), getPaddleX());
      state.trigger('launch');
    }
    // Verhindert Scrollen, Doppeltipp-Zoom und verzögerte Klick-Events.
    event.preventDefault();
  };

  const onMove = (event: TouchEvent): void => {
    const touch = findActive(event.touches);
    if (touch) state.updateDrag(surface.toLogicalX(touch.clientX));
    event.preventDefault();
  };

  const onEnd = (event: TouchEvent): void => {
    if (findActive(event.changedTouches)) activeId = null;
  };

  canvas.addEventListener('touchstart', onStart, { passive: false });
  canvas.addEventListener('touchmove', onMove, { passive: false });
  canvas.addEventListener('touchend', onEnd);
  canvas.addEventListener('touchcancel', onEnd);
  return () => {
    canvas.removeEventListener('touchstart', onStart);
    canvas.removeEventListener('touchmove', onMove);
    canvas.removeEventListener('touchend', onEnd);
    canvas.removeEventListener('touchcancel', onEnd);
  };
}
