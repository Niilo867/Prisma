import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * Erzeugt die Bilder für die README (`npm run screenshot`). Eigene Konfiguration,
 * damit die normale E2E-Suite die Bilder nicht bei jedem Lauf neu schreibt.
 */
export default defineConfig({
  ...base,
  testDir: 'tests/screenshot',
  fullyParallel: false,
  retries: 0,
  projects: [
    {
      name: 'screenshot',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 620 },
        deviceScaleFactor: 2,
      },
    },
  ],
});
