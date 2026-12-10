import type { LanguageSetting } from '../storage/save';

/**
 * Interface text in English and German. English is the default: it is used when
 * the setting says so, or when the browser asks for neither language.
 *
 * Pure data and functions, no DOM: the lookup is testable without a browser.
 * Every language has to provide every key; the `Strings` type enforces that.
 */
export type Locale = Exclude<LanguageSetting, 'system'>;

export const LOCALES: readonly Locale[] = ['en', 'de'];
export const DEFAULT_LOCALE: Locale = 'en';

/** Language names in their own language, as language pickers usually show them. */
export const LANGUAGE_NAMES: Readonly<Record<Locale, string>> = {
  en: 'English',
  de: 'Deutsch',
};

export interface Strings {
  readonly locale: Locale;
  readonly playfield: string;
  readonly menu: {
    readonly label: string;
    readonly kicker: string;
    readonly play: string;
    readonly continue: string;
    readonly newGame: string;
    readonly highscores: string;
    readonly settings: string;
    readonly hintStart: string;
    readonly hintContinue: string;
    readonly hintKeys: string;
    readonly hintTouch: string;
  };
  /** "Level 3" in buttons and kickers. */
  readonly level: (level: string) => string;
  readonly pause: {
    readonly label: string;
    readonly title: string;
    readonly hint: string;
    readonly resume: string;
    readonly restart: string;
    readonly settings: string;
    readonly mainMenu: string;
  };
  readonly levelComplete: {
    readonly title: (level: string) => string;
    readonly bricks: string;
    readonly time: string;
    readonly multiplier: string;
    readonly powerUps: string;
    readonly next: string;
    readonly mainMenu: string;
  };
  readonly gameOver: {
    readonly label: string;
    readonly won: string;
    readonly kicker: (level: string) => string;
    readonly points: string;
    readonly rank: (rank: number, total: number) => string;
    readonly rankEnter: (rank: number, total: number) => string;
    readonly again: string;
    readonly menu: string;
    readonly nameLabel: (max: number) => string;
    readonly save: string;
  };
  readonly settings: {
    readonly title: string;
    readonly back: string;
    readonly sound: string;
    readonly soundHint: string;
    readonly volume: string;
    readonly volumeHint: string;
    readonly reducedMotion: string;
    readonly reducedMotionHint: string;
    readonly theme: string;
    readonly themeHint: string;
    readonly themeSystem: string;
    readonly themeLight: string;
    readonly themeDark: string;
    readonly language: string;
    readonly languageHint: string;
    readonly languageSystem: string;
    readonly progress: string;
    readonly progressHint: string;
    readonly noProgress: string;
    readonly reset: string;
    readonly resetConfirm: string;
    readonly resetDone: string;
  };
  readonly highscores: {
    readonly title: string;
    readonly aside: (count: number) => string;
    readonly rank: string;
    readonly name: string;
    readonly level: string;
    readonly score: string;
    readonly empty: string;
  };
  readonly hud: {
    readonly score: string;
    readonly lives: string;
    readonly level: string;
    readonly pause: string;
    readonly livesLabel: (lives: number) => string;
    readonly status: (level: number, lives: number) => string;
    readonly wide: string;
    readonly laser: string;
    readonly slow: string;
  };
}

const EN: Strings = {
  locale: 'en',
  playfield: 'Playfield',
  menu: {
    label: 'Main menu',
    kicker: 'Breakout',
    play: 'Play',
    continue: 'Continue',
    newGame: 'New game',
    highscores: 'High scores',
    settings: 'Settings',
    hintStart: 'Space starts',
    hintContinue: 'Space continues',
    hintKeys: '← → or A/D to move',
    hintTouch: 'On a phone: drag',
  },
  level: (level) => `Level ${level}`,
  pause: {
    label: 'Pause',
    title: 'Paused',
    hint: 'Esc to resume.',
    resume: 'Resume',
    restart: 'Restart level',
    settings: 'Settings',
    mainMenu: 'Main menu',
  },
  levelComplete: {
    title: (level) => `Level ${level} cleared`,
    bricks: 'Bricks',
    time: 'Time',
    multiplier: 'Multiplier',
    powerUps: 'Power-ups',
    next: 'Next level',
    mainMenu: 'Main menu',
  },
  gameOver: {
    label: 'Game over',
    won: 'All levels cleared',
    kicker: (level) => `Game over · Level ${level}`,
    points: 'Points',
    rank: (rank, total) => `Rank ${String(rank)} of ${String(total)}.`,
    rankEnter: (rank, total) => `Rank ${String(rank)} of ${String(total)}. Enter your name.`,
    again: 'Play again',
    menu: 'Menu',
    nameLabel: (max) => `Name · max. ${String(max)} characters`,
    save: 'Save',
  },
  settings: {
    title: 'Settings',
    back: 'Back',
    sound: 'Sound',
    soundHint: 'Bounces, breaks, power-ups',
    volume: 'Volume',
    volumeHint: 'Applies to all effects',
    reducedMotion: 'Reduced motion',
    reducedMotionHint: 'No particles or trail, instant transitions',
    theme: 'Theme',
    themeHint: 'System follows your device',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    language: 'Language',
    languageHint: 'System follows your browser',
    languageSystem: 'System',
    progress: 'Progress',
    progressHint: 'Continue starts again at level 1',
    noProgress: 'No game to continue',
    reset: 'Reset',
    resetConfirm: 'Really reset?',
    resetDone: 'Reset done',
  },
  highscores: {
    title: 'High scores',
    aside: (count) => `Local · Top ${String(count)}`,
    rank: '#',
    name: 'Name',
    level: 'Level',
    score: 'Score',
    empty: 'No entries yet. Play a round.',
  },
  hud: {
    score: 'Score',
    lives: 'Lives',
    level: 'Level',
    pause: 'Pause',
    livesLabel: (lives) => (lives === 1 ? '1 life' : `${String(lives)} lives`),
    status: (level, lives) =>
      `Level ${String(level)}, ${lives === 1 ? '1 life' : `${String(lives)} lives`}`,
    wide: 'Wide paddle',
    laser: 'Laser',
    slow: 'Slow motion',
  },
};

const DE: Strings = {
  locale: 'de',
  playfield: 'Spielfeld',
  menu: {
    label: 'Startmenü',
    kicker: 'Breakout',
    play: 'Spielen',
    continue: 'Weiter',
    newGame: 'Neues Spiel',
    highscores: 'Highscores',
    settings: 'Einstellungen',
    hintStart: 'Leertaste startet',
    hintContinue: 'Leertaste setzt fort',
    hintKeys: '← → oder A/D steuert',
    hintTouch: 'Auf dem Handy: ziehen',
  },
  level: (level) => `Level ${level}`,
  pause: {
    label: 'Pause',
    title: 'Pausiert',
    hint: 'Esc setzt fort.',
    resume: 'Weiter',
    restart: 'Level neu starten',
    settings: 'Einstellungen',
    mainMenu: 'Hauptmenü',
  },
  levelComplete: {
    title: (level) => `Level ${level} geschafft`,
    bricks: 'Blöcke',
    time: 'Zeit',
    multiplier: 'Multiplikator',
    powerUps: 'Power-ups',
    next: 'Nächstes Level',
    mainMenu: 'Hauptmenü',
  },
  gameOver: {
    label: 'Game Over',
    won: 'Alle Level geschafft',
    kicker: (level) => `Game Over · Level ${level}`,
    points: 'Punkte',
    rank: (rank, total) => `Platz ${String(rank)} von ${String(total)}.`,
    rankEnter: (rank, total) => `Platz ${String(rank)} von ${String(total)}. Trag dich ein.`,
    again: 'Nochmal',
    menu: 'Menü',
    nameLabel: (max) => `Name · max. ${String(max)} Zeichen`,
    save: 'Speichern',
  },
  settings: {
    title: 'Einstellungen',
    back: 'Zurück',
    sound: 'Sound',
    soundHint: 'Aufprall, Zerstörung, Power-up',
    volume: 'Lautstärke',
    volumeHint: 'Gilt für alle Effekte',
    reducedMotion: 'Reduced Motion',
    reducedMotionHint: 'Partikel und Trail aus, Übergänge sofort',
    theme: 'Theme',
    themeHint: 'System folgt der Einstellung des Geräts',
    themeSystem: 'System',
    themeLight: 'Hell',
    themeDark: 'Dunkel',
    language: 'Sprache',
    languageHint: 'System folgt dem Browser',
    languageSystem: 'System',
    progress: 'Fortschritt',
    progressHint: 'Weiter beginnt danach wieder bei Level 1',
    noProgress: 'Kein Spiel zum Fortsetzen',
    reset: 'Zurücksetzen',
    resetConfirm: 'Wirklich zurücksetzen?',
    resetDone: 'Zurückgesetzt',
  },
  highscores: {
    title: 'Highscores',
    aside: (count) => `Lokal · Top ${String(count)}`,
    rank: '#',
    name: 'Name',
    level: 'Level',
    score: 'Punkte',
    empty: 'Noch keine Einträge. Spiel eine Runde.',
  },
  hud: {
    score: 'Score',
    lives: 'Leben',
    level: 'Level',
    pause: 'Pause',
    livesLabel: (lives) => `${String(lives)} Leben`,
    status: (level, lives) => `Level ${String(level)}, ${String(lives)} Leben`,
    wide: 'Breites Paddle',
    laser: 'Laser',
    slow: 'Slow Motion',
  },
};

const STRINGS: Readonly<Record<Locale, Strings>> = { en: EN, de: DE };

export function stringsFor(locale: Locale): Strings {
  return STRINGS[locale];
}

/**
 * The language in effect. An explicit setting wins; 'system' takes the first
 * browser language the game speaks ("de-AT" counts as German), else English.
 */
export function resolveLocale(setting: LanguageSetting, preferred: readonly string[]): Locale {
  if (setting !== 'system') return setting;
  for (const tag of preferred) {
    const primary = tag.toLowerCase().split('-')[0];
    const match = LOCALES.find((locale) => locale === primary);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}
