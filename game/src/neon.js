// The drawing vocabulary of NEON BREACH: a cheap bloom built from stacked strokes instead of
// `shadowBlur`, which costs far too much once a few hundred things are on screen.

import { TAU } from './mathx.js';
import { fade } from './palette.js';

/** Stroke `trace` three times, widest and faintest first, so the line reads as lit glass. */
export function glowStroke(ctx, trace, colour, width, bloom = 1) {
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = fade(colour, 0.11 * bloom);
  ctx.lineWidth = width * 5.5;
  trace();
  ctx.stroke();
  ctx.strokeStyle = fade(colour, 0.26 * bloom);
  ctx.lineWidth = width * 2.4;
  trace();
  ctx.stroke();
  ctx.globalCompositeOperation = prev;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  trace();
  ctx.stroke();
}

/** A filled shape with a lit rim: the hull of nearly everything in the arena. */
export function plate(ctx, trace, fillColour, rimColour, width = 2, bloom = 1) {
  trace();
  ctx.fillStyle = fillColour;
  ctx.fill();
  glowStroke(ctx, trace, rimColour, width, bloom);
}

/** A radial glow blob, additive. The only soft edge in a game of hard ones. */
export function bloomDot(ctx, x, y, radius, colour, strength = 0.8) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, fade(colour, strength));
  grad.addColorStop(0.45, fade(colour, strength * 0.3));
  grad.addColorStop(1, fade(colour, 0));
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = prev;
}

/** Walks a list of [x, y] pairs as a closed path in the current transform. */
export function polyPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}

/** A regular n-gon, optionally spun. Sentinels, brutes and the arena's nodes are built from it. */
export function ngonPath(ctx, radius, sides, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * TAU;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Text with a soft halo behind it, so the HUD stays legible over a lit arena. */
export function glowText(ctx, text, x, y, opts = {}) {
  const colour = opts.colour ?? '#eaf6ff';
  ctx.font = opts.font ?? '600 18px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = opts.baseline ?? 'alphabetic';
  if (opts.spacing !== undefined && 'letterSpacing' in ctx) ctx.letterSpacing = `${opts.spacing}px`;
  if (opts.bloom !== 0) {
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = fade(colour, 0.22 * (opts.bloom ?? 1));
    ctx.fillText(text, x, y);
    ctx.globalCompositeOperation = prev;
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  if (opts.spacing !== undefined && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

/** A capsule, used for bars and for the rail lance's body. */
export function capsulePath(ctx, x, y, w, h) {
  const r = Math.min(h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
