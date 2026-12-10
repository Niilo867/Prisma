import { dialog, expect, seedSave, test } from './fixtures';

// Small phone: the narrowest common width the layout has to handle.
test.use({ viewport: { width: 360, height: 740 } });

test('high score names are not cut off on a small phone', async ({ page }) => {
  const names = ['Mara', 'Jonas', 'Philippa'];
  await seedSave(page, {
    version: 1,
    settings: { sound: false, volume: 0.5, reducedMotion: true, theme: 'dark' },
    highscores: names.map((name, index) => ({
      name,
      score: 48_250 - index * 1_000,
      level: 10 - index,
      date: '2026-01-01T12:00:00.000Z',
    })),
    run: null,
  });
  await page.goto('./');
  await expect(dialog(page, 'Main menu')).toBeVisible();
  await page.getByRole('button', { name: /High scores/ }).click();

  const cells = page.locator('.scores__row:not(.scores__row--head) .scores__name');
  await expect(cells).toHaveText(names);
  // An ellipsis only shows when the text is wider than its box.
  const clipped = await cells.evaluateAll(
    (elements) => elements.filter((element) => element.scrollWidth > element.clientWidth).length,
  );
  expect(clipped).toBe(0);

  const header = page.locator('.scores__row--head .scores__name');
  expect(await header.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(false);
});
