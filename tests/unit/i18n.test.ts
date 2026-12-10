import { describe, expect, it } from 'vitest';
import { formatScore } from '../../src/ui/format';
import { DEFAULT_LOCALE, resolveLocale, stringsFor } from '../../src/ui/i18n';

describe('resolveLocale', () => {
  it('an explicit setting wins over the browser', () => {
    expect(resolveLocale('de', ['en-US'])).toBe('de');
    expect(resolveLocale('en', ['de-DE'])).toBe('en');
  });

  it('system takes the first browser language the game speaks', () => {
    expect(resolveLocale('system', ['de-AT', 'en'])).toBe('de');
    expect(resolveLocale('system', ['fr-FR', 'en-GB', 'de'])).toBe('en');
    expect(resolveLocale('system', ['fr-FR', 'DE'])).toBe('de');
  });

  it('falls back to English', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(resolveLocale('system', [])).toBe('en');
    expect(resolveLocale('system', ['fr', 'ja'])).toBe('en');
  });
});

describe('strings', () => {
  it('each table knows its own language', () => {
    expect(stringsFor('en').locale).toBe('en');
    expect(stringsFor('de').locale).toBe('de');
  });

  it('English counts lives in singular and plural', () => {
    const hud = stringsFor('en').hud;
    expect(hud.livesLabel(1)).toBe('1 life');
    expect(hud.livesLabel(3)).toBe('3 lives');
    expect(hud.status(2, 1)).toBe('Level 2, 1 life');
  });

  it('German keeps the original wording', () => {
    const de = stringsFor('de');
    expect(de.menu.label).toBe('Startmenü');
    expect(de.hud.livesLabel(1)).toBe('1 Leben');
    expect(de.gameOver.rankEnter(1, 10)).toBe('Platz 1 von 10. Trag dich ein.');
  });
});

describe('formatScore', () => {
  it('uses the thousands separator of the language', () => {
    expect(formatScore(248650, 'en')).toBe('248,650');
    expect(formatScore(248650, 'de')).toBe('248.650');
    expect(formatScore(1118400.4, 'de')).toBe('1.118.400');
    expect(formatScore(0, 'en')).toBe('0');
  });
});
