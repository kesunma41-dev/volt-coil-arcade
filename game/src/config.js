// Core Cabinet Balance & Geometry Constants: 1280x800 16:10 canvas, octagonal capacitor bounds,
// 375px/s direct thrust, 840px/s Ion Bolts, x1.0-x16.0 Graze risk curve, and 3 power-up classes.
export const SCREEN_WIDTH = 1280;
export const SCREEN_HEIGHT = 800;

export const ARENA_BOUNDS = {
  left: 44,
  right: 1236,
  top: 90,
  bottom: 734,
  centerX: 640,
  centerY: 412,
  cornerCut: 46,
};

export const PALETTE = {
  bgDeep: '#060913',
  bgPanel: '#0b1224',
  bgHeader: '#091022',
  gridLine: 'rgba(38, 78, 136, 0.24)',
  arenaBorder: '#28568f',
  arenaGlow: '#00f0ff',
  playerCyan: '#00f0ff',
  playerCore: '#e8ffff',
  arcElectric: '#5ef6ff',
  goldScore: '#ffc83b',
  goldBright: '#ffe680',
  threatRed: '#ff2e55',
  threatOrange: '#ff7b29',
  eliteViolet: '#c95bff',
  shieldGreen: '#2dff88',
  textPrimary: '#eef8ff',
  textMuted: '#89a7cc',
};

export const PLAYER_CONFIG = {
  startLives: 3,
  maxLives: 5,
  startCredits: 3,
  hullRadius: 12,
  grazeRadius: 58,
  pointBlankRadius: 155,
  moveSpeed: 375,
  fireCooldown: 0.105,
  boltSpeed: 840,
  dashDistance: 215,
  dashCooldown: 1.35,
  dashInvulnTime: 0.24,
  arcCoilLifetime: 1.35,
  respawnInvulnTime: 2.1,
  extraLifeMilestones: [20000, 55000, 110000],
};

export const RISK_SCORING = {
  minMultiplier: 1.0,
  maxMultiplier: 16.0,
  grazeGain: 0.45,
  killGain: 0.25,
  pointBlankBonusGain: 0.55,
  arcSeverBonusGain: 0.65,
  decayDelay: 2.8,
  decayPerSecond: 0.85,
  grazeFlatPoints: 35,
  novaMaxCharge: 100,
  novaGrazeCharge: 9,
  novaKillCharge: 5,
};

export const POWERUP_TYPES = {
  TWIN_COIL: {
    id: 'TWIN_COIL',
    label: 'TRIPLE COIL',
    shortTag: '3X BOLT',
    color: '#00f0ff',
    duration: 10.5,
  },
  OVERCLOCK: {
    id: 'OVERCLOCK',
    label: 'OVERCLOCK',
    shortTag: 'FAST DASH',
    color: '#ffc83b',
    duration: 9.5,
  },
  AEGIS_SHIELD: {
    id: 'AEGIS_SHIELD',
    label: 'AEGIS BARRIER',
    shortTag: 'SHIELD',
    color: '#2dff88',
    duration: 0,
  },
};

export const DEFAULT_HIGH_SCORES = [
  { tag: 'VEX', score: 34500, wave: 6 },
  { tag: 'KAI', score: 24200, wave: 5 },
  { tag: 'NYX', score: 16800, wave: 4 },
  { tag: 'SOL', score: 10400, wave: 3 },
  { tag: 'ARC', score: 5600, wave: 2 },
];
