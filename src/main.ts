import './styles/base.css';
import { cuesFor } from './audio/sfx';
import { Synth } from './audio/synth';
import { FIELD, GRID_WIDTH } from './config';
import { Game, type StepEvents } from './core/game';
import { FixedTimestepClock } from './core/loop';
import { createRng } from './core/rng';
import { InputState } from './input/input-state';
import { attachKeyboard } from './input/keyboard';
import { attachPointer } from './input/pointer';
import { attachTouch } from './input/touch';
import { ALL_LEVELS } from './levels';
import { createSurface } from './render/canvas';
import { Effects } from './render/effects';
import { createHud } from './render/hud';
import { watchMotion } from './render/motion';
import { renderFrame } from './render/renderer';
import { controlTheme, watchTheme } from './render/theme';
import { SaveStore, type KeyValueStore, type Settings } from './storage/save';
import { resolveLocale, stringsFor, type Strings } from './ui/i18n';
import { createOverlays } from './ui/overlays';

/** localStorage kann schon beim Zugriff werfen (Safari privat, gesperrte Cookies). */
function localStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Kompositionswurzel. Hier — und nur hier — treffen Browser-APIs
 * (requestAnimationFrame, Fokus, Sichtbarkeit) auf die Spiellogik.
 */
function boot(): void {
  if (GRID_WIDTH !== FIELD.width) {
    throw new Error(`Blockraster (${String(GRID_WIDTH)}px) passt nicht ins Feld`);
  }

  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  const stage = document.querySelector<HTMLElement>('#stage');
  const header = document.querySelector<HTMLElement>('#hud');
  if (!canvas || !stage || !header) throw new Error('Grundgerüst fehlt im Dokument');

  const surface = createSurface(canvas, stage);
  const store = new SaveStore(localStore());
  const setTheme = controlTheme(store.settings.theme);
  const theme = watchTheme();
  const input = new InputState();
  // Jede Partie bekommt eigene Drops; Tests setzen den Seed fest.
  const seed = Date.now();
  const game = new Game(ALL_LEVELS, { seed });
  const effects = new Effects(createRng(seed ^ 0x5eed));
  const motion = watchMotion();
  motion.setOverride(store.settings.reducedMotion);

  const synth = new Synth(store.settings.volume, store.settings.sound);

  /** Language from the setting, or from the browser when it says "system". */
  const currentStrings = (): Strings =>
    stringsFor(resolveLocale(store.settings.language, navigator.languages));
  let strings = currentStrings();
  const applyLanguage = (): void => {
    document.documentElement.lang = strings.locale;
    canvas.setAttribute('aria-label', strings.playfield);
  };
  applyLanguage();

  /** Speichern und sofort anwenden: Einstellungen wirken ohne Neustart. */
  const changeSettings = (patch: Partial<Settings>): void => {
    store.updateSettings(patch);
    synth.setVolume(store.settings.volume, store.settings.sound);
    if (patch.theme !== undefined) setTheme(store.settings.theme);
    if (patch.reducedMotion !== undefined) motion.setOverride(store.settings.reducedMotion);
    if (patch.language !== undefined) {
      strings = currentStrings();
      applyLanguage();
      hud.setStrings(strings);
    }
  };
  const hud = createHud(header, {
    onPause: () => {
      input.trigger('pause');
    },
    strings,
  });
  const overlays = createOverlays(
    stage,
    canvas,
    {
      newGame: () => {
        game.startGame();
      },
      continueGame: () => {
        game.startGame(store.run ?? undefined);
      },
      resume: () => {
        game.resume();
      },
      restartLevel: () => {
        game.restartLevel();
      },
      nextLevel: () => {
        game.advanceLevel();
      },
      toMenu: () => {
        game.toMenu();
      },
    },
    {
      store,
      reducedMotion: () => motion.reduced,
      changeSettings,
      continueLevel: () => {
        const run = store.run;
        return run && game.isValidRun(run) ? run.level : null;
      },
      resetProgress: () => {
        store.saveRun(null);
      },
      strings: () => strings,
    },
  );
  const clock = new FixedTimestepClock();

  attachKeyboard(window, input);
  attachPointer(surface, input);
  attachTouch(surface, input, () => game.paddle.x);

  const suspend = (): void => {
    input.releaseAll();
    game.machine.send('pause');
    // Sonst würde die gesamte Standzeit beim Fortsetzen aufgeholt.
    clock.reset();
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      suspend();
      synth.suspend();
    }
  });

  // Ton erst nach einer Nutzergeste (Browser-Regel). Capture, damit auch Klicks auf
  // Overlay-Buttons zählen, die das Ereignis selbst verarbeiten.
  const unlockAudio = (): void => {
    synth.unlock();
  };
  for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) {
    window.addEventListener(type, unlockAudio, { capture: true, passive: true });
  }
  window.addEventListener('blur', suspend);

  // "System" follows the browser, also when its language changes mid-game.
  window.addEventListener('languagechange', () => {
    if (store.settings.language !== 'system') return;
    strings = currentStrings();
    applyLanguage();
    hud.setStrings(strings);
  });

  let levelStats = game.stats;

  const frame = (timestampMs: number): void => {
    const timing = clock.frame(timestampMs / 1000);
    const reducedMotion = motion.reduced;

    // Flanken einmal pro Frame, Physik in festen Schritten.
    game.resumable = store.run;
    game.handleInput(input.snapshot());
    const frameEvents: StepEvents[] = [];
    for (let step = 0; step < timing.steps; step++) {
      const events = game.step(clock.stepSeconds);
      effects.absorb(events, reducedMotion);
      frameEvents.push(events);
    }
    input.endFrame();
    synth.play(cuesFor(frameEvents));

    // Durchgang mitschreiben, damit "Weiter" im Menü und nach dem Neuladen dort
    // ansetzt. Im Menü selbst läuft keiner: dort bleibt der gespeicherte stehen.
    const current = game.machine.state;
    if (current !== 'menu' && current !== 'boot') store.saveRun(game.run);

    // Neues Level, Neustart oder neues Spiel: Reste des alten Feldes verschwinden.
    // Jeder Levelstart legt ein neues Statistik-Objekt an, daran ist er erkennbar.
    if (game.stats !== levelStats) {
      effects.clear();
      levelStats = game.stats;
    }
    const state = game.machine.state;

    // Effekte laufen in Spielzeit: in der Pause steht alles still.
    const effectTime = state === 'paused' ? 0 : timing.steps * clock.stepSeconds;
    effects.update(effectTime, game.laserActive, reducedMotion);

    renderFrame(surface, theme.palette, game, { effects, reducedMotion });
    hud.update(game, timing.steps * clock.stepSeconds, reducedMotion);
    overlays.update(game);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

boot();
