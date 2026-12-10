import { describe, expect, it } from 'vitest';
import { AUDIO, STORAGE } from '../../src/config';
import {
  defaultSettings,
  insertHighscore,
  parseSave,
  rankFor,
  sanitizeName,
  SaveStore,
  type HighscoreEntry,
  type KeyValueStore,
} from '../../src/storage/save';

function entry(name: string, score: number, level = 1): HighscoreEntry {
  return { name, score, level, date: '2026-11-29' };
}

function memory(
  initial: Record<string, string> = {},
): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

function fullList(): HighscoreEntry[] {
  return Array.from({ length: STORAGE.highscoreCount }, (_, i) =>
    entry(`P${String(i)}`, 1000 - i * 100),
  );
}

describe('parseSave', () => {
  it('ohne Stand gibt es den Grundzustand', () => {
    const save = parseSave(null);
    expect(save.version).toBe(STORAGE.version);
    expect(save.settings).toEqual(defaultSettings());
    expect(save.settings.volume).toBe(AUDIO.defaultVolume);
    expect(save.highscores).toEqual([]);
  });

  it('kaputtes JSON und fremde Formate ergeben den Grundzustand', () => {
    for (const raw of ['{', 'null', '[]', '42', '"text"']) {
      expect(parseSave(raw).highscores).toEqual([]);
      expect(parseSave(raw).settings).toEqual(defaultSettings());
    }
  });

  it('übernimmt gültige Einstellungen und verwirft ungültige einzeln', () => {
    const save = parseSave(
      JSON.stringify({
        version: 1,
        settings: { sound: false, volume: 3, reducedMotion: 'ja', theme: 'dark' },
      }),
    );
    expect(save.settings).toEqual({
      sound: false,
      volume: 1,
      reducedMotion: null,
      theme: 'dark',
      language: 'system',
    });
  });

  it('keeps a valid language and drops an unknown one', () => {
    const read = (language: unknown) =>
      parseSave(JSON.stringify({ settings: { language } })).settings.language;
    expect(read('de')).toBe('de');
    expect(read('en')).toBe('en');
    expect(read('fr')).toBe('system');
    expect(read(42)).toBe('system');
  });

  it('ein kaputter Highscore kostet nur sich selbst', () => {
    const save = parseSave(
      JSON.stringify({
        settings: { theme: 'light' },
        highscores: [
          entry('ANA', 500),
          { name: 'X', score: 'viel', level: 1 },
          { name: '', score: 100, level: 1 },
          { name: 'NEG', score: -5, level: 1 },
          entry('KIM', 900),
        ],
      }),
    );
    expect(save.settings.theme).toBe('light');
    expect(save.highscores.map((e) => e.name)).toEqual(['KIM', 'ANA']);
  });

  it('kürzt zu lange Listen und sortiert absteigend', () => {
    const list = [...fullList(), entry('TOP', 5000), entry('LOW', 1)];
    const save = parseSave(JSON.stringify({ highscores: list }));
    expect(save.highscores).toHaveLength(STORAGE.highscoreCount);
    expect(save.highscores[0]?.name).toBe('TOP');
    expect(save.highscores.some((e) => e.name === 'LOW')).toBe(false);
  });
});

describe('Namen', () => {
  it('trimmt, zieht Leerraum zusammen und kürzt auf STORAGE.nameMaxLength', () => {
    expect(sanitizeName('  Kim  ')).toBe('Kim');
    expect(sanitizeName('a   b')).toBe('a b');
    expect(sanitizeName('x'.repeat(30))).toHaveLength(STORAGE.nameMaxLength);
  });

  it('entfernt Steuerzeichen und zählt Emoji als ein Zeichen', () => {
    expect(sanitizeName('A\u0000B\nC')).toBe('ABC');
    expect(Array.from(sanitizeName('😀'.repeat(20)))).toHaveLength(STORAGE.nameMaxLength);
  });
});

describe('Highscore-Liste', () => {
  it('jeder positive Score kommt in eine leere Liste', () => {
    expect(rankFor([], 10)).toBe(1);
    expect(rankFor([], 0)).toBeNull();
  });

  it('findet den Platz, bei Gleichstand hinter den alten Einträgen', () => {
    const list = [entry('A', 900), entry('B', 500), entry('C', 100)];
    expect(rankFor(list, 1000)).toBe(1);
    expect(rankFor(list, 500)).toBe(3);
    expect(rankFor(list, 50)).toBe(4);
  });

  it('eine volle Liste nimmt nur bessere Scores', () => {
    const list = fullList();
    const last = list[list.length - 1]?.score ?? 0;
    expect(rankFor(list, last)).toBeNull();
    expect(rankFor(list, last + 1)).toBe(STORAGE.highscoreCount);
  });

  it('insertHighscore fügt ein und schiebt den letzten hinaus', () => {
    const { list, rank } = insertHighscore(fullList(), entry('NEU', 750));
    expect(rank).toBe(4);
    expect(list).toHaveLength(STORAGE.highscoreCount);
    expect(list[3]?.name).toBe('NEU');
  });
});

describe('SaveStore', () => {
  it('liest beim Start und schreibt jede Änderung zurück', () => {
    const backend = memory();
    const store = new SaveStore(backend);
    store.updateSettings({ theme: 'dark', volume: 0.3 });
    expect(store.addHighscore(entry('KIM', 4200, 3))).toBe(1);

    const reloaded = new SaveStore(backend);
    expect(reloaded.settings.theme).toBe('dark');
    expect(reloaded.settings.volume).toBe(0.3);
    expect(reloaded.highscores[0]).toMatchObject({ name: 'KIM', score: 4200, level: 3 });
  });

  it('das Format passt zum Theme-Bootstrap in index.html', () => {
    const backend = memory();
    new SaveStore(backend).updateSettings({ theme: 'light' });
    const raw = backend.data[STORAGE.key];
    expect(raw).toBeDefined();
    const parsed = JSON.parse(raw ?? '{}') as { settings: { theme: string } };
    expect(parsed.settings.theme).toBe('light');
  });

  it('läuft weiter, wenn der Speicher streikt', () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('gesperrt');
      },
      setItem: () => {
        throw new Error('voll');
      },
    };
    const store = new SaveStore(broken);
    expect(() => {
      store.updateSettings({ sound: false });
    }).not.toThrow();
    expect(store.settings.sound).toBe(false);
  });

  it('ohne Speicher (null) bleibt alles im Arbeitsspeicher', () => {
    const store = new SaveStore(null);
    expect(store.addHighscore(entry('A', 10))).toBe(1);
    expect(store.highscores).toHaveLength(1);
  });

  it('ein Score, der nicht reicht, wird nicht eingetragen', () => {
    const backend = memory({ [STORAGE.key]: JSON.stringify({ highscores: fullList() }) });
    const store = new SaveStore(backend);
    expect(store.addHighscore(entry('LOW', 1))).toBeNull();
    expect(store.highscores.some((e) => e.name === 'LOW')).toBe(false);
  });
});
