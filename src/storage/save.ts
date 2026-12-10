import { AUDIO, STORAGE } from '../config';

/**
 * Spielstand im localStorage: Einstellungen und Highscores unter einem Schlüssel.
 *
 * Alles, was hereinkommt, ist untrusted: von Hand editiert, von einer älteren Version
 * oder schlicht kaputt. {@link parseSave} liefert deshalb immer einen gültigen
 * Stand und verwirft nur, was sich nicht retten lässt — ein kaputter Highscore
 * kostet nicht die Einstellungen.
 *
 * Die Logik kennt den Browser nicht: gespeichert wird über {@link KeyValueStore},
 * das im Spiel localStorage ist und im Test ein Objekt.
 */

export type ThemeSetting = 'system' | 'light' | 'dark';

/** 'system' follows the browser languages, see resolveLocale in ui/i18n.ts. */
export type LanguageSetting = 'system' | 'en' | 'de';

export interface Settings {
  sound: boolean;
  /** 0 bis 1. */
  volume: number;
  /** null folgt der Systemeinstellung, true/false überschreibt sie. */
  reducedMotion: boolean | null;
  theme: ThemeSetting;
  language: LanguageSetting;
}

export interface HighscoreEntry {
  readonly name: string;
  readonly score: number;
  readonly level: number;
  /** ISO-Datum, nur zur Anzeige und als Tiebreak nicht nötig. */
  readonly date: string;
}

/** Gespeicherter Durchgang zum Fortsetzen (siehe RunState in core/game.ts). */
export interface SavedRun {
  readonly level: number;
  readonly score: number;
  readonly lives: number;
}

export interface SaveData {
  readonly version: number;
  settings: Settings;
  highscores: HighscoreEntry[];
  /** null: kein Durchgang offen, "Spielen" beginnt bei Level 1. */
  run: SavedRun | null;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function defaultSettings(): Settings {
  return {
    sound: !AUDIO.defaultMuted,
    volume: AUDIO.defaultVolume,
    reducedMotion: null,
    theme: 'system',
    language: 'system',
  };
}

export function emptySave(): SaveData {
  return { version: STORAGE.version, settings: defaultSettings(), highscores: [], run: null };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSettings(value: unknown): Settings {
  const settings = defaultSettings();
  if (!isRecord(value)) return settings;

  if (typeof value.sound === 'boolean') settings.sound = value.sound;
  if (typeof value.volume === 'number' && Number.isFinite(value.volume)) {
    settings.volume = Math.min(Math.max(value.volume, 0), 1);
  }
  if (typeof value.reducedMotion === 'boolean' || value.reducedMotion === null) {
    settings.reducedMotion = value.reducedMotion;
  }
  if (value.theme === 'system' || value.theme === 'light' || value.theme === 'dark') {
    settings.theme = value.theme;
  }
  if (value.language === 'system' || value.language === 'en' || value.language === 'de') {
    settings.language = value.language;
  }
  return settings;
}

function parseEntry(value: unknown): HighscoreEntry | null {
  if (!isRecord(value)) return null;
  const { name, score, level, date } = value;
  if (typeof name !== 'string' || typeof score !== 'number' || typeof level !== 'number') {
    return null;
  }
  if (!Number.isSafeInteger(score) || score <= 0 || !Number.isSafeInteger(level) || level < 1) {
    return null;
  }
  const clean = sanitizeName(name);
  if (!clean) return null;
  return { name: clean, score, level, date: typeof date === 'string' ? date : '' };
}

/**
 * Nur die Form wird hier geprüft. Ob es das Level gibt, weiss erst die Spielsitzung
 * (Game.isValidRun); sie startet bei einem unpassenden Stand neu.
 */
function parseRun(value: unknown): SavedRun | null {
  if (!isRecord(value)) return null;
  const { level, score, lives } = value;
  if (
    !Number.isSafeInteger(level) ||
    !Number.isSafeInteger(score) ||
    !Number.isSafeInteger(lives)
  ) {
    return null;
  }
  const run = { level, score, lives } as SavedRun;
  if (run.level < 1 || run.score < 0 || run.lives < 1) return null;
  return run;
}

/** Liest einen gespeicherten Stand. Kaputtes JSON oder fremde Formate ergeben den Grundzustand. */
export function parseSave(raw: string | null): SaveData {
  if (raw === null) return emptySave();

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptySave();
  }
  if (!isRecord(data)) return emptySave();

  const migrated = migrate(data);
  const highscores = Array.isArray(migrated.highscores)
    ? migrated.highscores.map(parseEntry).filter((entry) => entry !== null)
    : [];

  return {
    version: STORAGE.version,
    settings: parseSettings(migrated.settings),
    highscores: sortScores(highscores).slice(0, STORAGE.highscoreCount),
    run: parseRun(migrated.run),
  };
}

/**
 * Hebt ältere Formate auf den aktuellen Stand. Version 1 ist die erste; ein Stand
 * ohne Versionsnummer wird wie Version 1 gelesen. Neuere Versionen (Rückschritt auf
 * einen alten Build) werden best effort gelesen, unbekannte Felder fallen weg.
 */
export function migrate(data: Record<string, unknown>): Record<string, unknown> {
  return data;
}

/** Höchste Punkte zuerst; bei Gleichstand bleibt der ältere Eintrag vorn. */
function sortScores(entries: HighscoreEntry[]): HighscoreEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.score - a.entry.score || a.index - b.index)
    .map(({ entry }) => entry);
}

/** ASCII-Steuerzeichen (0 bis 31) und DEL. */
const CONTROL_LIMIT = 0x20;
const DELETE = 0x7f;

function isControl(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return code < CONTROL_LIMIT || code === DELETE;
}

/** Name ohne Steuerzeichen, Leerraum zusammengezogen, höchstens STORAGE.nameMaxLength Zeichen. */
export function sanitizeName(name: string): string {
  const visible = Array.from(name)
    .filter((char) => !isControl(char))
    .join('');
  const cleaned = visible.replace(/\s+/g, ' ').trim();
  return Array.from(cleaned).slice(0, STORAGE.nameMaxLength).join('').trim();
}

/**
 * Platz, den ein Score in der Liste bekäme (1-basiert), oder null, wenn er nicht
 * hineinkommt. Bei Gleichstand landet der neue Eintrag hinter den alten.
 */
export function rankFor(highscores: readonly HighscoreEntry[], score: number): number | null {
  if (score <= 0) return null;
  const position = highscores.filter((entry) => entry.score >= score).length;
  return position < STORAGE.highscoreCount ? position + 1 : null;
}

/** Fügt einen Eintrag ein und gibt die neue Liste samt Platz zurück. */
export function insertHighscore(
  highscores: readonly HighscoreEntry[],
  entry: HighscoreEntry,
): { list: HighscoreEntry[]; rank: number | null } {
  const rank = rankFor(highscores, entry.score);
  if (rank === null) return { list: [...highscores], rank: null };
  const list = [...highscores];
  list.splice(rank - 1, 0, { ...entry, name: sanitizeName(entry.name) });
  return { list: list.slice(0, STORAGE.highscoreCount), rank };
}

/**
 * Hält den Stand im Speicher und schreibt bei jeder Änderung zurück. Schlägt das
 * Schreiben fehl (privater Modus, voller Speicher), läuft das Spiel weiter — nur
 * eben ohne Gedächtnis.
 */
export class SaveStore {
  readonly data: SaveData;

  constructor(private readonly backend: KeyValueStore | null) {
    let raw: string | null;
    try {
      raw = backend?.getItem(STORAGE.key) ?? null;
    } catch {
      raw = null;
    }
    this.data = parseSave(raw);
  }

  get settings(): Readonly<Settings> {
    return this.data.settings;
  }

  get highscores(): readonly HighscoreEntry[] {
    return this.data.highscores;
  }

  get run(): SavedRun | null {
    return this.data.run;
  }

  /** Merkt sich den Durchgang; schreibt nur, wenn sich etwas geändert hat. */
  saveRun(run: SavedRun | null): void {
    const current = this.data.run;
    const same =
      current === run ||
      (current !== null &&
        run !== null &&
        current.level === run.level &&
        current.score === run.score &&
        current.lives === run.lives);
    if (same) return;
    this.data.run = run === null ? null : { level: run.level, score: run.score, lives: run.lives };
    this.persist();
  }

  updateSettings(patch: Partial<Settings>): void {
    this.data.settings = parseSettings({ ...this.data.settings, ...patch });
    this.persist();
  }

  /** Trägt einen Score ein und meldet den Platz, oder null, wenn er nicht reicht. */
  addHighscore(entry: HighscoreEntry): number | null {
    const { list, rank } = insertHighscore(this.data.highscores, entry);
    if (rank === null) return null;
    this.data.highscores = list;
    this.persist();
    return rank;
  }

  private persist(): void {
    try {
      this.backend?.setItem(STORAGE.key, JSON.stringify(this.data));
    } catch {
      // Speicher nicht verfügbar: im Spiel bleibt alles, nur nicht über den Neustart.
    }
  }
}
