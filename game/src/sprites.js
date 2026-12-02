// Every silhouette in NEON BREACH, drawn as vector paths — no image file ships with the game.
// House rule for the contact sheet: a solid fill plus a thick lit rim, so each hostile still
// reads as itself when the cover is shrunk into a 768x480 cell. Thin drafting lines are for
// annotation only, never for a thing that can kill you.

import { TAU, clamp } from './mathx.js';
import { FOES } from './config.js';
import { FOE, PILOT, SHOT, LOOT, INK, fade, mix } from './palette.js';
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

/** DRONE — a blunt three-point dart with one eye. The arena's bread and butter. */
function drawDrone(c, f, time) {
  const r = f.radius;
  const rim = f.flash > 0 ? '#ffffff' : FOE.drone;
  c.rotate(f.angle + Math.sin(time * 2 + f.seed) * 0.07);
  plate(c, () => polyPath(c, [
    [r * 1.18, 0], [-r * 0.52, -r * 0.92], [-r * 0.2, 0], [-r * 0.52, r * 0.92],
  ]), FOE.droneFill, rim, 2.8, 1);
  bloomDot(c, r * 0.26, 0, r * 0.66, rim, 0.8);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(r * 0.26, 0, r * 0.2, 0, TAU);
  c.fill();
}

/** SENTINEL — a hex plate whose iris widens as its aimed shot charges. Dash the shot. */
function drawSentinel(c, f, time) {
  const r = f.radius;
  const rim = f.flash > 0 ? '#ffffff' : FOE.sentinel;
  const ch = clamp(f.charge ?? 0, 0, 1);
  c.rotate(time * 0.4);
  plate(c, () => ngonPath(c, r, 6, 0), FOE.sentinelFill, rim, 3, 1);
  c.rotate(-time * 0.4);
  c.rotate(f.angle);
  glowStroke(c, () => {
    c.beginPath();
    c.moveTo(r * 0.5, -r * 0.62);
    c.lineTo(r * 1.3, -r * 0.26);
    c.moveTo(r * 0.5, r * 0.62);
    c.lineTo(r * 1.3, r * 0.26);
  }, rim, 2.2, 0.8);
  c.rotate(-f.angle);
  // The iris: a triangle that opens, so a charging sentinel is obvious at a glance.
  glowStroke(c, () => ngonPath(c, r * (0.22 + ch * 0.46), 3, time * 2.4), ch > 0.1 ? INK.red : '#ffe6b8', 2.4, 0.8 + ch * 1.4);
  bloomDot(c, 0, 0, r * (0.5 + ch), ch > 0.1 ? INK.red : rim, 0.45 + ch * 0.5);
}

/** HUNTER — almost all edge. Stretches along its lunge, which it cannot steer out of. */
function drawHunter(c, f, time) {
  const r = f.radius;
  const rim = f.flash > 0 ? '#ffffff' : FOE.hunter;
  c.rotate(f.angle);
  const s = 1 + clamp(f.lunge ?? 0, 0, 1) * 0.7;
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = fade(rim, 0.32);
  polyPath(c, [[-r * 0.6, -2.8], [-r * 0.6, 2.8], [-r * (1.3 + s), 0]]);
  c.fill();
  c.globalCompositeOperation = 'source-over';
  plate(c, () => polyPath(c, [
    [r * 1.62 * s, 0], [-r * 0.22, -r * 0.7], [-r * 0.62, 0], [-r * 0.22, r * 0.7],
  ]), FOE.hunterFill, rim, 2.6, 1.15);
  bloomDot(c, r * 0.5 * s, 0, r * 0.8, rim, 0.9);
}

/** BRUTE — four armour slabs on an octagon. The rail is the answer; the pulse is not. */
function drawBrute(c, f, time) {
  const r = f.radius;
  const rim = f.flash > 0 ? '#ffffff' : FOE.brute;
  const w = clamp(f.windup ?? 0, 0, 1);
  // The stamp is drawn on the floor before it lands, at exactly the radius it will cover.
  if (w > 0.02) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = fade(INK.red, 0.04 + w * 0.09);
    c.beginPath();
    c.arc(0, 0, FOES.brute.shockRadius, 0, TAU);
    c.fill();
    c.restore();
    c.strokeStyle = fade(INK.red, 0.35 + w * 0.5);
    c.lineWidth = 2;
    c.setLineDash([10, 8]);
    c.beginPath();
    c.arc(0, 0, FOES.brute.shockRadius, 0, TAU);
    c.stroke();
    c.setLineDash([]);
  }
  c.rotate(f.angle * 0.2);
  plate(c, () => ngonPath(c, r, 8, Math.PI / 8), FOE.bruteFill, rim, 3.4, 1);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i / 4) * TAU + Math.PI / 4);
    plate(c, () => polyPath(c, [
      [r * 0.5, -r * 0.46], [r * 1.04, -r * 0.3], [r * 1.04, r * 0.3], [r * 0.5, r * 0.46],
    ]), '#1d0f33', rim, 2.4, 0.75);
    c.restore();
  }
  glowStroke(c, () => ngonPath(c, r * (0.28 + w * 0.24), 4, Math.PI / 4), w > 0.04 ? INK.red : '#e3cfff', 2.6, 0.9 + w * 1.8);
  bloomDot(c, 0, 0, r * (0.5 + w * 0.9), w > 0.04 ? INK.red : rim, 0.5 + w * 0.5);
}

/** WEAVER — a four-legged spindle that backs away and leaves mines where you want to stand. */
function drawWeaver(c, f, time) {
  const r = f.radius;
  const rim = f.flash > 0 ? '#ffffff' : FOE.weaver;
  c.rotate(f.angle);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i / 4) * TAU + Math.PI / 4 + Math.sin(time * 4 + i + f.seed) * 0.16);
    glowStroke(c, () => {
      c.beginPath();
      c.moveTo(r * 0.4, 0);
      c.lineTo(r * 1.05, -r * 0.34);
      c.lineTo(r * 1.42, r * 0.1);
    }, rim, 2.6, 0.85);
    c.restore();
  }
  plate(c, () => polyPath(c, [
    [0, -r * 0.92], [r * 0.6, 0], [0, r * 0.92], [-r * 0.6, 0],
  ]), FOE.weaverFill, rim, 3, 1.05);
  bloomDot(c, 0, 0, r * 0.7, rim, 0.75);
}

/** PRISM — a hard crystal that breaks into two smaller ones. Line them up before they split. */
function drawPrism(c, f, time) {
  const r = f.radius;
  const rim = f.flash > 0 ? '#ffffff' : FOE.prism;
  c.rotate(f.angle * 0.5 + time * 0.7);
  plate(c, () => polyPath(c, [
    [0, -r], [r * 0.87, -r * 0.5], [r * 0.87, r * 0.5], [0, r], [-r * 0.87, r * 0.5], [-r * 0.87, -r * 0.5],
  ]), FOE.prismFill, rim, 3, 1.05);
  // Internal facets: the split lines, visible before it ever splits.
  glowStroke(c, () => {
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(0, r);
    c.moveTo(-r * 0.87, -r * 0.5);
    c.lineTo(r * 0.87, r * 0.5);
    c.moveTo(-r * 0.87, r * 0.5);
    c.lineTo(r * 0.87, -r * 0.5);
  }, rim, 1.4, 0.6);
  bloomDot(c, 0, 0, r * 0.74, rim, 0.6);
}

/** WARDEN — the elite audit. Three caging blades around a hot diamond core. */
function drawWarden(c, f, time) {
  const r = f.radius;
  const rim = f.flash > 0 ? '#ffffff' : FOE.warden;
  const ch = clamp(f.charge ?? 0, 0, 1);
  c.save();
  c.rotate(-time * 1.1);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate((i / 3) * TAU);
    glowStroke(c, () => {
      c.beginPath();
      c.arc(0, 0, r * 1.02, -0.54, 0.54);
    }, rim, 5.2, 1);
    c.restore();
  }
  c.restore();
  c.save();
  c.rotate(time * 1.8 + f.angle * 0.4);
  plate(c, () => ngonPath(c, r * 0.64, 4, 0), FOE.wardenFill, rim, 3, 1.2);
  plate(c, () => ngonPath(c, r * 0.3, 4, Math.PI / 4), fade(INK.red, 0.4 + ch * 0.5), ch > 0.1 ? INK.red : '#ffffff', 2, 1);
  c.restore();
  bloomDot(c, 0, 0, r * (1.1 + ch * 0.7), ch > 0.1 ? INK.red : rim, 0.4 + ch * 0.5);
}

const FOE_ART = { drone: drawDrone, sentinel: drawSentinel, hunter: drawHunter, brute: drawBrute, weaver: drawWeaver, prism: drawPrism, warden: drawWarden };

export function drawFoe(c, f, time) {
  c.save();
  c.translate(f.x, f.y);
  if (f.spawnIn > 0) {
    const t = 1 - f.spawnIn / f.spawnMax;
    c.globalAlpha = t;
    c.scale(0.45 + t * 0.55, 0.45 + t * 0.55);
  }
  if (f.scale !== undefined && f.scale !== 1) c.scale(f.scale, f.scale);
  (FOE_ART[f.kind] ?? drawDrone)(c, f, time);
  c.restore();
}

/** A weaver's mine: inert and amber while it arms, then live and red. */
export function drawMine(c, m, time) {
  const armed = m.arm <= 0;
  const colour = armed ? INK.red : SHOT.mine;
  c.save();
  c.translate(m.x, m.y);
  c.rotate(time * (armed ? 2.2 : 0.7));
  bloomDot(c, 0, 0, m.radius * 1.8, colour, armed ? 0.5 + Math.sin(time * 9) * 0.2 : 0.3);
  plate(c, () => ngonPath(c, m.radius, 3, 0), FOE.weaverFill, colour, 2.4, 1);
  c.restore();
  if (armed) {
    c.save();
    c.strokeStyle = fade(colour, 0.22 + Math.sin(time * 9) * 0.1);
    c.lineWidth = 1.2;
    c.setLineDash([5, 6]);
    c.beginPath();
    c.arc(m.x, m.y, m.blast, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }
}

/**
 * THE ARCHITECT: one continuous hexagonal frame, three counter-rotating arcs inside it, three
 * pylons that light one per phase, and a core that visibly charges before every heavy attack.
 * It is drawn big and closed on purpose — a boss has to read as one object at cover size.
 */
export function drawArchitect(c, b, time) {
  const r = b.radius;
  const rim = b.flash > 0 ? '#ffffff' : mix(FOE.architect, '#ffd7dd', b.phase * 0.09);
  c.save();
  c.translate(b.x, b.y);
  c.globalAlpha = b.alpha;
  bloomDot(c, 0, 0, r * 2.3, rim, 0.16 + b.charge * 0.22);

  // The frame: a hexagonal annulus, filled even-odd so it is one closed ring, not six shards.
  const spread = 1 + b.phase * 0.045 + b.charge * 0.035;
  c.save();
  c.rotate(b.spin);
  const ring = () => {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const x = Math.cos(a) * r * 1.3 * spread;
      const y = Math.sin(a) * r * 1.3 * spread;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    for (let i = 6; i > 0; i--) {
      const a = (i / 6) * TAU;
      const x = Math.cos(a) * r * 0.98 * spread;
      const y = Math.sin(a) * r * 0.98 * spread;
      if (i === 6) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
  };
  ring();
  c.fillStyle = FOE.architectFill;
  c.fill('evenodd');
  glowStroke(c, ring, rim, 3.6, 0.8);

  // Six spokes tying the frame to the core.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    glowStroke(c, () => {
      c.beginPath();
      c.moveTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42);
      c.lineTo(Math.cos(a) * r * 1.0 * spread, Math.sin(a) * r * 1.0 * spread);
    }, rim, 2.6, 0.8);
  }
  c.restore();

  c.save();
  c.rotate(-b.spin * 1.7);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate((i / 3) * TAU);
    glowStroke(c, () => {
      c.beginPath();
      c.arc(0, 0, r * 0.74, -0.62, 0.62);
    }, rim, 6, 1.1);
    c.restore();
  }
  c.restore();

  // One pylon lights per phase: the health bar is not the only place the fight is counted.
  c.save();
  c.rotate(b.spin * 0.5);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate((i / 3) * TAU + Math.PI / 6);
    c.translate(0, -r * 1.14);
    const lit = i <= b.phase;
    plate(c, () => ngonPath(c, r * 0.17, 3, -Math.PI / 2), lit ? fade(FOE.architectCore, 0.5) : '#13081c', lit ? FOE.architectCore : rim, 2.4, lit ? 1.3 : 0.45);
    c.restore();
  }
  c.restore();

  c.save();
  c.rotate(time * 0.8);
  plate(c, () => ngonPath(c, r * (0.34 + b.charge * 0.2), 4, 0), '#140722', FOE.architectCore, 3.4, 1 + b.charge);
  plate(c, () => ngonPath(c, r * (0.17 + b.charge * 0.1), 4, Math.PI / 4), fade(FOE.architectCore, 0.5), '#ffffff', 2, 1.2);
  c.restore();
  bloomDot(c, 0, 0, r * (0.62 + b.charge * 0.8), FOE.architectCore, 0.28 + b.charge * 0.4);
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
