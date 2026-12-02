// What hostiles leave behind. Three drops only, each one obviously worth crossing the arena for,
// and each one drawn with its own glyph so it is identified before it is reached.

import { ARENA, LOOT_RULES, PILOT_STATS, TOLERANCE } from './config.js';
import { LOOT, INK } from './palette.js';
import { dist } from './mathx.js';

const KINDS = ['repair', 'shield', 'streak'];

export function createLoot() {
  const drops = [];
  return {
    drops,

    /** Roll a drop where a hostile died. Elites always drop, and drop more. */
    maybeDrop(x, y, rng, count = 1, force = false) {
      for (let i = 0; i < count; i++) {
        if (!force && !rng.chance(LOOT_RULES.dropChance)) continue;
        const a = rng.range(0, Math.PI * 2);
        drops.push({
          kind: rng.pick(KINDS),
          x: x + Math.cos(a) * (i === 0 ? 0 : 26),
          y: y + Math.sin(a) * (i === 0 ? 0 : 26),
          vx: Math.cos(a) * 70,
          vy: Math.sin(a) * 70,
          radius: LOOT_RULES.radius,
          life: LOOT_RULES.life,
          seed: rng.range(0, 9),
        });
      }
    },

    /**
     * Drift, then be pulled in once the pilot is close. Returns the drops collected this frame
     * so the caller can apply them and sound them.
     */
    update(dt, pilot, mods) {
      const taken = [];
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.life -= dt;
        if (d.life <= 0) {
          drops.splice(i, 1);
          continue;
        }
        const reach = dist(d.x, d.y, pilot.x, pilot.y);
        if (reach < PILOT_STATS.magnet) {
          const pull = (1 - reach / PILOT_STATS.magnet) ** 2 * 1400;
          const a = Math.atan2(pilot.y - d.y, pilot.x - d.x);
          d.vx += Math.cos(a) * pull * dt;
          d.vy += Math.sin(a) * pull * dt;
        }
        const k = Math.exp(-2.2 * dt);
        d.vx *= k;
        d.vy *= k;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.x = Math.min(ARENA.right - d.radius, Math.max(ARENA.x + d.radius, d.x));
        d.y = Math.min(ARENA.bottom - d.radius, Math.max(ARENA.y + d.radius, d.y));
        if (reach < pilot.radius + d.radius + 4) {
          taken.push(d);
          drops.splice(i, 1);
        }
      }
      return taken;
    },

    clear() {
      drops.length = 0;
    },
  };
}

/** Apply one collected drop. Returns the line the HUD floats over the pilot. */
export function applyDrop(drop, pilot, run) {
  if (drop.kind === 'repair') {
    const before = pilot.health;
    pilot.health = Math.min(pilot.maxHealth, pilot.health + LOOT_RULES.repairAmount);
    return { text: `+${Math.round(pilot.health - before)} HULL`, colour: LOOT.repair };
  }
  if (drop.kind === 'shield') {
    const before = pilot.shield;
    pilot.shield = Math.min(pilot.maxShield, pilot.shield + LOOT_RULES.shieldAmount);
    return { text: `+${Math.round(pilot.shield - before)} SHIELD`, colour: LOOT.shield };
  }
  run.streak = Math.min(TOLERANCE.streakMax, run.streak + LOOT_RULES.streakSteps);
  return { text: `STREAK +${LOOT_RULES.streakSteps}`, colour: LOOT.streak };
}
