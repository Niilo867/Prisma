import { dialog, expect, openMenu, test } from './fixtures';

test('Theme Dunkel gilt sofort und auch nach dem Neuladen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openMenu(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(dialog(page, 'Settings')).toBeVisible();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Der Inline-Bootstrap setzt das Theme vor dem ersten Paint.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
});

test('Sound-Schalter wird gespeichert', async ({ page }) => {
  await openMenu(page);
  await page.getByRole('button', { name: 'Settings' }).click();

  const sound = page.getByRole('switch', { name: /Sound/ });
  const before = await sound.getAttribute('aria-checked');
  await sound.click();
  const after = before === 'true' ? 'false' : 'true';
  await expect(sound).toHaveAttribute('aria-checked', after);

  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('switch', { name: /Sound/ })).toHaveAttribute('aria-checked', after);
});

test('Fortschritt zurücksetzen fragt nach und startet wieder bei Level 1', async ({ page }) => {
  await openMenu(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Main menu' }).click();
  await expect(page.getByRole('button', { name: /Continue\s*Level 1/ })).toBeVisible();

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Really reset?' }).click();
  await expect(page.getByRole('button', { name: 'Reset done' })).toBeVisible();

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: /Play\s*Level 1/ })).toBeVisible();
});
