import { FIELD } from '../config';

/**
 * Verbindung zwischen logischem Spielfeld (600 × 800) und dem echten Canvas.
 *
 * Die CSS-Grösse wird aus dem verfügbaren Platz berechnet, statt sie CSS zu
 * überlassen: nur so ist das Element garantiert exakt 3:4 und die Umrechnung von
 * Zeigerkoordinaten stimmt auf den Pixel. Eine CSS-`aspect-ratio` kann bei
 * gleichzeitig begrenzter Höhe und Breite eine gestauchte Box liefern, und dann
 * würde `getBoundingClientRect` in die Irre führen.
 */
export interface Surface {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  /** Client-X eines Events in logische Feldkoordinaten. */
  toLogicalX(clientX: number): number;
  toLogicalY(clientY: number): number;
  dispose(): void;
}

export function createSurface(canvas: HTMLCanvasElement, stage: HTMLElement): Surface {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas-2D-Kontext nicht verfügbar');

  let rect = canvas.getBoundingClientRect();

  const fit = (): void => {
    const available = stage.getBoundingClientRect();
    const scale = Math.min(available.width / FIELD.width, available.height / FIELD.height);
    const cssWidth = Math.max(Math.floor(FIELD.width * scale), 1);
    const cssHeight = Math.max(Math.floor(FIELD.height * scale), 1);

    canvas.style.width = `${String(cssWidth)}px`;
    canvas.style.height = `${String(cssHeight)}px`;

    const ratio = Math.min(window.devicePixelRatio, FIELD.maxPixelRatio);
    canvas.width = Math.round(cssWidth * ratio);
    canvas.height = Math.round(cssHeight * ratio);

    // Ab hier zeichnet alles in logischen Pixeln.
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
    rect = canvas.getBoundingClientRect();
  };

  const invalidate = (): void => {
    rect = canvas.getBoundingClientRect();
  };

  fit();

  const observer = new ResizeObserver(fit);
  observer.observe(stage);
  // ResizeObserver feuert nicht, wenn sich nur devicePixelRatio ändert (Zoom,
  // Monitorwechsel) — resize tut es.
  window.addEventListener('resize', fit);
  window.addEventListener('scroll', invalidate, { passive: true });

  return {
    canvas,
    ctx,
    toLogicalX: (clientX) => ((clientX - rect.left) / rect.width) * FIELD.width,
    toLogicalY: (clientY) => ((clientY - rect.top) / rect.height) * FIELD.height,
    dispose: () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
      window.removeEventListener('scroll', invalidate);
    },
  };
}
