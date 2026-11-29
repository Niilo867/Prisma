/**
 * Reduced Motion: Systemeinstellung, später zusätzlich der Schalter in den
 * Einstellungen (M7). Wer liest, fragt pro Frame `reduced` ab und bekommt so auch
 * Änderungen zur Laufzeit mit.
 */
export interface MotionPreference {
  readonly reduced: boolean;
  /** Überschreibt die Systemeinstellung, null folgt ihr wieder. */
  setOverride(reduced: boolean | null): void;
}

export function watchMotion(): MotionPreference {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  let override: boolean | null = null;

  return {
    get reduced(): boolean {
      return override ?? query.matches;
    },
    setOverride(value) {
      override = value;
      document.documentElement.toggleAttribute('data-reduced-motion', value === true);
    },
  };
}
