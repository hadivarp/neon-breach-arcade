// Things in the arena that hurt but are not hostiles and are not bullets: the weaver's mines,
// the brute's shockwave, and the two area attacks THE ARCHITECT draws on the floor.
// Every one of them telegraphs before it bites — that is the rule this file exists to enforce.

import { ARENA } from './config.js';
import { INK, FOE, fade } from './palette.js';
import { TAU, clamp, dist } from './mathx.js';
import { glowStroke } from './neon.js';

export function createHazards() {
  const mines = [];
  const waves = [];
  const beams = [];

  return {
    mines, waves, beams,

    /** A weaver's mine: inert while `arm` runs down, then live until something touches it. */
    layMine(x, y, spec) {
      if (mines.length > 26) mines.shift();
      mines.push({ x, y, radius: 9, arm: spec.mineArm, life: spec.mineLife, blast: spec.mineRadius, damage: spec.mineDamage, spent: false });
    },

    /** An expanding ring that damages once, on the frame its edge passes you. */
    shockwave(x, y, to, damage, colour, time = 0.45, from = 0) {
      waves.push({ x, y, radius: from, from, to, life: time, max: time, damage, colour, hit: false, width: 5 });
    },

    /**
     * A beam: `warn` seconds as a thin dashed line that cannot hurt you, then `fire` seconds as
     * a solid lance that can. It sweeps by `spin` radians a second throughout.
     */
    beam(x, y, angle, opts = {}) {
      beams.push({
        x, y, angle,
        warn: opts.warn ?? 0.95,
        fire: opts.fire ?? 0.7,
        spin: opts.spin ?? 0,
        width: opts.width ?? 17,
        damage: opts.damage ?? 24,
        length: opts.length ?? 1500,
        follow: opts.follow ?? null,
        t: 0,
      });
    },

    update(dt, pilot, onHit, particles, audio) {
      for (let i = mines.length - 1; i >= 0; i--) {
        const m = mines[i];
        m.arm -= dt;
        m.life -= dt;
        if (m.life <= 0) {
          mines.splice(i, 1);
          continue;
        }
        if (m.arm <= 0 && !m.spent && dist(m.x, m.y, pilot.x, pilot.y) < m.blast) {
          m.spent = true;
          this.shockwave(m.x, m.y, m.blast, m.damage, INK.red, 0.34);
          particles.burst(m.x, m.y, 22, INK.red, { speed: 300, life: 0.5 });
          audio.sfx.bossBlast();
          mines.splice(i, 1);
        }
      }

      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        w.life -= dt;
        if (w.life <= 0) {
          waves.splice(i, 1);
          continue;
        }
        const t = 1 - w.life / w.max;
        w.radius = w.from + (w.to - w.from) * (1 - (1 - t) ** 2);
        // The ring is what hurts, not the disc: the eye it leaves is safe, so hug a stamping brute.
        if (!w.hit) {
          const d = dist(w.x, w.y, pilot.x, pilot.y);
          if (Math.abs(d - w.radius) < pilot.radius + 10) {
            w.hit = true;
            onHit(w.damage, 'shockwave');
          }
        }
      }

      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.t += dt;
        b.angle += b.spin * dt;
        if (b.follow) {
          b.x = b.follow.x;
          b.y = b.follow.y;
        }
        if (b.t > b.warn + b.fire) {
          beams.splice(i, 1);
          continue;
        }
        if (b.t > b.warn) {
          // Distance from the pilot to the beam's ray, measured the cheap way.
          const dx = pilot.x - b.x;
          const dy = pilot.y - b.y;
          const along = dx * Math.cos(b.angle) + dy * Math.sin(b.angle);
          if (along > 0 && along < b.length) {
            const perp = Math.abs(-dx * Math.sin(b.angle) + dy * Math.cos(b.angle));
            if (perp < b.width / 2 + pilot.radius) onHit(b.damage, 'architect beam');
          }
        }
      }
    },

    draw(c, time) {
      for (const w of waves) {
        const t = 1 - w.life / w.max;
        c.save();
        c.globalAlpha = clamp(1 - t, 0, 1);
        glowStroke(c, () => {
          c.beginPath();
          c.arc(w.x, w.y, Math.max(1, w.radius), 0, TAU);
        }, w.colour, w.width * (1 - t * 0.5), 1.1);
        c.restore();
      }

      for (const b of beams) {
        const firing = b.t > b.warn;
        const ex = b.x + Math.cos(b.angle) * b.length;
        const ey = b.y + Math.sin(b.angle) * b.length;
        c.save();
        if (!firing) {
          // The warning: a widening wedge of the exact ground the beam will cover, plus a
          // dashed centre line that pulses faster the closer the shot is.
          const k = b.t / b.warn;
          c.save();
          c.translate(b.x, b.y);
          c.rotate(b.angle);
          c.globalCompositeOperation = 'lighter';
          c.fillStyle = fade(INK.red, 0.06 + k * 0.12);
          c.fillRect(0, -b.width / 2, b.length, b.width);
          c.restore();
          c.globalAlpha = 0.5 + Math.sin(b.t * (14 + k * 26)) * 0.35;
          c.strokeStyle = INK.red;
          c.lineWidth = 2.4;
          c.setLineDash([18, 12]);
          c.beginPath();
          c.moveTo(b.x, b.y);
          c.lineTo(ex, ey);
          c.stroke();
          c.setLineDash([]);
        } else {
          const k = clamp((b.warn + b.fire - b.t) / b.fire, 0, 1);
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = fade(INK.red, 0.22 * k);
          c.lineWidth = b.width * 2.6;
          c.beginPath();
          c.moveTo(b.x, b.y);
          c.lineTo(ex, ey);
          c.stroke();
          c.strokeStyle = INK.red;
          c.lineWidth = b.width * k;
          c.beginPath();
          c.moveTo(b.x, b.y);
          c.lineTo(ex, ey);
          c.stroke();
          c.strokeStyle = '#ffffff';
          c.lineWidth = Math.max(1, b.width * 0.3 * k);
          c.beginPath();
          c.moveTo(b.x, b.y);
          c.lineTo(ex, ey);
          c.stroke();
        }
        c.restore();
      }
    },

    clear() {
      mines.length = 0;
      waves.length = 0;
      beams.length = 0;
    },
  };
}
