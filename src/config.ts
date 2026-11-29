/**
 * PRISMA - zentrale Konfiguration.
 *
 * Einzige Quelle fuer Zahlenwerte. Kein anderes Modul definiert Konstanten,
 * die das Spielgefuehl oder die Darstellung betreffen (siehe CLAUDE.md).
 * Alle Laengen sind logische Pixel, alle Zeiten Sekunden, alle
 * Geschwindigkeiten logische Pixel pro Sekunde.
 */

/** Feste logische Auflaesung des Spielfelds. Das Canvas wird per CSS skaliert. */
export const FIELD = {
  width: 600,
  height: 800,
  /** Obergrenze fuer devicePixelRatio, damit Mobile-GPUs nicht einbrechen. */
  maxPixelRatio: 2,
} as const;

/** Physik laeuft mit festem Zeitschritt, Rendering per requestAnimationFrame. */
export const LOOP = {
  physicsHz: 120,
  /** Mehr als das pro Frame wird verworfen, statt aufzuholen (Tab war inaktiv). */
  maxFrameTime: 0.25,
} as const;

export const PADDLE = {
  width: 100,
  widthWide: 150,
  height: 14,
  y: 740,
  radius: 7,
  /** Tastatursteuerung; Touch setzt die Position direkt. */
  keyboardSpeed: 620,
  /** Uebergang normal <-> breit, entspricht --duration-transition. */
  resizeDuration: 0.3,
} as const;

export const BALL = {
  radius: 8,
  startSpeed: 420,
  /** Faktor pro Level. Level 10 liegt damit bei rund 598 px/s. */
  speedPerLevel: 1.04,
  /** Harte Obergrenze, auch fuer kuenftiges Balancing und nach Slow Motion. */
  maxSpeed: 720,
  /** Maximaler Abprallwinkel zur Senkrechten, in Radiant (60 Grad). */
  maxBounceAngle: Math.PI / 3,
  /** Startposition relativ zum Paddle. */
  startOffsetY: 12,
  trailSegments: 6,
  trailSpacing: 6,
  /** Opazität des ersten Trail-Segments, das letzte läuft gegen 0 (Motion-Spec). */
  trailOpacity: 0.22,
  /** Skalierung des letzten Trail-Segments. */
  trailMinScale: 0.4,
  /** Mehr Baelle als das entstehen durch Multiball nicht. */
  maxCount: 8,
} as const;

export const BRICK = {
  width: 51,
  height: 20,
  gap: 6,
  margin: 18,
  cols: 10,
  maxRows: 10,
  radius: 4,
  /** Erste Blockreihe beginnt hier, darunter bleibt Platz fuer das Spielfeld. */
  top: 90,
  minHp: 1,
  maxHp: 3,
  hitFlashDuration: 0.15,
  /** Deckkraft des weissen Treffer-Flashs zu Beginn. */
  hitFlashOpacity: 0.85,
  destroyDuration: 0.3,
  /** Zerstörung: Block wächst auf diesen Faktor und blendet aus. */
  destroyScale: 1.18,
} as const;

export const SCORING = {
  /** Punkte beim Zerstoeren, nach urspruenglicher HP-Stufe (Design-Tokens). */
  pointsByHp: { 1: 50, 2: 100, 3: 150 } as const,
  /** Globaler Multiplikator, steigt pro zerstoertem Block ohne Paddle-Kontakt. */
  comboMin: 1,
  comboMax: 5,
  /** Extraleben bei vollen Leben wird zu Punkten. */
  extraLifeAtMaxPoints: 500,
} as const;

export const LIVES = {
  start: 3,
  max: 5,
} as const;

export const POWERUP = {
  /** Wahrscheinlichkeit pro zerstoertem Block. */
  dropChance: 0.12,
  fallSpeed: 140,
  capsuleWidth: 40,
  capsuleHeight: 24,
  /** Gewichte fuer die Auswahl; Extraleben ist absichtlich selten. */
  weights: { wide: 25, multi: 22, laser: 22, slow: 21, life: 10 } as const,
  /** Gleiche zeitbasierte Power-ups verlaengern, statt zu stapeln. */
  durations: { wide: 12, laser: 8, slow: 10 } as const,
  /** Multiball: zwei zusaetzliche Baelle, um diesen Winkel versetzt (Radiant). */
  multiSpread: (25 * Math.PI) / 180,
  /** Slow Motion: Faktor auf die Ballgeschwindigkeit, mit weichem Uebergang. */
  slowFactor: 0.65,
  slowRamp: 0.3,
} as const;

export const LASER = {
  /** Schuesse pro Salve. */
  shotsPerSalvo: 2,
  speed: 700,
  cooldown: 0.35,
  width: 3,
  height: 12,
  /** Aufsatz auf dem Paddle. */
  muzzleWidth: 8,
  muzzleHeight: 10,
  /** Feuert automatisch, solange der Laser aktiv ist: Tap bewegt nur. */
  autoFire: true,
} as const;

export const PARTICLES = {
  countPerBrick: 12,
  minSize: 2,
  maxSize: 5,
  minLifetime: 0.28,
  maxLifetime: 0.42,
  minSpeed: 60,
  maxSpeed: 220,
  /** Streuung, gewichtet zur Aufprallrichtung (Radiant, 60 Grad). */
  spread: Math.PI / 3,
  /** Anteil der Partikel im Kegel um die Aufprallrichtung; der Rest streut 360 Grad. */
  directedShare: 0.5,
  /** Anteil in der hellen 300er Stufe der Blockfarbe. */
  lightShare: 0.4,
  cornerRadius: 1,
  gravity: 480,
  /** Ausblenden ueber die letzten 40 Prozent der Lebensdauer. */
  fadeFraction: 0.4,
  maxConcurrent: 240,
} as const;

/** Darstellung der Kapseln und Laser-Aufsätze (Motion-Spec, Design-Tokens). */
export const CAPSULE_LOOK = {
  /** Halo um die Kapsel: Breite und Deckkraft. */
  haloWidth: 3,
  haloOpacity: 0.2,
  /** Puls: Deckkraft schwingt zwischen 1 und diesem Wert, volle Periode in Sekunden. */
  pulseMinOpacity: 0.7,
  pulsePeriod: 2.4,
  iconSize: 16,
  /** Icon-Strich auf dem 24er-Raster der Icons. */
  iconStroke: 2.25,
  muzzleRadius: 2,
  /** Laser-Aufsatz blendet ein: Startwerte für Deckkraft und Höhe. */
  muzzleFadeIn: 0.15,
  muzzleStartScaleY: 0.6,
} as const;

/** Bewegungskurve, entspricht --ease in tokens.css: cubic-bezier(0.2, 0, 0, 1). */
export const EASE = { x1: 0.2, y1: 0, x2: 0, y2: 1 } as const;

export const HUD = {
  /** Countdown-Ring blinkt unter dieser Restzeit (Design-Tokens: warnUnder 3 s). */
  ringWarnUnder: 3,
  /** Score läuft in dieser Zeit zum neuen Wert hoch, entspricht --duration-transition. */
  scoreCountDuration: 0.3,
} as const;

export const LEVELS = {
  count: 10,
  first: 1,
} as const;

export const AUDIO = {
  defaultVolume: 0.6,
  defaultMuted: false,
  /** Lautstärke bei Regler 100: Luft nach oben, damit Akkorde nicht übersteuern. */
  masterGain: 0.5,
  /** Anschlag und Ausklang jedes Tons, gegen Knacken an den Kanten. */
  attack: 0.005,
  /** Combo hebt den Zerstörungston um so viele Halbtöne pro Stufe. */
  comboSemitones: 2,
  /** Mehr gleichartige Töne als das pro Frame klingen nur nach Rauschen. */
  maxCuesPerFrame: 6,
  /** Zielpegel des Ausklangs; exponentielle Rampen dürfen nicht bei 0 enden. */
  silence: 0.0001,
} as const;

/**
 * Klangrezepte: Wellenform, Start- und Endfrequenz (Hz), Dauer (s), Pegel (0 bis 1).
 * Mehrere Noten in `notes` spielen nacheinander im Abstand `step`.
 */
export const SOUNDS = {
  paddle: { wave: 'square', from: 330, to: 300, duration: 0.07, gain: 0.22 },
  wall: { wave: 'triangle', from: 220, to: 200, duration: 0.05, gain: 0.18 },
  brickHit: { wave: 'square', from: 520, to: 480, duration: 0.06, gain: 0.18 },
  brickBreak: { wave: 'triangle', from: 660, to: 990, duration: 0.09, gain: 0.26 },
  laser: { wave: 'sawtooth', from: 1400, to: 500, duration: 0.08, gain: 0.08 },
  powerUp: { wave: 'triangle', notes: [523, 659, 784], step: 0.06, duration: 0.09, gain: 0.24 },
  extraLife: {
    wave: 'triangle',
    notes: [523, 659, 784, 1047],
    step: 0.07,
    duration: 0.12,
    gain: 0.26,
  },
  powerDown: { wave: 'triangle', from: 600, to: 300, duration: 0.18, gain: 0.14 },
  lifeLost: { wave: 'sawtooth', from: 330, to: 80, duration: 0.45, gain: 0.2 },
  levelClear: {
    wave: 'square',
    notes: [523, 659, 784, 1047, 784, 1047],
    step: 0.09,
    duration: 0.12,
    gain: 0.16,
  },
  gameOver: {
    wave: 'triangle',
    notes: [392, 330, 262, 196],
    step: 0.18,
    duration: 0.24,
    gain: 0.24,
  },
} as const;

export const STORAGE = {
  key: 'prisma.save',
  /** Wird bei Formataenderungen erhoeht; save.ts migriert dann. */
  version: 1,
  /** Design 6.7 zeigt die Top 10 (DECISIONS.md). */
  highscoreCount: 10,
  nameMaxLength: 12,
} as const;

/** Breite des Blockrasters, muss exakt in das Feld passen. */
export const GRID_WIDTH =
  BRICK.cols * BRICK.width + (BRICK.cols - 1) * BRICK.gap + 2 * BRICK.margin;
