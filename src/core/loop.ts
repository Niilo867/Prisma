import { LOOP } from '../config';

/** Ergebnis eines Frames: wie viele Physikschritte fällig sind und wo dazwischen wir stehen. */
export interface FrameTiming {
  /** Anzahl fälliger Schritte à {@link FixedTimestepClock.stepSeconds}. */
  readonly steps: number;
  /** Rest im Akkumulator, 0 bis < 1. Für die Interpolation beim Zeichnen. */
  readonly alpha: number;
}

/**
 * Fester Zeitschritt mit Akkumulator. Kennt keine Browser-API: die Uhrzeit kommt
 * von aussen herein, damit sich das Verhalten ohne DOM testen lässt.
 */
export class FixedTimestepClock {
  readonly stepSeconds = 1 / LOOP.physicsHz;

  private accumulator = 0;
  private lastTime: number | null = null;

  /**
   * Meldet einen neuen Frame an. Beim ersten Aufruf und nach {@link reset} fallen
   * keine Schritte an, sonst holte das Spiel nach einer Pause die ganze Standzeit auf.
   */
  frame(nowSeconds: number): FrameTiming {
    const previous = this.lastTime;
    this.lastTime = nowSeconds;
    if (previous === null) return { steps: 0, alpha: 0 };

    // Negative Sprünge (Uhr zurückgestellt) und lange Frames werden gekappt,
    // statt einen Berg von Schritten aufzutürmen.
    const elapsed = Math.min(Math.max(nowSeconds - previous, 0), LOOP.maxFrameTime);
    this.accumulator += elapsed;

    const steps = Math.floor(this.accumulator / this.stepSeconds);
    this.accumulator -= steps * this.stepSeconds;
    return { steps, alpha: this.accumulator / this.stepSeconds };
  }

  /** Nach Pause oder Tabwechsel aufrufen, damit die Standzeit nicht aufgeholt wird. */
  reset(): void {
    this.accumulator = 0;
    this.lastTime = null;
  }
}
