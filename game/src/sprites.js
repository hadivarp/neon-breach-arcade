// The pilot, her projectiles, what hostiles leave behind, and the particle pool. The hostiles
// themselves live in hostiles.js; this file is everything the player owns or shoots.

import { TAU, clamp } from './mathx.js';
import { PILOT, SHOT, LOOT, INK, fade, mix } from './palette.js';
import { glowStroke, plate, bloomDot, polyPath, ngonPath } from './neon.js';

/** The pilot: a forward-swept delta with a lit spine. The only cyan hull on the sheet. */
export function drawPilot(c, pilot, time) {
  const { x, y, aim, radius: r } = pilot;
  const blink = pilot.invuln > 0 ? Math.sin(time * 40) * 0.5 + 0.5 : 1;
  c.save();
  c.translate(x, y);

  if (pilot.shield > 0) {
    const s = pilot.shield / pilot.maxShield;
    const sr = r + 9 + Math.sin(time * 3.4) * 1.4;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = fade(PILOT.shield, 0.06 + s * 0.07);
    c.beginPath();
    c.arc(0, 0, sr, 0, TAU);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    glowStroke(c, () => {
      c.beginPath();
      c.arc(0, 0, sr, 0, TAU);
    }, PILOT.shield, 1.8, 0.5 + s * 0.7);
  }

  c.rotate(aim);
  c.globalAlpha = 0.4 + blink * 0.6;
  bloomDot(c, -r * 0.8, 0, r * 2.2, PILOT.hull, 0.4 + pilot.thrust * 0.4);

  const wash = r * (1.0 + pilot.thrust * 1.6);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = fade(PILOT.dash, 0.3 + pilot.thrust * 0.3);
  polyPath(c, [[-r * 0.66, -4.6], [-r * 0.66, 4.6], [-r * 0.66 - wash, 0]]);
  c.fill();
  c.globalCompositeOperation = 'source-over';

  const rim = pilot.hurtFlash > 0 ? mix(PILOT.hull, INK.red, clamp(pilot.hurtFlash * 3, 0, 1)) : PILOT.hull;
  plate(c, () => polyPath(c, [
    [r * 1.42, 0], [r * 0.08, -r * 0.56], [-r * 0.46, -r * 0.96],
    [-r * 0.82, -r * 0.34], [-r * 0.5, 0], [-r * 0.82, r * 0.34],
    [-r * 0.46, r * 0.96], [r * 0.08, r * 0.56],
  ]), PILOT.fill, rim, 2.6, 1.2);

  glowStroke(c, () => {
    c.beginPath();
    c.moveTo(-r * 0.3, 0);
    c.lineTo(r * 1.1, 0);
  }, PILOT.core, 1.6, 1.1);
  bloomDot(c, r * 0.2, 0, r * 0.6, PILOT.core, 0.8);
  c.restore();
}

/** Projectiles. Cool is yours; red is incoming. No exception anywhere in the game. */
export function drawShot(c, s) {
  const colour = s.hostile ? SHOT.hostile : s.colour;
  c.save();
  c.translate(s.x, s.y);
  c.rotate(Math.atan2(s.vy, s.vx));
  const len = s.kind === 'lance' ? s.radius * 7.5 : s.hostile ? s.radius * 1.45 : s.radius * 2.5;
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = fade(colour, s.hostile ? 0.4 : 0.3);
  c.beginPath();
  c.ellipse(-len * 0.5, 0, len * (s.hostile ? 2.2 : 1.6), s.radius * (s.hostile ? 1.15 : 1.6), 0, 0, TAU);
  c.fill();
  c.globalCompositeOperation = 'source-over';
  plate(c, () => {
    c.beginPath();
    c.ellipse(0, 0, len, s.radius, 0, 0, TAU);
  }, s.hostile ? SHOT.hostileCore : '#ffffff', colour, 1.6, 1.3);
  c.restore();
}

const LOOT_GLYPH = {
  repair: (c, r) => {
    c.beginPath();
    c.rect(-r * 0.17, -r * 0.52, r * 0.34, r * 1.04);
    c.rect(-r * 0.52, -r * 0.17, r * 1.04, r * 0.34);
  },
  shield: (c, r) => {
    c.beginPath();
    c.moveTo(0, -r * 0.58);
    c.lineTo(r * 0.46, -r * 0.24);
    c.lineTo(r * 0.46, r * 0.2);
    c.lineTo(0, r * 0.6);
    c.lineTo(-r * 0.46, r * 0.2);
    c.lineTo(-r * 0.46, -r * 0.24);
    c.closePath();
  },
  streak: (c, r) => {
    c.beginPath();
    c.moveTo(r * 0.12, -r * 0.6);
    c.lineTo(-r * 0.42, r * 0.06);
    c.lineTo(-r * 0.04, r * 0.06);
    c.lineTo(-r * 0.12, r * 0.62);
    c.lineTo(r * 0.44, -r * 0.08);
    c.lineTo(r * 0.04, -r * 0.08);
    c.closePath();
  },
};

export function drawLoot(c, d, time) {
  const colour = LOOT[d.kind];
  const r = d.radius;
  const blink = d.life < 3 && Math.sin(time * 22) < -0.1 ? 0.3 : 1;
  c.save();
  c.translate(d.x, d.y + Math.sin(time * 3.2 + d.seed) * 2.4);
  c.globalAlpha = blink;
  bloomDot(c, 0, 0, r * 2.8, colour, 0.55);
  // A white rim and a dashed collection ring: loot is the only white-rimmed thing in the arena.
  c.save();
  c.rotate(time * 0.9 + d.seed);
  c.strokeStyle = fade('#ffffff', 0.55);
  c.lineWidth = 1.2;
  c.setLineDash([4, 5]);
  c.beginPath();
  c.arc(0, 0, r * 1.7, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  c.restore();
  plate(c, () => ngonPath(c, r, 4, Math.PI / 4), fade(colour, 0.34), '#ffffff', 2.2, 1.1);
  LOOT_GLYPH[d.kind](c, r * 0.92);
  c.fillStyle = colour;
  c.fill();
  c.restore();
}

/** The particle pool, drawn in one additive pass. */
export function drawParticles(c, particles) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const p of particles.pool) {
    if (!p.live) continue;
    const t = p.life / p.max;
    c.globalAlpha = clamp(t, 0, 1) * p.glow;
    c.fillStyle = p.colour;
    if (p.shape === 'spark') {
      const len = 2 + Math.hypot(p.vx, p.vy) * 0.018;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.atan2(p.vy, p.vx));
      c.fillRect(-p.size * len * 0.5, -p.size * 0.35, p.size * len, p.size * 0.7);
      c.restore();
    } else if (p.shape === 'shard') {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      c.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.6);
      c.restore();
    } else {
      c.beginPath();
      c.arc(p.x, p.y, p.size * (1.4 - t * 0.5), 0, TAU);
      c.fill();
    }
  }
  c.restore();
}
