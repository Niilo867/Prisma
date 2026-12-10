import { dialog, expect, openMenu, test } from './fixtures';

test('Theme Dunkel gilt sofort und auch nach dem Neuladen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openMenu(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await expect(dialog(page, 'Einstellungen')).toBeVisible();
  await page.getByRole('radio', { name: 'Dunkel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Der Inline-Bootstrap setzt das Theme vor dem ersten Paint.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await expect(page.getByRole('radio', { name: 'Dunkel' })).toHaveAttribute('aria-checked', 'true');
});

test('Sound-Schalter wird gespeichert', async ({ page }) => {
  await openMenu(page);
  await page.getByRole('button', { name: 'Einstellungen' }).click();

  const sound = page.getByRole('switch', { name: /Sound/ });
  const before = await sound.getAttribute('aria-checked');
  await sound.click();
  const after = before === 'true' ? 'false' : 'true';
  await expect(sound).toHaveAttribute('aria-checked', after);

  await page.reload();
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await expect(page.getByRole('switch', { name: /Sound/ })).toHaveAttribute('aria-checked', after);
});

test('Fortschritt zurücksetzen fragt nach und startet wieder bei Level 1', async ({ page }) => {
  await openMenu(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Hauptmenü' }).click();
  await expect(page.getByRole('button', { name: /Weiter\s*Level 1/ })).toBeVisible();

  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await page.getByRole('button', { name: 'Zurücksetzen' }).click();
  await page.getByRole('button', { name: 'Wirklich zurücksetzen?' }).click();
  await expect(page.getByRole('button', { name: 'Zurückgesetzt' })).toBeVisible();

  await page.getByRole('button', { name: 'Zurück', exact: true }).click();
  await expect(page.getByRole('button', { name: /Spielen\s*Level 1/ })).toBeVisible();
});
