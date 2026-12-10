import type { LanguageSetting, Settings, ThemeSetting } from '../storage/save';
import { LANGUAGE_NAMES, LOCALES, type Strings } from './i18n';
import { createIcon } from './icon';

/**
 * Einstellungen (Design 6.6): Sound, Lautstärke, Reduced Motion, Theme, Sprache. Jede
 * Änderung geht sofort an `onChange` und wird dort gespeichert und angewendet —
 * es gibt keinen "Übernehmen"-Button, wie im Design.
 */
export interface SettingsView {
  readonly element: HTMLElement;
  readonly focus: HTMLElement;
}

export interface SettingsOptions {
  readonly settings: Readonly<Settings>;
  /** Wirksamer Reduced-Motion-Zustand, auch wenn er vom System kommt. */
  readonly reducedMotion: boolean;
  readonly onChange: (patch: Partial<Settings>) => void;
  /** Gibt es einen gespeicherten Durchgang, den man zurücksetzen könnte? */
  readonly hasProgress: boolean;
  readonly onResetProgress: () => void;
  readonly onBack: () => void;
  readonly strings: Strings;
}

interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}

const PERCENT = 100;

export function createSettingsView(options: SettingsOptions): SettingsView {
  const { settings, onChange, strings } = options;
  const s = strings.settings;
  const element = document.createElement('div');
  element.className = 'page';

  const back = pageHeader(element, s.title, s.back, options.onBack);

  const themes: readonly Option<ThemeSetting>[] = [
    { value: 'system', label: s.themeSystem },
    { value: 'light', label: s.themeLight },
    { value: 'dark', label: s.themeDark },
  ];
  // Language names stay in their own language, so the way back is always readable.
  const languages: readonly Option<LanguageSetting>[] = [
    { value: 'system', label: s.languageSystem },
    ...LOCALES.map((locale) => ({ value: locale, label: LANGUAGE_NAMES[locale] })),
  ];

  const list = document.createElement('div');
  list.className = 'settings';

  const volume = slider(s.volume, s.volumeHint, settings.volume, (value) => {
    onChange({ volume: value });
  });
  volume.input.disabled = !settings.sound;

  list.append(
    toggle(s.sound, s.soundHint, settings.sound, (on) => {
      volume.input.disabled = !on;
      onChange({ sound: on });
    }),
    volume.row,
    toggle(s.reducedMotion, s.reducedMotionHint, options.reducedMotion, (on) => {
      onChange({ reducedMotion: on });
    }),
    segment(s.theme, s.themeHint, themes, settings.theme, (value) => {
      onChange({ theme: value });
    }),
    segment(s.language, s.languageHint, languages, settings.language, (value) => {
      onChange({ language: value });
    }),
    resetRow(options.hasProgress, options.onResetProgress, strings),
  );

  element.append(list);
  return { element, focus: back };
}

/**
 * Fortschritt zurücksetzen, mit Rückfrage im selben Button: der erste Klick fragt,
 * der zweite löscht. Kein Browser-Dialog, der das Spiel blockiert und auf dem Handy
 * fremd aussieht. Highscores bleiben, sie sind Geschichte, kein Fortschritt.
 */
function resetRow(hasProgress: boolean, onReset: () => void, strings: Strings): HTMLElement {
  const s = strings.settings;
  const row = document.createElement('div');
  row.className = 'settings__row';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--secondary btn--compact';
  button.textContent = s.reset;
  button.disabled = !hasProgress;

  const description = label(s.progress, hasProgress ? s.progressHint : s.noProgress);

  let armed = false;
  button.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      button.textContent = s.resetConfirm;
      button.classList.add('btn--danger');
      return;
    }
    onReset();
    armed = false;
    button.textContent = s.resetDone;
    button.classList.remove('btn--danger');
    button.disabled = true;
    const hint = description.querySelector('.settings__hint');
    if (hint) hint.textContent = s.noProgress;
  });
  // Wer woanders hinklickt, hat es sich anders überlegt.
  button.addEventListener('blur', () => {
    if (!armed) return;
    armed = false;
    button.textContent = s.reset;
    button.classList.remove('btn--danger');
  });

  row.append(description, button);
  return row;
}

/** Kopfzeile mit Zurück-Button, für Einstellungen und Highscores. */
export function pageHeader(
  page: HTMLElement,
  title: string,
  backLabel: string,
  onBack: () => void,
  aside?: string,
): HTMLButtonElement {
  const header = document.createElement('div');
  header.className = 'page__header';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'btn btn--icon';
  back.setAttribute('aria-label', backLabel);
  back.append(createIcon('close'));
  back.addEventListener('click', onBack);

  const heading = document.createElement('h2');
  heading.className = 'page__title';
  heading.textContent = title;

  header.append(back, heading);
  if (aside) {
    const note = document.createElement('span');
    note.className = 'page__aside';
    note.textContent = aside;
    header.append(note);
  }
  page.append(header);
  return back;
}

function label(title: string, description: string): HTMLElement {
  const wrapper = document.createElement('div');
  const name = document.createElement('div');
  name.className = 'settings__name';
  name.textContent = title;
  const hint = document.createElement('div');
  hint.className = 'settings__hint';
  hint.textContent = description;
  wrapper.append(name, hint);
  return wrapper;
}

/** Schalter als button mit role="switch": per Tastatur und Screenreader bedienbar. */
function toggle(
  title: string,
  description: string,
  initial: boolean,
  onToggle: (on: boolean) => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'settings__row';

  const control = document.createElement('button');
  control.type = 'button';
  control.className = 'switch';
  control.setAttribute('role', 'switch');
  control.setAttribute('aria-label', title);
  control.setAttribute('aria-checked', String(initial));
  const knob = document.createElement('span');
  knob.className = 'switch__knob';
  control.append(knob);

  control.addEventListener('click', () => {
    const on = control.getAttribute('aria-checked') !== 'true';
    control.setAttribute('aria-checked', String(on));
    onToggle(on);
  });

  row.append(label(title, description), control);
  return row;
}

function slider(
  title: string,
  description: string,
  initial: number,
  onInput: (value: number) => void,
): { row: HTMLElement; input: HTMLInputElement } {
  const row = document.createElement('div');
  row.className = 'settings__row settings__row--block';

  const top = document.createElement('div');
  top.className = 'settings__top';
  const value = document.createElement('span');
  value.className = 'settings__value num';
  top.append(label(title, description), value);

  const input = document.createElement('input');
  input.type = 'range';
  input.className = 'slider';
  input.min = '0';
  input.max = String(PERCENT);
  input.step = '1';
  input.value = String(Math.round(initial * PERCENT));
  input.setAttribute('aria-label', title);

  const sync = (): void => {
    value.textContent = input.value;
    input.style.setProperty('--fill', `${input.value}%`);
  };
  sync();
  input.addEventListener('input', () => {
    sync();
    onInput(Number(input.value) / PERCENT);
  });

  row.append(top, input);
  return { row, input };
}

function segment<T extends string>(
  title: string,
  description: string,
  options: readonly Option<T>[],
  initial: T,
  onSelect: (value: T) => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'settings__row settings__row--block';

  const group = document.createElement('div');
  group.className = 'segment';
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', title);

  const buttons = options.map(({ value, label: text }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'segment__option';
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(value === initial));
    button.textContent = text;
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-checked', String(other === button));
      onSelect(value);
    });
    group.append(button);
    return button;
  });

  row.append(label(title, description), group);
  return row;
}
