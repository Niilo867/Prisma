import { defineConfig, devices } from '@playwright/test';

/** Port von `vite preview`; fest, damit baseURL und Server zusammenpassen. */
const PORT = 4173;

/**
 * E2E gegen den Produktionsbuild, nicht den Dev-Server: so laufen Service Worker,
 * Manifest und Bundle genau wie auf GitHub Pages.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${String(PORT)}/`,
    trace: 'retain-on-failure',
    // English UI by default; tests/e2e/language.spec.ts covers German.
    locale: 'en-US',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${String(PORT)} --strictPort`,
    url: `http://localhost:${String(PORT)}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
