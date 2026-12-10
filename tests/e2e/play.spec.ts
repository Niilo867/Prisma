import { dialog, expect, openMenu, test } from './fixtures';

test('Startmenü erscheint mit Spielfeld und HUD', async ({ page }) => {
  await openMenu(page);

  await expect(page.getByRole('heading', { name: 'PRISMA' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Play/ })).toBeFocused();
  await expect(page.getByLabel('Playfield')).toBeVisible();
});

test('Spiel starten, pausieren, fortsetzen und zurück ins Menü', async ({ page }) => {
  await openMenu(page);
  await page.getByRole('button', { name: /Play/ }).click();

  // Im Spiel ist kein Overlay offen, das HUD zeigt den Start.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.hud__level')).toHaveText('01');
  await expect(page.getByLabel('3 lives')).toBeVisible();

  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await expect(dialog(page, 'Pause')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();

  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Der Pause-Knopf im HUD ist der Weg auf dem Handy.
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(dialog(page, 'Pause')).toBeVisible();

  await page.getByRole('button', { name: 'Main menu' }).click();
  await expect(dialog(page, 'Main menu')).toBeVisible();
  // Der laufende Durchgang wird angeboten.
  await expect(page.getByRole('button', { name: /Continue\s*Level 1/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /New game/ })).toBeVisible();
});

test('Fortschritt übersteht ein Neuladen', async ({ page }) => {
  await openMenu(page);
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.reload();
  await expect(dialog(page, 'Main menu')).toBeVisible();
  await page.getByRole('button', { name: /Continue\s*Level 1/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.hud__level')).toHaveText('01');
});

test('Spielfeld passt ohne Scrollen in den Viewport', async ({ page }) => {
  await openMenu(page);

  const box = await page.getByLabel('Playfield').boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (!box || !viewport) return;

  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
  // Feste logische Auflösung 600 × 800: das Seitenverhältnis bleibt.
  expect(box.width / box.height).toBeCloseTo(600 / 800, 2);

  const scrolls = await page.evaluate(
    () =>
      document.documentElement.scrollWidth > window.innerWidth ||
      document.documentElement.scrollHeight > window.innerHeight,
  );
  expect(scrolls).toBe(false);
});
