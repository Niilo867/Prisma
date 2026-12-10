import type { Locale } from './i18n';

/** One formatter per language, created on first use. */
const numbers = new Map<Locale, Intl.NumberFormat>();

/** Score with the language's thousands separator: 248,650 or 248.650. */
export function formatScore(value: number, locale: Locale): string {
  let format = numbers.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale === 'de' ? 'de-DE' : 'en-US');
    numbers.set(locale, format);
  }
  return format.format(Math.round(value));
}

/** Minuten:Sekunden wie im Design (1:42). */
export function formatTime(seconds: number): string {
  const total = Math.max(Math.floor(seconds), 0);
  const minutes = Math.floor(total / 60);
  return `${String(minutes)}:${String(total % 60).padStart(2, '0')}`;
}
