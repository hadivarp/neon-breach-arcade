// Refits: the between-wave choice. Every one of them gives something and takes something, and
// both halves are printed on the card in numbers, because a choice with no cost is not a choice.

import { CONTENT } from './config.js';

/**
 * Each refit states `gain` and `cost` as display strings and applies itself to the run's mods.
 * `tag` groups them so the card can be read at a glance: GUN, HULL, DRIVE or RISK.
 */
export const REFITS = [
  {
    id: 'overclock', name: 'OVERCLOCK', tag: 'GUN',
    gain: 'FIRE RATE +30%', cost: 'DAMAGE −12%',
    apply: (m) => {
      m.fireRateMul *= 1.30;
      m.damageMul *= 0.88;
    },
  },
  {
    id: 'heavy-slugs', name: 'HEAVY SLUGS', tag: 'GUN',
    gain: 'DAMAGE +40%', cost: 'FIRE RATE −18%',
    apply: (m) => {
      m.damageMul *= 1.40;
      m.fireRateMul *= 0.82;
    },
  },
  {
    id: 'split-barrel', name: 'SPLIT BARREL', tag: 'GUN',
    gain: '+1 PROJECTILE', cost: 'DAMAGE −22%',
    apply: (m) => {
      m.extraShots += 1;
      m.damageMul *= 0.78;
    },
  },
  {
    id: 'heavy-core', name: 'HEAVY CORE', tag: 'GUN',
    gain: 'PROJECTILE SIZE +35%, PIERCE +1', cost: 'PROJECTILE SPEED −20%',
    apply: (m) => {
      m.shotSizeMul *= 1.35;
      m.pierceBonus += 1;
      m.shotSpeedMul *= 0.80;
    },
  },
  {
    id: 'plating', name: 'ABLATIVE PLATING', tag: 'HULL',
    gain: 'MAX HULL +35', cost: 'MOVE SPEED −9%',
    apply: (m) => {
      m.maxHealthAdd += 35;
      m.speedMul *= 0.91;
    },
  },
  {
    id: 'weave', name: 'SHIELD WEAVE', tag: 'HULL',
    gain: 'SHIELD REGEN x2.2', cost: 'MAX HULL −15',
    apply: (m) => {
      m.shieldRegenMul *= 2.2;
      m.maxHealthAdd -= 15;
    },
  },
  {
    id: 'phase-drive', name: 'PHASE DRIVE', tag: 'DRIVE',
    gain: 'DASH COOLDOWN −40%', cost: 'MAX SHIELD −20',
    apply: (m) => {
      m.dashCoolMul *= 0.60;
      m.maxShieldAdd -= 20;
    },
  },
  {
    id: 'thrusters', name: 'VECTOR THRUSTERS', tag: 'DRIVE',
    gain: 'MOVE SPEED +16%', cost: 'MAX HULL −12',
    apply: (m) => {
      m.speedMul *= 1.16;
      m.maxHealthAdd -= 12;
    },
  },
  {
    id: 'razor-edge', name: 'RAZOR EDGE', tag: 'RISK',
    gain: 'GRAZE RANGE +60%, GRAZE +2 RISK', cost: 'MAX SHIELD −18',
    apply: (m) => {
      m.grazeRangeMul *= 1.60;
      m.grazeStepAdd += 1;
      m.maxShieldAdd -= 18;
    },
  },
  {
    id: 'loan-shark', name: 'MARGIN CALL', tag: 'RISK',
    gain: 'RISK CLIMBS x2 PER KILL', cost: 'A HIT ALSO COSTS 15 HULL',
    apply: (m) => {
      m.killStepAdd += 1;
      m.hitPenalty += 15;
    },
  },
  {
    id: 'insurance', name: 'UNDERWRITING', tag: 'RISK',
    gain: 'A HIT KEEPS 40% OF THE POT', cost: 'RISK CEILING −8',
    apply: (m) => {
      m.potKeep = Math.max(m.potKeep, 0.4);
      m.riskCapAdd -= 8;
    },
  },
  {
    id: 'crit-array', name: 'CRITICAL ARRAY', tag: 'GUN',
    gain: 'CRIT CHANCE +22% (x2 DAMAGE)', cost: 'MAX HULL −10',
    apply: (m) => {
      m.critChance += 0.22;
      m.maxHealthAdd -= 10;
    },
  },
];

CONTENT.upgrades = REFITS.length;

/** The mods every run starts from. Refits only ever multiply or add into this object. */
export function baseMods() {
  return {
    damageMul: 1,
    fireRateMul: 1,
    shotSizeMul: 1,
    shotSpeedMul: 1,
    extraShots: 0,
    pierceBonus: 0,
    critChance: 0,
    speedMul: 1,
    dashCoolMul: 1,
    shieldRegenMul: 1,
    maxHealthAdd: 0,
    maxShieldAdd: 0,
    grazeRangeMul: 1,
    grazeStepAdd: 0,
    killStepAdd: 0,
    riskCapAdd: 0,
    potKeep: 0,
    hitPenalty: 0,
    boost: 1,
    taken: [],
  };
}

/** Three distinct refits the run has not taken yet, or fewer when the pool runs dry. */
export function offerRefits(mods, rng) {
  const pool = REFITS.filter((r) => !mods.taken.includes(r.id));
  return rng.shuffle(pool.slice()).slice(0, 3);
}

export function applyRefit(refit, mods) {
  refit.apply(mods);
  mods.taken.push(refit.id);
}
