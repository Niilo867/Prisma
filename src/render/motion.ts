/**
 * Reduced Motion: Systemeinstellung, überstimmbar durch den Schalter in den
 * Einstellungen. Das Ergebnis landet als `data-reduced-motion` am Wurzelelement,
 * daran hängen die CSS-Dauern (tokens.css); Canvas-Effekte fragen `reduced` ab.
 */
export interface MotionPreference {
  readonly reduced: boolean;
  /** true/false überstimmt das System, null folgt ihm wieder. */
  setOverride(reduced: boolean | null): void;
}

export function watchMotion(root: HTMLElement = document.documentElement): MotionPreference {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  let override: boolean | null = null;

  const effective = (): boolean => override ?? query.matches;
  const apply = (): void => {
    root.toggleAttribute('data-reduced-motion', effective());
  };

  query.addEventListener('change', apply);
  apply();

  return {
    get reduced(): boolean {
      return effective();
    },
    setOverride(value) {
      override = value;
      apply();
    },
  };
}
