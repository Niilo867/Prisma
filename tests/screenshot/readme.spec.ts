import { expect, test, type Page } from '@playwright/test';

/**
 * Bilder für die README: Startmenü, Spielszene, Pause. Dunkles Theme,
 * Handyformat, angehaltene virtuelle Uhr. Die Uhr gibt es nur im Test-Browser;
 * sie macht den Zufall (Seed aus Date.now) fest, jeder Lauf liefert dasselbe Bild.
 */

/** Schlüssel des Spielstands, siehe STORAGE.key in src/config.ts. */
const SAVE_KEY = 'prisma.save';
const START = Date.parse('2026-01-01T12:00:00Z');
/** Zeit für die ersten Frames, damit das Menü steht. */
const BOOT_MS = 500;
/** Ein paar Frames, damit Overlays auf einen neuen Zustand reagieren. */
const FRAME_MS = 50;

const HIGHSCORES = [
  { name: 'Mara', score: 48_250, level: 10 },
  { name: 'Jonas', score: 41_900, level: 9 },
  { name: 'Ele', score: 36_400, level: 9 },
  { name: 'Tarik', score: 27_150, level: 7 },
  { name: 'Lou', score: 21_800, level: 6 },
  { name: 'Finn', score: 14_300, level: 5 },
].map((entry) => ({ ...entry, date: '2026-01-01T12:00:00.000Z' }));

interface Run {
  readonly level: number;
  readonly score: number;
  readonly lives: number;
}

async function open(page: Page, run: Run | null): Promise<void> {
  const save = {
    version: 1,
    settings: { sound: false, volume: 0, reducedMotion: false, theme: 'dark' },
    highscores: HIGHSCORES,
    run,
  };
  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(save)] as const,
  );
  await page.clock.install({ time: START });
  await page.clock.pauseAt(START + BOOT_MS);
  await page.goto('./');
  await page.clock.runFor(BOOT_MS);
  await expect(page.getByRole('dialog', { name: 'Main menu' })).toBeVisible();
}

async function shoot(page: Page, name: string): Promise<void> {
  await page.locator('#app').screenshot({ path: `docs/${name}.png`, animations: 'disabled' });
}

test('Startmenü', async ({ page }) => {
  await open(page, null);
  await shoot(page, 'menu');
});

test('Spielszene', async ({ page }) => {
  // Level 8 zeigt alle drei Härtegrade der Blöcke.
  await open(page, { level: 8, score: 18_450, lives: 3 });
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.clock.runFor(FRAME_MS);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Kurz nach rechts: der Ball trifft das Paddle links der Mitte und fliegt schräg.
  await page.keyboard.press('Space');
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(60);
  await page.keyboard.up('ArrowRight');
  await page.clock.runFor(2_600);
  await shoot(page, 'play');
});

test('Pause', async ({ page }) => {
  // Level 10 hat das dichteste Feld; die Pause liegt halbtransparent darüber.
  await open(page, { level: 10, score: 39_800, lives: 2 });
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.clock.runFor(FRAME_MS);
  await page.keyboard.press('Space');
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(60);
  await page.keyboard.up('ArrowLeft');
  await page.clock.runFor(1_400);
  await page.keyboard.press('Escape');
  await page.clock.runFor(FRAME_MS);
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible();
  await shoot(page, 'pause');
});
