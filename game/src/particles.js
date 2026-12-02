// A fixed pool of particles. Nothing is allocated once the pool is built, so a boss phase with a
// thousand sparks on screen costs the same as an empty arena.

import { TAU } from './mathx.js';

const MAX = 1400;

export function createParticles() {
  const pool = new Array(MAX);
  for (let i = 0; i < MAX; i++) {
    pool[i] = { live: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, drag: 2, colour: '#fff', shape: 'spark', spin: 0, angle: 0, glow: 1 };
  }
  let cursor = 0;

  /** The next free slot, or the oldest one when the pool is full: sparks never block a spawn. */
  function take() {
    for (let i = 0; i < MAX; i++) {
      const p = pool[(cursor + i) % MAX];
      if (!p.live) {
        cursor = (cursor + i + 1) % MAX;
        return p;
      }
    }
    const p = pool[cursor];
    cursor = (cursor + 1) % MAX;
    return p;
  }

  function emit(opts) {
    const p = take();
    p.live = true;
    p.x = opts.x;
    p.y = opts.y;
    p.vx = opts.vx ?? 0;
    p.vy = opts.vy ?? 0;
    p.max = opts.life ?? 0.5;
    p.life = p.max;
    p.size = opts.size ?? 2.4;
    p.drag = opts.drag ?? 2.4;
    p.colour = opts.colour ?? '#ffffff';
    p.shape = opts.shape ?? 'spark';
    p.angle = opts.angle ?? 0;
    p.spin = opts.spin ?? 0;
    p.glow = opts.glow ?? 1;
    return p;
  }

  return {
    pool,
    emit,

    /** A cone of sparks, the usual answer to a bullet landing on something. */
    burst(x, y, count, colour, opts = {}) {
      const base = opts.angle ?? 0;
      const arc = opts.arc ?? TAU;
      const speed = opts.speed ?? 170;
      for (let i = 0; i < count; i++) {
        const a = base + (Math.random() - 0.5) * arc;
        const s = speed * (0.35 + Math.random() * 0.85);
        emit({
          x, y, colour,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: (opts.life ?? 0.42) * (0.6 + Math.random() * 0.7),
          size: (opts.size ?? 2.6) * (0.6 + Math.random() * 0.8),
          drag: opts.drag ?? 2.6,
          shape: opts.shape ?? 'spark',
          angle: a,
          glow: opts.glow ?? 1,
        });
      }
    },

    /** Heavier, slower debris: what is left of a hull. */
    debris(x, y, count, colour) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU;
        const s = 60 + Math.random() * 190;
        emit({
          x, y, colour,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: 0.7 + Math.random() * 0.8,
          size: 2.2 + Math.random() * 3.4,
          drag: 1.5,
          shape: 'shard',
          angle: Math.random() * TAU,
          spin: (Math.random() - 0.5) * 9,
          glow: 0.8,
        });
      }
    },

    /** A soft puff that rises and fades: thruster wash, breach vapour. */
    smoke(x, y, colour, size = 9) {
      emit({
        x, y, colour,
        vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.5) * 24 - 12,
        life: 0.55 + Math.random() * 0.5, size, drag: 1.1, shape: 'puff', glow: 0.35,
      });
    },

    update(dt) {
      for (let i = 0; i < MAX; i++) {
        const p = pool[i];
        if (!p.live) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.live = false;
          continue;
        }
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
      }
    },

    clear() {
      for (let i = 0; i < MAX; i++) pool[i].live = false;
    },

    get count() {
      let n = 0;
      for (let i = 0; i < MAX; i++) if (pool[i].live) n++;
      return n;
    },
  };
}
