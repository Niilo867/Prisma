/**
 * Gemeinsamer Eingabezustand für Maus, Tastatur und Touch. Die Spiellogik liest
 * ausschliesslich {@link InputSnapshot} und weiss nicht, welches Gerät dahinter steckt.
 */

export type Axis = -1 | 0 | 1;

/** Einmal-Aktionen. Sie gelten für genau einen Frame. */
export type InputAction = 'launch' | 'fire' | 'pause';

export interface InputSnapshot {
  /** Tastatur-Richtung. */
  readonly axis: Axis;
  /** Ziel-X der Paddle-Mitte in logischen Pixeln, oder null wenn die Tastatur führt. */
  readonly pointerX: number | null;
  /** Ball starten (Zustand Ready) oder Laser auslösen. */
  readonly launch: boolean;
  readonly fire: boolean;
  readonly pause: boolean;
}

export class InputState {
  private left = false;
  private right = false;
  private pointerX: number | null = null;
  /** X-Versatz zwischen Finger und Paddle-Mitte beim Beginn einer Touch-Geste. */
  private dragOffset = 0;
  private pending = new Set<InputAction>();

  setDirection(direction: 'left' | 'right', pressed: boolean): void {
    if (direction === 'left') this.left = pressed;
    else this.right = pressed;
    // Die Tastatur übernimmt die Führung, sobald eine Richtungstaste gedrückt wird.
    if (pressed) this.pointerX = null;
  }

  /** Absolute Zeigersteuerung (Maus, Stift): die Paddle-Mitte folgt dem Cursor. */
  setPointerX(x: number | null): void {
    this.pointerX = x;
    if (x !== null) {
      this.left = false;
      this.right = false;
    }
  }

  /**
   * Beginn einer Touch-Geste: relativ statt absolut. Das Paddle springt nicht unter
   * den Finger, sondern behält den Versatz — so kann der Finger neben dem Paddle
   * liegen und verdeckt es nicht.
   */
  beginDrag(touchX: number, paddleX: number): void {
    this.dragOffset = paddleX - touchX;
    this.setPointerX(paddleX);
  }

  updateDrag(touchX: number): void {
    this.setPointerX(touchX + this.dragOffset);
  }

  trigger(action: InputAction): void {
    this.pending.add(action);
  }

  snapshot(): InputSnapshot {
    let axis: Axis = 0;
    if (this.left && !this.right) axis = -1;
    else if (this.right && !this.left) axis = 1;

    return {
      axis,
      pointerX: this.pointerX,
      launch: this.pending.has('launch'),
      fire: this.pending.has('fire'),
      pause: this.pending.has('pause'),
    };
  }

  /** Am Ende jedes Frames aufrufen: Einmal-Aktionen verfallen. */
  endFrame(): void {
    this.pending.clear();
  }

  /** Nach Fokusverlust: gedrückte Tasten würden sonst hängen bleiben. */
  releaseAll(): void {
    this.left = false;
    this.right = false;
    this.pending.clear();
  }
}
