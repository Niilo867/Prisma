import { dialog, expect, seedSave, test } from './fixtures';

/** Wie lange die virtuelle Uhr höchstens vorläuft, bis der Ball verloren ist. */
const MAX_GAME_MS = 120_000;
const CHUNK_MS = 2_000;

test('Game Over mit Highscore-Eintrag', async ({ page }) => {
  // Ein Durchgang mit dem letzten Leben: ein verlorener Ball beendet das Spiel.
  await seedSave(page, {
    version: 1,
    settings: { sound: false, volume: 0.5, reducedMotion: true, theme: 'light' },
    highscores: [],
    run: { level: 1, score: 4200, lives: 1 },
  });
  // Virtuelle Uhr: fester Seed (Date.now) und Spielzeit im Schnelllauf.
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.goto('./');

  await page.getByRole('button', { name: /Continue\s*Level 1/ }).click();
  await expect(page.getByLabel('1 life')).toBeVisible();

  // Ball starten, dann das Paddle an den linken Rand fahren und dort lassen.
  await page.keyboard.press('Space');
  await page.keyboard.down('ArrowLeft');

  const gameOver = dialog(page, 'Game over');
  for (let elapsed = 0; elapsed < MAX_GAME_MS && !(await gameOver.isVisible());) {
    await page.clock.runFor(CHUNK_MS);
    elapsed += CHUNK_MS;
  }
  await page.keyboard.up('ArrowLeft');
  await expect(gameOver).toBeVisible();

  // Erster Eintrag in leerer Liste: Platz 1, Namensfeld hat den Fokus.
  await expect(page.getByText('Rank 1 of 10. Enter your name.')).toBeVisible();
  const name = page.getByLabel(/Name/);
  await expect(name).toBeFocused();
  await name.fill('E2E');
  await page.getByRole('button', { name: 'Save' }).click();

  const table = page.getByRole('table', { name: 'High scores' });
  await expect(table).toBeVisible();
  await expect(table).toContainText('E2E');

  // Nach Game Over gibt es nichts mehr fortzusetzen, der Highscore bleibt.
  await page.reload();
  await expect(dialog(page, 'Main menu')).toBeVisible();
  await expect(page.getByRole('button', { name: /Play\s*Level 1/ })).toBeVisible();
  await page.getByRole('button', { name: /High scores/ }).click();
  await expect(page.getByRole('table', { name: 'High scores' })).toContainText('E2E');
});
