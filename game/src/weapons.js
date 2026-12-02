// The four weapons, the shared projectile pool and the arc's chain search.
// Player shots and hostile shots live in one pool with a `hostile` flag, so one update and one
// wall test serve both.

import { ARENA, WEAPONS } from './config.js';
import { SHOT } from './palette.js';
import { TAU, dist2 } from './mathx.js';

const MAX_SHOTS = 620;

export function createArsenal() {
  const shots = new Array(MAX_SHOTS);
  for (let i = 0; i < MAX_SHOTS; i++) {
    shots[i] = { live: false, x: 0, y: 0, vx: 0, vy: 0, radius: 4, damage: 0, life: 0, maxLife: 1, kind: 'bolt', colour: SHOT.pulse, hostile: false, pierce: 0, hits: null, chains: 0, chainRange: 0, chainFalloff: 1, knock: 0, crit: false, spin: 0 };
  }
  // Lightning segments the arc leaves behind; purely visual and gone within a sixth of a second.
  const arcs = [];
  let cursor = 0;

  function take() {
    for (let i = 0; i < MAX_SHOTS; i++) {
      const s = shots[(cursor + i) % MAX_SHOTS];
      if (!s.live) {
        cursor = (cursor + i + 1) % MAX_SHOTS;
        return s;
      }
    }
    return null;
  }

  function spawn(opts) {
    const s = take();
    if (!s) return null;
    s.live = true;
    s.x = opts.x;
    s.y = opts.y;
    s.vx = opts.vx;
    s.vy = opts.vy;
    s.radius = opts.radius;
    s.damage = opts.damage;
    s.maxLife = opts.life;
    s.life = opts.life;
    s.kind = opts.kind ?? 'bolt';
    s.colour = opts.colour ?? SHOT.pulse;
    s.hostile = opts.hostile ?? false;
    s.pierce = opts.pierce ?? 0;
    s.chains = opts.chains ?? 0;
    s.chainRange = opts.chainRange ?? 0;
    s.chainFalloff = opts.chainFalloff ?? 1;
    s.knock = opts.knock ?? 0;
    s.crit = opts.crit ?? false;
    if (s.pierce > 0 || s.chains > 0) s.hits = new Set();
    else s.hits = null;
    return s;
  }

  return {
    shots,
    arcs,
    spawn,

    /**
     * Fire the pilot's current weapon if its cooldown is clear.
     * Returns true when a shot left the barrel, so the caller can flash and sound it.
     */
    fire(pilot, weaponId, mods, rng, particles, effects, audio) {
      if (pilot.fireCool > 0 || !pilot.alive) return false;
      const spec = WEAPONS[weaponId];
      pilot.fireCool = spec.cooldown / mods.fireRateMul;

      const count = spec.shots + (spec.shots > 1 ? mods.extraShots * 2 : mods.extraShots);
      const spread = spec.spread * (spec.shots > 1 ? 1 : 1 + mods.extraShots * 0.9);
      const nose = pilot.radius * 1.25;
      const ox = pilot.x + Math.cos(pilot.aim) * nose;
      const oy = pilot.y + Math.sin(pilot.aim) * nose;

      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread * 2;
        const jitter = spec.shots > 1 ? rng.range(-0.06, 0.06) : 0;
        const angle = pilot.aim + offset + jitter;
        const crit = rng.chance(mods.critChance);
        const damage = spec.damage * mods.damageMul * mods.boost * (crit ? 2 : 1);
        spawn({
          x: ox, y: oy,
          vx: Math.cos(angle) * spec.speed, vy: Math.sin(angle) * spec.speed,
          radius: spec.radius * mods.shotSizeMul,
          damage,
          life: spec.life,
          kind: spec.kind,
          colour: SHOT[weaponId] ?? SHOT.pulse,
          pierce: (spec.pierce ?? 0) + mods.pierceBonus,
          chains: spec.chains ?? 0,
          chainRange: spec.chainRange ?? 0,
          chainFalloff: spec.chainFalloff ?? 1,
          knock: spec.knock ?? 0,
          crit,
        });
      }

      // Muzzle flash: a cone of sparks and a kick back along the barrel.
      particles.burst(ox, oy, weaponId === 'scatter' ? 14 : 7, SHOT[weaponId] ?? SHOT.pulse, {
        angle: pilot.aim, arc: spread * 2 + 0.5, speed: 260, life: 0.2, size: 2.2,
      });
      effects.kick(weaponId === 'rail' ? 2.6 : weaponId === 'scatter' ? 2.2 : 0.8);
      pilot.vx -= Math.cos(pilot.aim) * (spec.knock ?? 0);
      pilot.vy -= Math.sin(pilot.aim) * (spec.knock ?? 0);
      audio.sfx.shoot(weaponId);
      return true;
    },

    /** A hostile projectile, always warm-coloured and always slower than the pilot can dodge. */
    fireHostile(x, y, angle, speed, damage, radius = 6) {
      return spawn({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius, damage, life: 6, kind: 'bolt', colour: SHOT.hostile, hostile: true,
      });
    },

    /**
     * The arc's jump: from `from`, damage up to `shot.chains` further hostiles, each weaker than
     * the last. Returns the list of victims so the caller can score and spark them.
     */
    chain(shot, from, foes, particles, audio) {
      const struck = [];
      let source = from;
      let damage = shot.damage * shot.chainFalloff;
      for (let jump = 0; jump < shot.chains; jump++) {
        let best = null;
        let bestD = shot.chainRange * shot.chainRange;
        for (const foe of foes) {
          if (!foe.alive || shot.hits.has(foe.id)) continue;
          const d = dist2(source.x, source.y, foe.x, foe.y);
          if (d < bestD) {
            bestD = d;
            best = foe;
          }
        }
        if (!best) break;
        shot.hits.add(best.id);
        arcs.push({ ax: source.x, ay: source.y, bx: best.x, by: best.y, life: 0.16, max: 0.16 });
        particles.burst(best.x, best.y, 5, SHOT.arc, { speed: 140, life: 0.26, size: 2 });
        struck.push({ foe: best, damage });
        audio.sfx.chain();
        source = best;
        damage *= shot.chainFalloff;
      }
      return struck;
    },

    update(dt, particles) {
      for (let i = 0; i < MAX_SHOTS; i++) {
        const s = shots[i];
        if (!s.live) continue;
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.life <= 0 || s.x < ARENA.x - 40 || s.x > ARENA.right + 40 || s.y < ARENA.y - 40 || s.y > ARENA.bottom + 40) {
          if (s.life <= 0 && s.kind === 'bolt' && !s.hostile) {
            particles.burst(s.x, s.y, 2, s.colour, { speed: 60, life: 0.18, size: 1.8 });
          }
          s.live = false;
          continue;
        }
        // Trails: thin for the pilot's fast bolts, fatter for the slow hostile ones.
        if (Math.random() < (s.hostile ? 0.4 : 0.55)) {
          particles.emit({
            x: s.x, y: s.y, colour: s.colour,
            vx: -s.vx * 0.05, vy: -s.vy * 0.05,
            life: s.hostile ? 0.22 : 0.16, size: s.radius * 0.8, drag: 4, shape: 'puff', glow: 0.5,
          });
        }
      }
      for (let i = arcs.length - 1; i >= 0; i--) {
        arcs[i].life -= dt;
        if (arcs[i].life <= 0) arcs.splice(i, 1);
      }
    },

    clear() {
      for (let i = 0; i < MAX_SHOTS; i++) shots[i].live = false;
      arcs.length = 0;
    },

    /** Wipes hostile fire only: what a boss phase change and a respawn both want. */
    clearHostile(particles) {
      for (let i = 0; i < MAX_SHOTS; i++) {
        const s = shots[i];
        if (s.live && s.hostile) {
          particles.burst(s.x, s.y, 3, SHOT.hostile, { speed: 90, life: 0.3, size: 2 });
          s.live = false;
        }
      }
    },

    get liveCount() {
      let n = 0;
      for (let i = 0; i < MAX_SHOTS; i++) if (shots[i].live) n++;
      return n;
    },
  };
}

/** A full circle of hostile fire: the boss and the warden both open with one. */
export function ringVolley(arsenal, x, y, count, speed, damage, phase = 0, radius = 7) {
  for (let i = 0; i < count; i++) {
    arsenal.fireHostile(x, y, phase + (i / count) * TAU, speed, damage, radius);
  }
}
