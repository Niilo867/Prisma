// vitest/config re-exportiert Vites defineConfig inklusive test-Typen.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    cssTarget: 'safari16',
    // Ein Bundle, kein Code-Splitting: das Spiel ist ein einziger Screen.
    modulePreload: { polyfill: false },
    reportCompressedSize: true,
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
