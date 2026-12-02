// The run: every number a single attempt accumulates, and the RISK economy that pays for the
// way it was played. Kept apart from the world so a restart is one call and no stale entity
// survives it.

import { RUN, RISK, WAVE_NAMES, PILOT_STATS } from './config.js';
import { baseMods } from './upgrades.js';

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

export function createRun(best = loadBest()) {
  return {
    score: 0,
    best,
    prevBest: best,
    pot: 0,
    risk: 1,
    riskCap: RISK.max,
    banked: 0,
    lostPot: 0,
    bestRisk: 1,
    lives: RUN.lives,
    wave: 1,
    waveName: WAVE_NAMES[0],
    foesLeft: 0,
    bossActive: false,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    elapsed: 0,
    weapon: 'pulse',
    dashCooldown: PILOT_STATS.dashCooldown,
    lastCause: '',
    lastKillLabel: '',
    grazeFlash: 0,
    scorePop: 0,
    mods: baseMods(),
  };
}

/** A graze: the pilot passed inside the skin of live hostile fire and did not get hit. */
export function graze(run, effects, audio) {
  const step = RISK.grazeStep + run.mods.grazeStepAdd;
  run.risk = Math.min(run.riskCap, run.risk + step);
  run.bestRisk = Math.max(run.bestRisk, run.risk);
  run.grazeFlash = 0.45;
  effects.kick(1.2);
  audio.sfx.chain();
}

/**
 * A kill pays `base x RISK` into the pot and nudges RISK up. Nothing is scored directly:
 * everything a hostile is worth has to survive until it is banked.
 */
export function creditKill(run, base, name, effects, x, y, colour) {
  const paid = Math.round(base * run.risk);
  run.pot += paid;
  run.kills++;
  run.lastKillLabel = `${name} ${base} x RISK ${run.risk} = ${paid.toLocaleString('en-US')}`;
  run.risk = Math.min(run.riskCap, run.risk + RISK.killStep + run.mods.killStepAdd);
  run.bestRisk = Math.max(run.bestRisk, run.risk);
  effects.number(x, y, `+${paid.toLocaleString('en-US')}`, colour, run.risk > 8 ? 'crit' : 'normal');
  return paid;
}

/** Move `share` of the pot into the score. The whole scoring rule converges on this function. */
export function bank(run, share, effects, audio, x, y) {
  if (run.pot <= 0) return 0;
  const moved = Math.floor(run.pot * share);
  if (moved <= 0) return 0;
  run.score += moved;
  run.banked += moved;
  run.pot -= moved;
  if (share >= 1) run.pot = 0;
  run.risk = 1;
  run.scorePop = 1;
  if (effects) {
    effects.number(x, y, `BANKED ${moved.toLocaleString('en-US')}`, '#ffc14d', 'crit');
    effects.ring(x, y, { to: 150, life: 0.5, colour: '#ffc14d', width: 3 });
  }
  if (audio) audio.sfx.pickup();
  if (run.score > run.best) {
    run.best = run.score;
    saveBest(run.best);
  }
  return moved;
}

/** A hit costs the pot (less whatever UNDERWRITING kept) and the whole multiplier. */
export function loseRisk(run, effects, x, y) {
  const kept = Math.floor(run.pot * run.mods.potKeep);
  const lost = run.pot - kept;
  if (lost > 0) {
    run.lostPot += lost;
    effects.number(x, y - 26, `POT −${lost.toLocaleString('en-US')}`, '#ff3b4e', 'crit');
  }
  run.pot = kept;
  run.risk = 1;
}

export function tickRun(run, dt) {
  run.elapsed += dt;
  run.grazeFlash = Math.max(0, run.grazeFlash - dt);
  run.scorePop = Math.max(0, run.scorePop - dt * 3);
  run.riskCap = Math.max(4, RISK.max + run.mods.riskCapAdd);
}
