/**
 * Zustandsmaschine des Spiels.
 *
 * Boot → Menu → Ready → Playing ⇄ Paused → LevelComplete → Ready … → GameOver → Menu
 *
 * Die Maschine kennt nur Zustände und erlaubte Übergänge. Sie hält keine Spieldaten
 * und keine Zeit; wer was bei einem Übergang tut, entscheidet core/game.ts.
 */

export type GameState =
  'boot' | 'menu' | 'ready' | 'playing' | 'paused' | 'levelComplete' | 'gameOver';

export type GameEvent =
  | 'booted'
  | 'startGame'
  | 'launch'
  | 'pause'
  | 'resume'
  | 'levelCleared'
  | 'nextLevel'
  | 'ballLost'
  | 'outOfLives'
  | 'restartLevel'
  | 'toMenu';

const TRANSITIONS: Readonly<Record<GameState, Partial<Record<GameEvent, GameState>>>> = {
  boot: { booted: 'menu' },
  menu: { startGame: 'ready' },
  ready: { launch: 'playing', pause: 'paused', toMenu: 'menu' },
  playing: {
    pause: 'paused',
    ballLost: 'ready',
    outOfLives: 'gameOver',
    levelCleared: 'levelComplete',
  },
  paused: { resume: 'playing', restartLevel: 'ready', toMenu: 'menu' },
  levelComplete: { nextLevel: 'ready', toMenu: 'menu' },
  gameOver: { toMenu: 'menu', startGame: 'ready' },
};

/**
 * Aus welchem Zustand die Pause kam. `paused → resume` führt sonst immer nach
 * `playing`, auch wenn im Zustand `ready` pausiert wurde.
 */
const RESUMABLE: readonly GameState[] = ['ready', 'playing'];

export class StateMachine {
  private current: GameState = 'boot';
  private resumeTo: GameState = 'ready';

  get state(): GameState {
    return this.current;
  }

  /** Zustand, in den ein `resume` zurückführt. */
  get pausedFrom(): GameState {
    return this.resumeTo;
  }

  can(event: GameEvent): boolean {
    return TRANSITIONS[this.current][event] !== undefined;
  }

  /** Führt den Übergang aus und meldet, ob er erlaubt war. */
  send(event: GameEvent): boolean {
    const next = TRANSITIONS[this.current][event];
    if (next === undefined) return false;

    if (event === 'pause' && RESUMABLE.includes(this.current)) {
      this.resumeTo = this.current;
    }
    this.current = event === 'resume' ? this.resumeTo : next;
    return true;
  }

  /** Läuft die Simulation in diesem Zustand? */
  get isRunning(): boolean {
    return this.current === 'ready' || this.current === 'playing';
  }
}
