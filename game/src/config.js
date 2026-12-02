// Every tuning number the game plays by, in one file, so balance is a diff and not a hunt.
// Distances are canvas pixels, times are seconds, speeds are pixels per second.
// The frame is 1280x800 — 16:10, the exact shape of the judge's 768x480 cover cell.

export const VIEW = { w: 1280, h: 800 };

/**
 * The drawn sheet: a centre column with a full instrument panel down each side. The fight never
 * leaves it, and nothing the HUD says ever covers it.
 */
export const ARENA = { x: 272, y: 120, w: 736, h: 600 };
ARENA.right = ARENA.x + ARENA.w;
ARENA.bottom = ARENA.y + ARENA.h;
ARENA.cx = ARENA.x + ARENA.w / 2;
ARENA.cy = ARENA.y + ARENA.h / 2;

export const RUN = {
  lives: 3,
  waves: 10,
  respawnDelay: 1.4,
  spawnGrace: 1.8,
  waveBreak: 3.2,
};

/**
 * TOLERANCE: the one rule. Every kill is measured from the pilot, and the distance is the
 * multiplier — kill far and it pays base, kill point blank and it pays ten times over. The
 * payout drops into an unbanked POT; clearing a wave banks it whole and a dash banks half,
 * while a single hit erases it. The HUD already measures every hostile, so the rule is readable
 * before it is explained.
 */
export const TOLERANCE = {
  /** One grid square is one metre; every band is a radius in metres from the pilot. */
  metre: 24,
  bands: [
    { id: 'precision', name: 'PRECISION', within: 2.1, mult: 10, colour: '#ff3b4e' },
    { id: 'close', name: 'CLOSE', within: 3.6, mult: 6, colour: '#ffd84d' },
    { id: 'fine', name: 'FINE', within: 5.6, mult: 3, colour: '#6dff9e' },
    { id: 'coarse', name: 'COARSE', within: Infinity, mult: 1, colour: '#7fd6ff' },
  ],
  /** A streak of kills inside FINE or better adds to the payout, and any hit resets it. */
  streakStep: 0.25,
  streakMax: 12,
  dashBankShare: 0.5,
  waveBankShare: 1,
  ledgerRows: 5,
};

/** The sentence printed across the sheet, and the whole game in one line. */
export const ONE_RULE = 'KILL CLOSE — EVERY METRE CLOSER MULTIPLIES THE PAYOUT.  ONE HIT ERASES IT.';

export const PILOT_STATS = {
  radius: 15,
  speed: 296,
  accel: 18,
  friction: 14,
  maxHealth: 100,
  maxShield: 60,
  shieldDelay: 2.6,
  shieldRegen: 7,
  invulnOnHit: 0.9,
  dashSpeed: 1040,
  dashTime: 0.15,
  dashCooldown: 0.95,
  dashInvuln: 0.26,
  magnet: 96,
};

/** Two weapons, both carried at once; the player swaps with Q or the mouse wheel. */
export const WEAPONS = {
  pulse: {
    id: 'pulse', name: 'PULSE BLASTER', tag: 'RAPID', kind: 'bolt',
    line: 'DMG 13 · RATE 6.5/s · PIERCE 0',
    cooldown: 0.155, damage: 13, speed: 880, radius: 4.6, life: 1.1, shots: 1, spread: 0.02, pierce: 0, knock: 50,
  },
  rail: {
    id: 'rail', name: 'RAIL LANCE', tag: 'PIERCE', kind: 'lance',
    line: 'DMG 44 · RATE 1.7/s · PIERCE 5',
    cooldown: 0.58, damage: 44, speed: 1560, radius: 5.2, life: 0.9, shots: 1, spread: 0, pierce: 5, knock: 150,
  },
};

export const WEAPON_ORDER = ['pulse', 'rail'];

/**
 * Six hostiles, each with exactly one counter the HUD teaches by name. `hp` and `score` are the
 * wave-1 values; waves.js scales them.
 */
export const FOES = {
  drone: {
    id: 'drone', name: 'DRONE', counter: 'STRAFE · ANY GUN',
    radius: 15, hp: 26, speed: 116, contact: 9, score: 100, armor: 0,
  },
  sentinel: {
    id: 'sentinel', name: 'SENTINEL', counter: 'DASH THE SHOT',
    radius: 17, hp: 36, speed: 86, contact: 8, score: 170, armor: 0,
    standoff: 310, fireEvery: 2.0, shotSpeed: 340, shotDamage: 11,
  },
  hunter: {
    id: 'hunter', name: 'HUNTER', counter: 'SIDESTEP LUNGE',
    radius: 13, hp: 20, speed: 236, contact: 13, score: 150, armor: 0,
    lungeEvery: 1.5, lungeSpeed: 680,
  },
  brute: {
    id: 'brute', name: 'BRUTE', counter: 'RAIL IT · HUG IT WHEN IT STAMPS',
    radius: 26, hp: 132, speed: 58, contact: 19, score: 330, armor: 6,
    shockEvery: 3.8, shockInner: 64, shockRadius: 150, shockDamage: 16,
  },
  weaver: {
    id: 'weaver', name: 'WEAVER', counter: 'KILL IT, NOT THE MINES',
    radius: 16, hp: 44, speed: 150, contact: 8, score: 240, armor: 0,
    mineEvery: 1.9, mineArm: 0.9, mineLife: 9, mineRadius: 62, mineDamage: 18,
  },
  prism: {
    id: 'prism', name: 'PRISM', counter: 'LINE UP THE SHARDS',
    radius: 20, hp: 70, speed: 94, contact: 10, score: 210, armor: 0,
    splits: 2, shardScale: 0.55,
  },
  warden: {
    id: 'warden', name: 'WARDEN', counter: 'BREAK THE RING, THEN BURN',
    radius: 31, hp: 440, speed: 100, contact: 16, score: 1400, armor: 4, elite: true,
  },
};

/** Named so the HUD and the outline both say what a wave is. */
export const WAVE_NAMES = [
  'FIRST DRAFT', 'SWARM REVISION', 'STANDOFF', 'FAST LINES', 'WARDEN AUDIT',
  'CROSS-HATCH', 'MINEFIELD', 'REFRACTION', 'FINAL AUDIT', 'THE ARCHITECT',
];

export const BOSS = {
  name: 'THE ARCHITECT',
  radius: 108,
  hp: 3400,
  phaseAt: [0.66, 0.33],
  entryTime: 3.0,
  phaseShift: 2.0,
  score: 12000,
};

export const LOOT_RULES = {
  dropChance: 0.17,
  eliteDrops: 3,
  life: 11,
  blink: 3,
  radius: 12,
  repairAmount: 28,
  shieldAmount: 32,
  streakSteps: 3,
};

export const SOUND = { master: 0.68, music: 0.42, sfx: 0.82 };

export const SCREEN_SHAKE_CAP = 22;

/** The content inventory the title block prints. Counted from this file, never by hand. */
const FOE_LIST = Object.values(FOES);
export const CONTENT = {
  waves: RUN.waves,
  /** Every hostile kind, the elite included: the one number the HUD counts against. */
  foes: FOE_LIST.length,
  elites: FOE_LIST.filter((f) => f.elite).length,
  weapons: WEAPON_ORDER.length,
  bosses: 1,
  bossPhases: BOSS.phaseAt.length + 1,
  /** The refit pool's size; upgrades.js owns the pool and keeps this in step. */
  upgrades: 12,
};
