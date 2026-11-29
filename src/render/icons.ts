/**
 * Icons der Design-Übergabe (`icons/*.svg`): 24er-Raster, nur Strich, currentColor.
 * Rechtecke und Kreise sind in Pfade umgeschrieben, damit Canvas (Path2D) und DOM
 * (SVG) dieselbe Quelle nutzen. Die Originale tragen grosse C2PA-Metadaten, die
 * im Bundle nichts verloren haben.
 */
export const ICON_PATHS = {
  'powerup-wide': [
    'M3 12h4',
    'M17 12h4',
    'M6 9 3 12l3 3',
    'm18 9 3 3-3 3',
    'M11 9.5h2a2.5 2.5 0 0 1 0 5h-2a2.5 2.5 0 0 1 0-5z',
  ],
  'powerup-laser': [
    'M12 3v7',
    'M8.5 5.5 12 3l3.5 2.5',
    'M6 13h12a2.5 2.5 0 0 1 0 5H6a2.5 2.5 0 0 1 0-5z',
    'M7.5 18v2.5',
    'M16.5 18v2.5',
  ],
  'powerup-multi': [
    'M4 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    'M14.25 6.5a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 1 0-4.5 0',
    'M10.5 15.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  ],
  'powerup-slow': [
    'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0',
    'M12 7.5V12l3 2',
    'M20.5 12h-2',
  ],
  heart: ['M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7-1.2c0 4.8-7 13.2-7 13.2z'],
  pause: ['M9 5v14', 'M15 5v14'],
  play: ['M8 5.5 18.5 12 8 18.5z'],
  restart: ['M20 12a8 8 0 1 1-2.6-5.9', 'M20 4.5V10h-5.5'],
  home: ['m4 10.5 8-6 8 6V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z', 'M9.5 20.5v-6h5v6'],
  close: ['m6 6 12 12', 'm18 6-12 12'],
  gear: [
    'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    'M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6',
  ],
  trophy: [
    'M7 4h10v5a5 5 0 0 1-10 0z',
    'M7 5.5H4.5V7a3.5 3.5 0 0 0 3 3.46',
    'M17 5.5h2.5V7a3.5 3.5 0 0 1-3 3.46',
    'M12 14v3',
    'M8.5 20h7',
    'M9.5 20c0-1.7 1.1-3 2.5-3s2.5 1.3 2.5 3',
  ],
  'chevron-right': ['m9.5 5.5 6.5 6.5-6.5 6.5'],
} as const satisfies Record<string, readonly string[]>;

export type IconName = keyof typeof ICON_PATHS;

/** Kantenlänge des Icon-Rasters. */
export const ICON_GRID = 24;
