import type { SOUNDS } from '../config';
import { AUDIO } from '../config';
import type { StepEvents } from '../core/game';
import { pointsForHp } from '../systems/scoring';

export type SoundName = keyof typeof SOUNDS;

/** Ein Ton, der in diesem Frame gespielt werden soll. */
export interface SoundCue {
  readonly name: SoundName;
  /** Tonhöhe relativ zum Rezept, in Halbtönen. */
  readonly semitones: number;
}

/**
 * Wichtigkeit, falls mehr Töne anstehen als AUDIO.maxCuesPerFrame: Spielzustand vor
 * Treffern, seltene Ereignisse vor häufigen.
 */
const PRIORITY: Readonly<Record<SoundName, number>> = {
  gameOver: 10,
  levelClear: 9,
  lifeLost: 8,
  extraLife: 7,
  powerUp: 6,
  powerDown: 5,
  brickBreak: 4,
  brickHit: 3,
  paddle: 3,
  laser: 2,
  wall: 1,
};

/**
 * Übersetzt die Ereignisse eines Frames (alle Physikschritte zusammen) in Töne.
 * Rein und ohne Browser-API, damit die Zuordnung testbar ist.
 *
 * Jeder Ton erklingt höchstens einmal pro Frame: zwei Blöcke an der Fuge oder acht
 * Bälle an derselben Wand sollen nicht achtfach laut werden. Beim Zerstören zählt
 * der höchste Combo-Ton, damit die steigende Tonleiter hörbar bleibt.
 */
export function cuesFor(frame: readonly StepEvents[]): SoundCue[] {
  const cues = new Map<SoundName, number>();
  const add = (name: SoundName, semitones = 0): void => {
    const current = cues.get(name);
    if (current === undefined || semitones > current) cues.set(name, semitones);
  };

  for (const events of frame) {
    if (events.paddleHits > 0) add('paddle');
    if (events.wallHits > 0) add('wall');
    if (events.bricksHit.length > 0) add('brickHit');
    for (const brick of events.bricksDestroyed) {
      add('brickBreak', comboOf(brick.points, brick.maxHp) * AUDIO.comboSemitones);
    }
    if (events.shotsFired > 0) add('laser');
    for (const caught of events.powerUpsCaught) {
      add(caught.kind === 'life' ? 'extraLife' : 'powerUp');
    }
    if (events.powerUpsExpired.length > 0) add('powerDown');
    if (events.levelCleared) add('levelClear');
    if (events.gameOver) add('gameOver');
    else if (events.lifeLost) add('lifeLost');
  }

  return [...cues.entries()]
    .map(([name, semitones]) => ({ name, semitones }))
    .sort((a, b) => PRIORITY[b.name] - PRIORITY[a.name])
    .slice(0, AUDIO.maxCuesPerFrame);
}

/** Combo-Stufe ab 0, aus den Punkten zurückgerechnet (Punkte = Basis × Multiplikator). */
function comboOf(points: number, maxHp: number): number {
  const base = pointsForHp(maxHp);
  if (base <= 0) return 0;
  return Math.max(Math.round(points / base) - 1, 0);
}

const SEMITONES_PER_OCTAVE = 12;

/** Frequenz um eine Anzahl Halbtöne verschoben (gleichstufig). */
export function transpose(frequency: number, semitones: number): number {
  return frequency * 2 ** (semitones / SEMITONES_PER_OCTAVE);
}

/** Lautstärke-Regler auf Pegel: quadratisch, weil das Ohr logarithmisch hört. */
export function volumeToGain(volume: number, enabled: boolean): number {
  if (!enabled) return 0;
  const clamped = Math.min(Math.max(volume, 0), 1);
  return clamped * clamped * AUDIO.masterGain;
}
