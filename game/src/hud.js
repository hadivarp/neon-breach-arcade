// The instrument frame around the sheet: the band across the top, the pilot's meters and the
// TOLERANCE module where the whole scoring rule is spelled out in live arithmetic.
// Criterion-one furniture lives here: score at the top, lives in a corner, wave number.

import { ARENA, VIEW, RUN, CONTENT, WEAPONS, TOLERANCE, ONE_RULE } from './config.js';
import { SHEET, INK, PILOT, fade } from './palette.js';
import { clamp } from './mathx.js';
import { glowText, capsulePath, polyPath, glowStroke } from './neon.js';

export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
export const SANS = '"Helvetica Neue", Arial, sans-serif';

/** The two instrument columns and the strip under the sheet, as one set of numbers. */
export const BAY = {
  left: { x: 16, w: 248 },
  right: { x: VIEW.w - 264, w: 248 },
  strip: { y: ARENA.bottom + 4, h: VIEW.h - ARENA.bottom - 8 },
};

const pad = (n, width) => String(Math.max(0, Math.floor(n))).padStart(width, '0');
export const comma = (n) => Math.floor(n).toLocaleString('en-US');

/** A framed drafting panel: dark scrim, hairline rule, one clipped corner. */
export function panel(c, x, y, w, h, opts = {}) {
  const cut = opts.cut ?? 9;
  const trace = () => polyPath(c, [
    [x + cut, y], [x + w, y], [x + w, y + h - cut], [x + w - cut, y + h], [x, y + h], [x, y + cut],
  ]);
  trace();
  c.fillStyle = opts.fill ?? SHEET.scrim;
  c.fill();
  trace();
  c.strokeStyle = opts.edge ?? fade(INK.cyan, 0.3);
  c.lineWidth = opts.width ?? 1.2;
  c.stroke();
}

/** A small-caps heading with wide tracking: every panel in the game is titled this way. */
export function heading(c, text, x, y, colour = INK.faint, size = 10, align = 'left') {
  glowText(c, text, x, y, { font: `600 ${size}px ${SANS}`, colour, spacing: 1.9, bloom: 0, align });
}

/** A titled panel: the frame, the heading, its rule, and the y the body starts at. */
export function bay(c, x, y, w, h, title, opts = {}) {
  panel(c, x, y, w, h, opts);
  heading(c, title, x + 14, y + 20, opts.titleColour ?? INK.cyan);
  if (opts.note) {
    glowText(c, opts.note, x + w - 14, y + 20, {
      font: `700 10px ${MONO}`, colour: opts.noteColour ?? INK.line, align: 'right', bloom: 0.4,
    });
  }
  c.strokeStyle = fade(INK.cyan, 0.2);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 14, y + 28.5);
  c.lineTo(x + w - 14, y + 28.5);
  c.stroke();
  return y + 34;
}

/** The top band: lives in the left corner, score dead centre, wave count in the right corner. */
export function drawTopBand(c, run, time) {
  c.fillStyle = SHEET.deep;
  c.fillRect(0, 0, VIEW.w, ARENA.y - 2);
  drawLivesCorner(c, run);
  drawScoreCentre(c, run);
  drawWaveCorner(c, run);
  drawRuleBanner(c, run, time);
}

/** LIVES, counted as ships in the top-left corner. */
function drawLivesCorner(c, run) {
  heading(c, 'LIVES', 22, 24);
  for (let i = 0; i < RUN.lives; i++) {
    const spent = i >= run.lives;
    c.save();
    c.translate(30 + i * 26, 46);
    const trace = () => polyPath(c, [[0, -10], [8, 9], [0, 4], [-8, 9]]);
    if (!spent) {
      trace();
      c.fillStyle = PILOT.fill;
      c.fill();
    }
    glowStroke(c, trace, spent ? 'rgba(150,180,210,0.30)' : PILOT.hull, 2, spent ? 0 : 1);
    c.restore();
  }
  glowText(c, `CREDITS ${run.lives}`, 30 + RUN.lives * 26 + 6, 50, { font: `600 13px ${MONO}`, colour: INK.dim, bloom: 0 });
  glowText(c, `${run.kindsMet} OF ${CONTENT.foes} HOSTILE KINDS MET`, 22, 72, {
    font: `600 11px ${SANS}`, colour: INK.gold, spacing: 1.1, bloom: 0.4,
  });
}

/** SCORE, large, at the top centre, with BEST under it. */
function drawScoreCentre(c, run) {
  const cx = VIEW.w / 2;
  heading(c, 'SCORE', cx, 20, INK.faint, 10, 'center');
  const pulse = run.scorePop > 0 ? 1 + run.scorePop * 0.06 : 1;
  c.save();
  c.translate(cx, 60);
  c.scale(pulse, pulse);
  glowText(c, pad(run.score, 7), 0, 0, { font: `700 44px ${MONO}`, colour: INK.line, align: 'center', spacing: 2, bloom: 1.1 });
  c.restore();
  glowText(c, `BEST ${pad(run.best, 7)}`, cx, 78, { font: `600 11px ${MONO}`, colour: INK.faint, align: 'center', spacing: 1.2, bloom: 0 });
}

/** WAVE n/10 in the right corner, with its name and a ten-step progress track. */
function drawWaveCorner(c, run) {
  const right = VIEW.w - 22;
  heading(c, 'WAVE', right, 20, INK.faint, 10, 'right');
  glowText(c, `${pad(run.wave, 2)} / ${RUN.waves}`, right, 52, {
    font: `700 30px ${MONO}`, colour: run.bossActive ? INK.red : INK.line, align: 'right', spacing: 1.4, bloom: 1,
  });
  glowText(c, run.waveName, right, 68, { font: `600 12px ${SANS}`, colour: INK.gold, align: 'right', spacing: 1.6, bloom: 0.4 });
  const w = 214;
  const x0 = right - w;
  for (let i = 0; i < RUN.waves; i++) {
    const pipW = w / RUN.waves - 4;
    const x = x0 + i * (w / RUN.waves);
    const done = i + 1 < run.wave;
    const now = i + 1 === run.wave;
    const boss = i + 1 === RUN.waves;
    c.fillStyle = now ? (boss ? INK.red : INK.cyan) : done ? fade(INK.cyan, 0.5) : fade(INK.line, 0.14);
    c.fillRect(x, boss ? 74 : 76, pipW, boss ? 8 : 4);
  }
  glowText(c, run.bossActive ? 'ARCHITECT ENGAGED' : `${run.foesLeft} HOSTILES LEFT`, right - 230, 52, {
    font: `600 12px ${MONO}`, colour: run.bossActive ? INK.red : INK.dim, align: 'right', spacing: 1.2, bloom: 0.4,
  });
}

/** The one rule, written across the sheet where it cannot be missed. */
function drawRuleBanner(c, run, time) {
  const y = ARENA.y - 32;
  panel(c, 16, y, VIEW.w - 32, 28, { edge: fade(INK.gold, 0.5), fill: 'rgba(30, 22, 4, 0.9)', cut: 7 });
  glowText(c, 'ONE RULE', 30, y + 19, { font: `700 11px ${SANS}`, colour: INK.gold, spacing: 2, bloom: 0.5 });
  glowText(c, ONE_RULE, VIEW.w / 2, y + 19, {
    font: `700 14px ${SANS}`, colour: INK.line, align: 'center', spacing: 1.5, bloom: 0.8,
  });
  glowText(c, `STREAK x${(1 + run.streak * TOLERANCE.streakStep * run.mods.streakMul).toFixed(2)}`, VIEW.w - 30, y + 19, {
    font: `700 11px ${MONO}`, colour: run.streak > 0 ? INK.gold : INK.faint, align: 'right', bloom: run.streak > 0 ? 0.6 : 0,
  });
}

/** Hull, shield, dash and the gun, at the foot of the left column. */
export function drawMeters(c, pilot, run) {
  const { x, w } = BAY.left;
  const h = 124;
  const y = ARENA.bottom - h;
  panel(c, x, y, w, h);
  const bx = x + 14;
  const bw = w - 28;
  bar(c, bx, y + 22, bw, 11, pilot.health / pilot.maxHealth, pilot.health <= 30 ? INK.red : INK.good, 'HULL', `${Math.ceil(pilot.health)}/${Math.round(pilot.maxHealth)}`);
  bar(c, bx, y + 52, bw, 9, pilot.maxShield > 0 ? pilot.shield / pilot.maxShield : 0, PILOT.shield, 'SHIELD', `${Math.ceil(pilot.shield)}/${Math.round(pilot.maxShield)}`);
  heading(c, 'DASH', bx, y + 80, INK.faint, 9);
  const ready = pilot.dashCool <= 0;
  const fill = ready ? 1 : 1 - pilot.dashCool / run.dashCooldown;
  for (let i = 0; i < 4; i++) {
    c.fillStyle = fill > (i + 1) / 4 - 0.001 ? (ready ? INK.cyan : fade(INK.cyan, 0.5)) : fade(INK.line, 0.14);
    c.fillRect(bx + 42 + i * 16, y + 73, 12, 8);
  }
  glowText(c, ready ? 'BANKS ½ POT' : 'CHARGING', bx + 112, y + 81, {
    font: `600 10px ${MONO}`, colour: ready ? INK.gold : INK.faint, bloom: ready ? 0.5 : 0,
  });
  const weapon = WEAPONS[run.weapon];
  glowText(c, weapon.name, bx, y + 102, { font: `700 13px ${SANS}`, colour: INK.cyan, spacing: 1.4, bloom: 0.7 });
  glowText(c, weapon.line, bx, y + 115, { font: `500 10px ${MONO}`, colour: INK.dim, bloom: 0 });
}

/** One labelled meter: tracking label left, value right, filled capsule under both. */
function bar(c, x, y, w, h, t, colour, label, value) {
  heading(c, label, x, y - 4, INK.faint, 9);
  glowText(c, value, x + w, y - 4, { font: `600 10px ${MONO}`, colour: INK.dim, align: 'right', bloom: 0 });
  capsulePath(c, x, y + 2, w, h);
  c.fillStyle = fade(INK.line, 0.10);
  c.fill();
  const filled = clamp(t, 0, 1) * w;
  if (filled > 1) {
    c.save();
    capsulePath(c, x, y + 2, w, h);
    c.clip();
    c.fillStyle = colour;
    c.fillRect(x, y + 2, filled, h);
    c.restore();
  }
  capsulePath(c, x, y + 2, w, h);
  c.strokeStyle = fade(colour, 0.5);
  c.lineWidth = 1;
  c.stroke();
}

/**
 * The TOLERANCE module under the sheet: the pot at stake, the band the last kill was measured
 * in, and the arithmetic that produced it. This is the scoring rule, written out live.
 */
export function drawToleranceModule(c, run) {
  const x = ARENA.x;
  const w = ARENA.w;
  const y = BAY.strip.y;
  const h = BAY.strip.h;
  const hot = run.pot > 0;
  panel(c, x, y, w, h, {
    edge: hot ? fade(INK.gold, 0.55) : fade(INK.cyan, 0.26),
    fill: hot ? 'rgba(26, 18, 4, 0.86)' : SHEET.scrim,
  });

  heading(c, 'POT · UNBANKED', x + 16, y + 20, INK.faint);
  glowText(c, comma(run.pot), x + 16, y + 52, {
    font: `700 32px ${MONO}`, colour: hot ? INK.gold : INK.faint, spacing: 1, bloom: hot ? 1.2 : 0,
  });

  // The four bands, drawn as the gauge they are, with the last kill's band lit.
  const gx = x + 230;
  const gw = w - 246;
  heading(c, 'TOLERANCE BANDS · MEASURED FROM THE PILOT', gx, y + 20, INK.faint);
  const bands = TOLERANCE.bands;
  const cellW = gw / bands.length;
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    const lit = run.lastBand && run.lastBand.id === band.id;
    const bxp = gx + i * cellW;
    c.fillStyle = lit ? fade(band.colour, 0.3) : 'rgba(255,255,255,0.045)';
    c.fillRect(bxp, y + 28, cellW - 6, 26);
    c.strokeStyle = lit ? band.colour : fade(INK.line, 0.2);
    c.lineWidth = lit ? 1.8 : 1;
    c.strokeRect(bxp + 0.5, y + 28.5, cellW - 7, 25);
    glowText(c, band.name, bxp + 8, y + 40, { font: `700 10.5px ${SANS}`, colour: lit ? band.colour : INK.faint, spacing: 0.9, bloom: lit ? 0.8 : 0 });
    glowText(c, Number.isFinite(band.within) ? `≤${band.within.toFixed(1)}m` : 'BEYOND', bxp + 8, y + 50, {
      font: `500 8.5px ${MONO}`, colour: INK.faint, bloom: 0,
    });
    glowText(c, `x${band.mult}`, bxp + cellW - 14, y + 45, { font: `700 14px ${MONO}`, colour: lit ? band.colour : INK.faint, align: 'right', bloom: lit ? 0.9 : 0 });
  }

  const streak = 1 + run.streak * TOLERANCE.streakStep * run.mods.streakMul;
  const line = run.lastBand
    ? `LAST KILL ${run.lastBand.m.toFixed(1)} m = ${run.lastBand.name} x${run.lastBand.mult} x STREAK ${streak.toFixed(2)} = x${(run.lastBand.mult * streak).toFixed(1)}  ·  SPACE BANKS ${comma(run.pot * TOLERANCE.dashBankShare)}`
    : 'NO KILL MEASURED YET · CLEAR THE WAVE TO BANK THE POT WHOLE';
  glowText(c, line, gx + gw, y + 68, {
    font: `600 11px ${MONO}`, colour: hot ? INK.gold : INK.dim, align: 'right', bloom: hot ? 0.7 : 0,
  });
}

/** The drawing's title block, bottom-left, and its content inventory, bottom-right. */
export function drawTitleBlock(c, run) {
  const L = BAY.left;
  const R = BAY.right;
  const y = BAY.strip.y;
  const h = BAY.strip.h;
  panel(c, L.x, y, L.w, h);
  glowText(c, 'NEON BREACH', L.x + 14, y + 26, { font: `700 17px ${SANS}`, colour: INK.line, spacing: 2.8, bloom: 0.8 });
  glowText(c, `SHEET 1 OF 1 · REV ${pad(run.wave, 2)} · SCALE 1:1`, L.x + 14, y + 44, {
    font: `500 9.5px ${MONO}`, colour: INK.faint, bloom: 0,
  });
  glowText(c, `ELAPSED ${formatClock(run.elapsed)} · ACCURACY ${run.shotsFired > 0 ? Math.round((run.shotsHit / run.shotsFired) * 100) : 0}%`, L.x + 14, y + 60, {
    font: `500 9.5px ${MONO}`, colour: INK.dim, bloom: 0,
  });

  panel(c, R.x, y, R.w, h);
  heading(c, 'IN THE SHEET', R.x + 14, y + 18, INK.faint, 9);
  const rows = [
    [`${CONTENT.waves} WAVES`, `${CONTENT.foes} HOSTILE KINDS`],
    [`${CONTENT.elites} OF THEM ELITE`, `${CONTENT.weapons} GUNS`],
    [`${CONTENT.upgrades} REFITS`, `${CONTENT.bossPhases}-PHASE BOSS`],
  ];
  for (let i = 0; i < rows.length; i++) {
    glowText(c, rows[i][0], R.x + 14, y + 34 + i * 14, { font: `600 10px ${SANS}`, colour: INK.gold, spacing: 0.8, bloom: 0.3 });
    glowText(c, rows[i][1], R.x + R.w - 14, y + 34 + i * 14, { font: `600 10px ${SANS}`, colour: INK.gold, align: 'right', spacing: 0.8, bloom: 0.3 });
  }
}

/** Controls, in the left column: a new player should never have to guess. */
export function drawControls(c, y) {
  const { x, w } = BAY.left;
  const h = 104;
  const top = bay(c, x, y, w, h, 'CONTROLS');
  const rows = [
    ['WASD', 'MOVE'], ['MOUSE', 'AIM · LMB FIRE'], ['SPACE', 'DASH · BANKS ½ POT'],
    ['Q', 'SWAP GUN'], ['R', 'INSTANT RESTART'],
  ];
  for (let i = 0; i < rows.length; i++) {
    glowText(c, rows[i][0], x + 14, top + 12 + i * 13, { font: `700 9.5px ${MONO}`, colour: INK.cyan, bloom: 0 });
    glowText(c, rows[i][1], x + 78, top + 12 + i * 13, { font: `500 9.5px ${SANS}`, colour: INK.dim, spacing: 0.4, bloom: 0 });
  }
  return y + h;
}

/** The boss's health bar: only ever on screen when THE ARCHITECT is. */
export function drawBossBar(c, boss) {
  const w = ARENA.w - 40;
  const x = ARENA.x + 20;
  const y = ARENA.y + 30;
  panel(c, x - 10, y - 22, w + 20, 52, { edge: fade(INK.red, 0.5), fill: 'rgba(28, 6, 12, 0.86)' });
  glowText(c, boss.name, x + w / 2, y - 6, { font: `700 14px ${SANS}`, colour: INK.red, align: 'center', spacing: 3.6, bloom: 1.1 });
  glowText(c, `PHASE ${boss.phase + 1}/3`, x + w, y - 6, { font: `600 10px ${MONO}`, colour: INK.gold, align: 'right', bloom: 0.5 });
  glowText(c, boss.phaseName, x, y - 6, { font: `600 10px ${SANS}`, colour: INK.gold, spacing: 1, bloom: 0.5 });
  const t = clamp(boss.hp / boss.maxHp, 0, 1);
  c.fillStyle = fade(INK.line, 0.1);
  c.fillRect(x, y + 4, w, 12);
  c.fillStyle = INK.red;
  c.fillRect(x, y + 4, w * t, 12);
  for (const mark of [0.66, 0.33]) {
    c.fillStyle = fade(INK.line, 0.6);
    c.fillRect(x + w * mark - 1, y + 1, 2, 18);
  }
  c.strokeStyle = fade(INK.red, 0.6);
  c.lineWidth = 1;
  c.strokeRect(x + 0.5, y + 4.5, w - 1, 11);
  glowText(c, `${Math.ceil(boss.hp)} / ${boss.maxHp}`, x + w / 2, y + 26, { font: `600 10px ${MONO}`, colour: INK.dim, align: 'center', bloom: 0 });
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
