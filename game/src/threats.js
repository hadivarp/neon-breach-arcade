// The communication layer: what a hostile is called, how far away it is and what it is doing
// right now, written next to it on a leader line — plus the standing panel that pairs every
// hostile met so far with the one move that answers it.

import { ARENA, FOES, VIEW } from './config.js';
import { INK, FOE, fade } from './palette.js';
import { clamp, dist } from './mathx.js';
import { glowText, polyPath } from './neon.js';
import { panel, heading } from './hud.js';

const SANS = '"Helvetica Neue", Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** One grid square is one metre, so a distance on screen is a distance the HUD can name. */
const METRE = 26;

/** What each archetype is doing, in two words, read from its own live fields. */
export function threatState(f) {
  switch (f.kind) {
    case 'sentinel': return f.charge > 0.08 ? 'CHARGING' : 'TRACKING';
    case 'hunter': return f.lunge > 0.05 ? 'LUNGING' : 'STALKING';
    case 'brute': return f.windup > 0.04 ? 'STAMPING' : 'ADVANCING';
    case 'weaver': return f.laying > 0 ? 'LAYING MINE' : 'WEAVING';
    case 'prism': return f.scale < 1 ? 'SHARD' : 'INTACT';
    case 'warden': return f.mode === 'volley' ? 'RING FIRE' : f.mode === 'charge' ? 'CHARGING' : f.mode === 'seed' ? 'SEEDING' : 'CLOSING';
    default: return 'CLOSING';
  }
}

/** True while the hostile is doing the thing its counter answers: the callout turns red then. */
function isActing(f) {
  return (f.charge ?? 0) > 0.08 || (f.lunge ?? 0) > 0.05 || (f.windup ?? 0) > 0.04 || f.laying > 0;
}

/**
 * Pick which hostiles get a label this frame: the three nearest, plus anything mid-attack, plus
 * anything seen for the first time. More than that and the sheet stops being readable.
 */
export function pickCallouts(foes, pilot, seen) {
  const live = foes.filter((f) => f.alive && f.spawnIn <= 0);
  const ranked = live
    .map((f) => ({ f, d: dist(f.x, f.y, pilot.x, pilot.y) }))
    .sort((a, b) => a.d - b.d);
  const chosen = new Map();
  for (const entry of ranked.slice(0, 3)) chosen.set(entry.f.id, entry);
  for (const entry of ranked) {
    if (chosen.size >= 6) break;
    if (isActing(entry.f) || !seen.has(entry.f.kind)) chosen.set(entry.f.id, entry);
  }
  return [...chosen.values()];
}

/** Rectangles the HUD owns. A callout never lands on one of them. */
const RESERVED = [
  { x: 0, y: 0, w: VIEW.w, h: ARENA.y + 6 },
  { x: 18, y: ARENA.y, w: 262, h: 270 },
  { x: ARENA.right - 256, y: ARENA.y, w: 256, h: 182 },
  { x: ARENA.right - 256, y: ARENA.bottom - 120, w: 256, h: 120 },
  { x: 18, y: ARENA.bottom - 140, w: 262, h: 140 },
  { x: VIEW.w / 2 - 232, y: ARENA.bottom - 112, w: 464, h: 112 },
  { x: 0, y: ARENA.bottom - 4, w: VIEW.w, h: VIEW.h - ARENA.bottom + 4 },
];

const overlaps = (x, y, w, h) => RESERVED.some((r) => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y);

/** NAME · distance · STATE on a leader line, drafting style, kept clear of the HUD. */
export function drawCallouts(c, callouts, time) {
  for (const { f, d } of callouts) {
    const acting = isActing(f);
    const colour = acting ? INK.red : FOE[f.kind] ?? INK.line;
    const label = `${f.name} · ${(d / METRE).toFixed(1)}m · ${threatState(f)}`;
    c.font = `600 11px ${SANS}`;
    const w = c.measureText(label).width + 16;

    // The leader goes up and to the right unless that would run off the sheet.
    const flip = f.x + w + 54 > ARENA.right;
    const lead = 26 + f.radius;
    const ax = f.x + (flip ? -1 : 1) * (f.radius + 4);
    const ay = f.y - f.radius - 4;
    const bx = ax + (flip ? -1 : 1) * 16;
    const by = ay - 16;
    const cx = bx + (flip ? -1 : 1) * 14;
    let tx = flip ? cx - w : cx;
    let ty = by - 9;
    // Nudge the box down below the top band, then drop the callout entirely if it still lands
    // on a panel: a label over the HUD costs more than a label missed.
    if (ty - 11 < ARENA.y + 8) ty = ARENA.y + 19;
    tx = Math.max(ARENA.x + 4, Math.min(tx, ARENA.right - w - 4));
    if (overlaps(tx, ty - 11, w, 17)) continue;

    c.save();
    c.globalAlpha = clamp(f.calloutFade ?? 1, 0, 1);
    c.strokeStyle = fade(colour, 0.75);
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.lineTo(cx, by);
    c.stroke();
    c.beginPath();
    c.arc(ax, ay, 2, 0, Math.PI * 2);
    c.fillStyle = colour;
    c.fill();

    c.fillStyle = acting ? 'rgba(40, 6, 11, 0.86)' : 'rgba(6, 16, 34, 0.80)';
    c.fillRect(tx, ty - 11, w, 17);
    c.strokeStyle = fade(colour, acting ? 0.85 : 0.42);
    c.lineWidth = 1;
    c.strokeRect(tx + 0.5, ty - 10.5, w - 1, 16);
    glowText(c, label, tx + 8, ty + 1, { font: `600 11px ${SANS}`, colour, spacing: 0.4, bloom: acting ? 0.9 : 0.3 });
    c.restore();
  }
}

/** A hostile's badge glyph for the counter panel: the silhouette, boiled down to one shape. */
function badge(c, kind, x, y) {
  const colour = FOE[kind] ?? INK.line;
  c.save();
  c.translate(x, y);
  c.fillStyle = fade(colour, 0.26);
  c.strokeStyle = colour;
  c.lineWidth = 1.7;
  const r = 7;
  if (kind === 'drone') polyPath(c, [[r, 0], [-r * 0.5, -r * 0.9], [-r * 0.2, 0], [-r * 0.5, r * 0.9]]);
  else if (kind === 'sentinel') polyPath(c, [[r, 0], [r * 0.5, r * 0.87], [-r * 0.5, r * 0.87], [-r, 0], [-r * 0.5, -r * 0.87], [r * 0.5, -r * 0.87]]);
  else if (kind === 'hunter') polyPath(c, [[r * 1.3, 0], [-r * 0.3, -r * 0.8], [-r * 0.7, 0], [-r * 0.3, r * 0.8]]);
  else if (kind === 'brute') polyPath(c, [[r, -r * 0.42], [r, r * 0.42], [r * 0.42, r], [-r * 0.42, r], [-r, r * 0.42], [-r, -r * 0.42], [-r * 0.42, -r], [r * 0.42, -r]]);
  else if (kind === 'weaver') polyPath(c, [[0, -r], [r * 0.6, 0], [0, r], [-r * 0.6, 0]]);
  else if (kind === 'prism') polyPath(c, [[0, -r], [r * 0.87, -r * 0.5], [r * 0.87, r * 0.5], [0, r], [-r * 0.87, r * 0.5], [-r * 0.87, -r * 0.5]]);
  else polyPath(c, [[0, -r], [r, 0], [0, r], [-r, 0]]);
  c.fill();
  c.stroke();
  c.restore();
}

/**
 * THREATS > COUNTER: every hostile met so far, each with the single move that beats it, and a
 * live count of how many are on the sheet right now.
 */
export function drawCounterPanel(c, seen, foes, time) {
  const order = Object.keys(FOES).filter((k) => seen.has(k));
  if (order.length === 0) return;
  const x = 30;
  const y = ARENA.y + 16;
  const w = 232;
  const rowH = 30;
  const h = 34 + order.length * rowH;
  panel(c, x, y, w, h);
  heading(c, 'THREATS  ▸  COUNTER', x + 14, y + 20, INK.cyan);
  c.strokeStyle = fade(INK.cyan, 0.22);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 14, y + 28.5);
  c.lineTo(x + w - 14, y + 28.5);
  c.stroke();

  for (let i = 0; i < order.length; i++) {
    const kind = order[i];
    const spec = FOES[kind];
    const ry = y + 34 + i * rowH;
    const alive = foes.reduce((n, f) => n + (f.alive && f.kind === kind ? 1 : 0), 0);
    badge(c, kind, x + 24, ry + 13);
    glowText(c, spec.name, x + 40, ry + 11, { font: `700 11px ${SANS}`, colour: FOE[kind], spacing: 1.2, bloom: 0.4 });
    if (alive > 0) {
      glowText(c, `x${alive}`, x + w - 14, ry + 11, { font: `700 11px ${MONO}`, colour: INK.line, align: 'right', bloom: 0.5 });
    }
    glowText(c, spec.counter, x + 40, ry + 24, { font: `500 9.5px ${SANS}`, colour: INK.dim, spacing: 0.5, bloom: 0 });
  }
}

/** The card that introduces a hostile the first time it is drawn into the arena. */
export function drawThreatCard(c, card, time) {
  if (!card) return;
  const spec = FOES[card.kind];
  const w = 340;
  const x = ARENA.cx - w / 2;
  const y = ARENA.y + 96;
  const t = clamp(card.life / 0.4, 0, 1) * clamp((card.max - card.life) / 0.3, 0, 1);
  c.save();
  c.globalAlpha = clamp(t, 0, 1);
  panel(c, x, y, w, 74, { edge: fade(FOE[card.kind], 0.7), fill: 'rgba(8, 18, 38, 0.92)' });
  heading(c, 'NEW THREAT', x + 60, y + 22, INK.red);
  glowText(c, spec.name, x + 60, y + 44, { font: `700 20px ${SANS}`, colour: FOE[card.kind], spacing: 3, bloom: 1.1 });
  glowText(c, `COUNTER · ${spec.counter}`, x + 60, y + 62, { font: `600 10px ${SANS}`, colour: INK.line, spacing: 1, bloom: 0.4 });
  c.save();
  c.translate(x + 30, y + 40);
  c.scale(1.5, 1.5);
  badge(c, card.kind, 0, 0);
  c.restore();
  c.restore();
}
