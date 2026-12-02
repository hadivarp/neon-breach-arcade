// The run: every number a single attempt accumulates, and the TOLERANCE economy that pays for
// how close it was played. Kept apart from the world so a restart is one call and no stale
// entity survives it.

import { RUN, TOLERANCE, WAVE_NAMES, PILOT_STATS, FOES } from './config.js';
import { baseMods } from './upgrades.js';
import { dist } from './mathx.js';

const BEST_KEY = 'neon-breach-best-v1';

/** localStorage is a convenience here, never a requirement: a blocked store just means no best. */
export function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(value)));
  } catch {
    // A private window or a blocked store: the run still counts, it just is not remembered.
  }
}

/** Pixels to the metres the sheet is dimensioned in. */
export const metres = (pixels) => pixels / TOLERANCE.metre;

/** Which tolerance band a kill at `m` metres falls in. The last band catches everything. */
export function bandFor(m, mods) {
  const slack = mods ? mods.toleranceAdd : 0;
  for (const band of TOLERANCE.bands) {
    if (m <= band.within + slack) return band;
  }
  return TOLERANCE.bands[TOLERANCE.bands.length - 1];
}

export function createRun(best = loadBest()) {
  return {
    score: 0,
    best,
    prevBest: best,
    pot: 0,
    streak: 0,
    bestMult: 1,
    lastBand: null,
    banked: 0,
    lostPot: 0,
    lives: RUN.lives,
    wave: 1,
    waveName: WAVE_NAMES[0],
    foesLeft: 0,
    bossActive: false,
    kills: 0,
    closeKills: 0,
    shotsFired: 0,
    shotsHit: 0,
    elapsed: 0,
    weapon: 'pulse',
    dashCooldown: PILOT_STATS.dashCooldown,
    lastCause: '',
    /** The last few payouts, newest first: the ledger the HUD prints. */
    ledger: [],
    /** Every life lost, newest first: what the WHY YOU DIED panel reads. */
    deaths: [],
    kindsMet: 0,
    kindsTotal: Object.keys(FOES).length,
    scorePop: 0,
    bandFlash: 0,
    mods: baseMods(),
  };
}

function note(run, text, value, colour) {
  run.ledger.unshift({ text, value, colour });
  if (run.ledger.length > TOLERANCE.ledgerRows) run.ledger.length = TOLERANCE.ledgerRows;
}

/**
 * A kill is measured from the pilot and paid at its band's multiplier, plus whatever the
 * current close-kill streak adds. Nothing is scored directly: it all has to be banked.
 */
export function creditKill(run, foe, pilot, effects) {
  const m = metres(dist(foe.x, foe.y, pilot.x, pilot.y));
  const band = bandFor(m, run.mods);
  const streakBonus = 1 + run.streak * TOLERANCE.streakStep * run.mods.streakMul;
  const mult = band.mult * streakBonus;
  const paid = Math.round(foe.score * mult);
  run.pot += paid;
  run.kills++;
  run.lastBand = { ...band, m, mult, at: run.elapsed };
  run.bandFlash = 0.5;
  run.bestMult = Math.max(run.bestMult, mult);
  if (band.mult > 1) {
    run.closeKills++;
    run.streak = Math.min(TOLERANCE.streakMax, run.streak + 1);
  } else {
    run.streak = 0;
  }
  const streakText = streakBonus > 1 ? ` \u00d7${streakBonus.toFixed(2).replace(/0$/, '')}` : '';
  note(run, `${foe.name} ${m.toFixed(1)}m ${band.name} \u00d7${band.mult}${streakText}`, `+${paid.toLocaleString('en-US')}`, band.colour);
  effects.number(foe.x, foe.y, `${band.mult > 1 ? band.name + ' ' : ''}+${paid.toLocaleString('en-US')}`, band.colour, band.mult >= 6 ? 'crit' : 'normal');
  return paid;
}

/** Move `share` of the pot into the score. The whole rule converges on this function. */
export function bank(run, share, effects, audio, x, y, reason) {
  if (run.pot <= 0) return 0;
  const moved = Math.floor(run.pot * share);
  if (moved <= 0) return 0;
  run.score += moved;
  run.banked += moved;
  run.pot -= moved;
  if (share >= 1) run.pot = 0;
  run.scorePop = 1;
  note(run, reason ?? 'BANKED', `+${moved.toLocaleString('en-US')}`, '#ffd84d');
  if (effects) {
    effects.number(x, y, `BANKED ${moved.toLocaleString('en-US')}`, '#ffd84d', 'crit');
    effects.ring(x, y, { to: 150, life: 0.5, colour: '#ffd84d', width: 3 });
  }
  if (audio) audio.sfx.pickup();
  if (run.score > run.best) {
    run.best = run.score;
    saveBest(run.best);
  }
  return moved;
}

/** A hit erases the pot (less whatever UNDERWRITING keeps) and the close-kill streak. */
export function losePot(run, effects, x, y) {
  const kept = Math.floor(run.pot * run.mods.potKeep);
  const lost = run.pot - kept;
  if (lost > 0) {
    run.lostPot += lost;
    note(run, 'POT ERASED BY A HIT', `-${lost.toLocaleString('en-US')}`, '#ff3b4e');
    effects.number(x, y - 26, `POT −${lost.toLocaleString('en-US')}`, '#ff3b4e', 'crit');
  }
  run.pot = kept;
  run.streak = 0;
}

/** Record a lost life, so WHY YOU DIED can say what keeps killing this pilot. */
export function recordDeath(run, cause) {
  run.lastCause = `${cause} · wave ${run.wave}`;
  run.deaths.unshift({ cause: cause.toUpperCase(), wave: run.wave, at: run.elapsed });
  if (run.deaths.length > 3) run.deaths.length = 3;
}

export function tickRun(run, dt) {
  run.elapsed += dt;
  run.scorePop = Math.max(0, run.scorePop - dt * 3);
  run.bandFlash = Math.max(0, run.bandFlash - dt);
}
