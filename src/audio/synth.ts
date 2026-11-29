import { AUDIO, SOUNDS } from '../config';
import { transpose, volumeToGain, type SoundCue } from './sfx';

/**
 * Kleiner Synthesizer auf der Web Audio API: Oszillator, Hüllkurve, Gesamtpegel.
 * Keine Audiodateien, nichts zu laden, offline ohne Zutun.
 *
 * Browser erlauben Ton erst nach einer Nutzergeste. Der AudioContext entsteht
 * deshalb beim ersten Tastendruck oder Tippen ({@link Synth.unlock}); vorher
 * angeforderte Töne fallen still weg, statt sich anzustauen.
 */
export class Synth {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private gain = 0;

  constructor(volume: number, enabled: boolean) {
    this.setVolume(volume, enabled);
  }

  setVolume(volume: number, enabled: boolean): void {
    this.gain = volumeToGain(volume, enabled);
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(this.gain, this.context.currentTime, AUDIO.attack);
    }
  }

  /** Aus einer Nutzergeste heraus aufrufen. Mehrfach aufrufen schadet nicht. */
  unlock(): void {
    if (!this.context) {
      const Context = window.AudioContext as typeof AudioContext | undefined;
      if (!Context) return;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = this.gain;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  /** Tab im Hintergrund: Audio-Thread anhalten statt still weiterlaufen lassen. */
  suspend(): void {
    if (this.context?.state === 'running') void this.context.suspend();
  }

  play(cues: readonly SoundCue[]): void {
    const { context, master } = this;
    if (!context || !master || context.state !== 'running' || this.gain === 0) return;
    for (const cue of cues) this.voice(context, master, cue);
  }

  private voice(context: AudioContext, master: GainNode, cue: SoundCue): void {
    const recipe = SOUNDS[cue.name];
    const now = context.currentTime;

    if ('notes' in recipe) {
      recipe.notes.forEach((note, index) => {
        const frequency = transpose(note, cue.semitones);
        this.tone(
          context,
          master,
          recipe.wave,
          frequency,
          frequency,
          now + index * recipe.step,
          recipe.duration,
          recipe.gain,
        );
      });
      return;
    }

    this.tone(
      context,
      master,
      recipe.wave,
      transpose(recipe.from, cue.semitones),
      transpose(recipe.to, cue.semitones),
      now,
      recipe.duration,
      recipe.gain,
    );
  }

  private tone(
    context: AudioContext,
    master: GainNode,
    wave: OscillatorType,
    from: number,
    to: number,
    start: number,
    duration: number,
    level: number,
  ): void {
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, start);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);

    // Kurzer Anschlag, exponentieller Ausklang: kein Knacken am Anfang und Ende.
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + AUDIO.attack);
    envelope.gain.exponentialRampToValueAtTime(AUDIO.silence, start + duration);

    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + AUDIO.attack);
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      envelope.disconnect();
    });
  }
}
