import { expect, test as base, type Locator, type Page } from '@playwright/test';

/**
 * Jede Seite sammelt Laufzeitfehler und Konsolenfehler. Ein Test, der sonst grün
 * wäre, schlägt trotzdem fehl, wenn das Spiel dabei wirft.
 */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await use(errors);
      expect(errors, 'Fehler im Browser').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Schlüssel des Spielstands, siehe STORAGE.key in src/config.ts. */
export const SAVE_KEY = 'prisma.save';

/** Das offene Overlay. Geschlossene sind unsichtbar und zählen nicht als Dialog. */
export function dialog(page: Page, name: string | RegExp): Locator {
  return page.getByRole('dialog', { name });
}

/** Startseite laden und warten, bis das Menü steht. */
export async function openMenu(page: Page): Promise<void> {
  await page.goto('./');
  await expect(dialog(page, 'Startmenü')).toBeVisible();
}

/** Legt einen Spielstand an, bevor das Spiel startet. */
export async function seedSave(page: Page, save: unknown): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      // Nur beim ersten Laden, sonst überschreibt jeder Reload den Fortschritt.
      if (window.sessionStorage.getItem('e2e.seeded') !== null) return;
      window.sessionStorage.setItem('e2e.seeded', '1');
      window.localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(save)] as const,
  );
}
