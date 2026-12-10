import { dialog, expect, openMenu, test } from './fixtures';

test('Nach dem ersten Besuch läuft das Spiel offline', async ({ page, context }, testInfo) => {
  // Der Service Worker ist geräteunabhängig, ein Durchlauf reicht.
  test.skip(testInfo.project.name !== 'desktop', 'nur einmal pro Lauf');

  await openMenu(page);
  // Precache fertig, sobald der Service Worker aktiv ist und die Seite kontrolliert.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(dialog(page, 'Startmenü')).toBeVisible();
  await page.getByRole('button', { name: /Spielen/ }).click();
  await expect(page.locator('.hud__level')).toHaveText('01');
});

test('Manifest ist erreichbar und vollständig', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'nur einmal pro Lauf');

  await openMenu(page);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).not.toBeNull();
  const response = await request.get(new URL(href ?? '', page.url()).href);
  expect(response.ok()).toBe(true);

  const manifest = (await response.json()) as { name?: string; icons?: unknown[] };
  expect(manifest.name).toBe('PRISMA');
  expect(manifest.icons?.length).toBeGreaterThan(0);
});
