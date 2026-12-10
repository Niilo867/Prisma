import { dialog, expect, seedSave, test } from './fixtures';

test.describe('German browser', () => {
  test.use({ locale: 'de-DE' });

  test('shows the German interface', async ({ page }) => {
    await page.goto('./');
    await expect(dialog(page, 'Startmenü')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.getByRole('button', { name: /Spielen\s*Level 1/ })).toBeVisible();
    await expect(page.getByLabel('Spielfeld')).toBeVisible();
  });

  test('switching to English applies at once and survives a reload', async ({ page }) => {
    await seedSave(page, {
      version: 1,
      settings: { sound: false, volume: 0.5, reducedMotion: true, theme: 'light' },
      highscores: [{ name: 'Mara', score: 48_250, level: 10, date: '2026-01-01T12:00:00Z' }],
      run: null,
    });
    await page.goto('./');
    // German thousands separator in the menu.
    await expect(page.getByRole('button', { name: /Highscores\s*48\.250/ })).toBeVisible();

    await page.getByRole('button', { name: 'Einstellungen' }).click();
    await page.getByRole('radio', { name: 'English' }).click();

    // The open page redraws in English, the document language follows.
    await expect(dialog(page, 'Settings')).toBeVisible();
    await expect(page.getByRole('radio', { name: 'English' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('button', { name: /High scores\s*48,250/ })).toBeVisible();

    await page.reload();
    await expect(dialog(page, 'Main menu')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test('an unsupported browser language falls back to English', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR' });
  const page = await context.newPage();
  await page.goto('./');
  await expect(dialog(page, 'Main menu')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await context.close();
});
