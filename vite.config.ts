// vitest/config re-exportiert Vites defineConfig inklusive test-Typen.
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/** Hintergrund des Spiels im Dunkelmodus (--color-neutral-900), auch Splash-Farbe. */
const SPLASH = '#202124';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    cssTarget: 'safari16',
    // Ein Bundle, kein Code-Splitting: das Spiel ist ein einziger Screen.
    modulePreload: { polyfill: false },
    reportCompressedSize: true,
  },
  plugins: [
    VitePWA({
      // Neue Versionen laden still beim nächsten Start; ein Update-Dialog mitten im
      // Level wäre störender als eine Runde mit der alten Version.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'icon-180.png'],
      manifest: {
        name: 'PRISMA',
        short_name: 'PRISMA',
        description: 'Breakout in the browser. Playable offline.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: SPLASH,
        theme_color: SPLASH,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'app-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // Alles, was das Spiel braucht, liegt im Precache: offline ab dem ersten Besuch.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
