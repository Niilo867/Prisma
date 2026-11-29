/**
 * Liest die Farben aus den Design-Tokens. Der Renderer kennt keine Hex-Werte:
 * einzige Quelle ist tokens.css.
 */

const PALETTE_VARS = [
  '--color-blue-500',
  '--color-blue-300',
  '--color-blue-700',
  '--color-yellow-500',
  '--color-yellow-300',
  '--color-yellow-700',
  '--color-red-500',
  '--color-red-300',
  '--color-red-700',
  '--color-green-500',
  '--color-green-300',
  '--color-neutral-950',
  '--bg',
  '--brick-marker',
  '--brick-flash',
  '--play-bg',
  '--play-wall',
  '--paddle',
  '--ball',
  '--ball-trail',
  '--text',
  '--text-faint',
  '--accent',
  '--danger',
  '--warning',
  '--success',
] as const;

export type PaletteVar = (typeof PALETTE_VARS)[number];
export type Palette = Readonly<Record<PaletteVar, string>>;

export interface ThemeWatcher {
  readonly palette: Palette;
  dispose(): void;
}

function read(root: HTMLElement): Palette {
  const styles = getComputedStyle(root);
  const entries = PALETTE_VARS.map((name) => [name, styles.getPropertyValue(name).trim()] as const);
  return Object.fromEntries(entries) as Palette;
}

/**
 * Hält die Palette aktuell, wenn sich `data-theme` ändert. `palette` ist ein
 * Proxy-freies Objekt, das bei jedem Themenwechsel ersetzt wird — deshalb greift
 * der Renderer über den Watcher zu, nicht auf eine Kopie.
 */
export function watchTheme(root: HTMLElement = document.documentElement): ThemeWatcher {
  let current = read(root);

  const observer = new MutationObserver(() => {
    current = read(root);
  });
  observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  return {
    get palette(): Palette {
      return current;
    },
    dispose: () => {
      observer.disconnect();
    },
  };
}

export type ThemeChoice = 'system' | 'light' | 'dark';

/**
 * Setzt `data-theme` aus der Einstellung. Bei "system" folgt das Attribut dem
 * Gerät, auch wenn es während des Spiels umschaltet. Gibt eine Funktion zurück,
 * mit der sich die Wahl später ändern lässt.
 */
export function controlTheme(
  initial: ThemeChoice,
  root: HTMLElement = document.documentElement,
): (choice: ThemeChoice) => void {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  let choice = initial;

  const apply = (): void => {
    const dark = choice === 'dark' || (choice === 'system' && query.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
  };

  query.addEventListener('change', apply);
  apply();

  return (next) => {
    choice = next;
    apply();
  };
}
