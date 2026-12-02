// The HUD frame: the two bands that top and tail the sheet, the pilot's meters, and the RISK
// module where the whole scoring rule is spelled out in numbers while you play.
// Criterion-one furniture lives here: score at the top, lives in a corner, wave number.

import { ARENA, VIEW, RUN, CONTENT, WEAPONS, RISK } from './config.js';
import { SHEET, INK, PILOT, FOE, fade } from './palette.js';
import { clamp, TAU } from './mathx.js';
import { glowText, capsulePath, polyPath, glowStroke } from './neon.js';

const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const SANS = '"Helvetica Neue", Arial, sans-serif';

const pad = (n, width) => String(Math.max(0, Math.floor(n))).padStart(width, '0');
const comma = (n) => Math.floor(n).toLocaleString('en-US');

/** A framed drafting panel: dark scrim, hairline rule, clipped corner. The HUD's only box. */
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

/** A small caps heading with wide tracking: every panel in the game is titled this way. */
export function heading(c, text, x, y, colour = INK.faint, size = 10, align = 'left') {
  glowText(c, text, x, y, { font: `600 ${size}px ${SANS}`, colour, spacing: 1.9, bloom: 0, align });
}

/** The top band: lives in the left corner, score dead centre, wave count in the right corner. */
export function drawTopBand(c, run, time) {
  c.fillStyle = SHEET.deep;
  c.fillRect(0, 0, VIEW.w, ARENA.y - 2);
  c.strokeStyle = fade(INK.cyan, 0.34);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(0, ARENA.y - 2.5);
  c.lineTo(VIEW.w, ARENA.y - 2.5);
  c.stroke();

  drawLivesCorner(c, run, time);
  drawScoreCentre(c, run, time);
  drawWaveCorner(c, run, time);
}

/** LIVES, counted as ships in the top-left corner, with the last cause of death beneath. */
function drawLivesCorner(c, run, time) {
  heading(c, 'LIVES', 26, 24);
  for (let i = 0; i < RUN.lives; i++) {
    const spent = i >= run.lives;
    const x = 26 + i * 26;
    const y = 46;
    c.save();
    c.translate(x + 8, y);
    c.globalAlpha = spent ? 0.22 : 1;
    const trace = () => polyPath(c, [[0, -10], [8, 9], [0, 4], [-8, 9]]);
    trace();
    c.fillStyle = spent ? 'transparent' : PILOT.fill;
    c.fill();
    glowStroke(c, trace, spent ? INK.faint : PILOT.hull, 2, spent ? 0 : 1);
    c.restore();
  }
  glowText(c, `CREDITS ${run.lives}`, 26 + RUN.lives * 26 + 8, 50, { font: `600 13px ${MONO}`, colour: INK.dim, bloom: 0 });

  // Criterion three: there is always a stated reason the last life ended.
  if (run.lastCause) {
    glowText(c, run.lastCause.toUpperCase(), 26, 72, { font: `600 11px ${SANS}`, colour: INK.red, spacing: 1.1, bloom: 0.5 });
  } else {
    glowText(c, 'NO LOSSES RECORDED', 26, 72, { font: `600 11px ${SANS}`, colour: INK.faint, spacing: 1.1, bloom: 0 });
  }
}

/** SCORE, large, at the top centre — with BEST under it and the banked/at-risk split. */
function drawScoreCentre(c, run, time) {
  const cx = VIEW.w / 2;
  heading(c, 'SCORE', cx, 22, INK.faint, 10, 'center');
  c.textAlign = 'center';
  const pulse = run.scorePop > 0 ? 1 + run.scorePop * 0.07 : 1;
  c.save();
  c.translate(cx, 62);
  c.scale(pulse, pulse);
  glowText(c, pad(run.score, 7), 0, 0, { font: `700 44px ${MONO}`, colour: INK.line, align: 'center', spacing: 2, bloom: 1.1 });
  c.restore();
  glowText(c, `BEST ${pad(run.best, 7)}`, cx, 80, { font: `600 11px ${MONO}`, colour: INK.faint, align: 'center', spacing: 1.2, bloom: 0 });
}

/** WAVE n/10 in the right corner, with the wave's name and a ten-step progress track. */
function drawWaveCorner(c, run, time) {
  const right = VIEW.w - 26;
  heading(c, 'WAVE', right, 22, INK.faint, 10, 'right');
  glowText(c, `${pad(run.wave, 2)} / ${RUN.waves}`, right, 54, { font: `700 30px ${MONO}`, colour: run.bossActive ? INK.red : INK.line, align: 'right', spacing: 1.4, bloom: 1 });
  glowText(c, run.waveName, right, 70, { font: `600 12px ${SANS}`, colour: INK.gold, align: 'right', spacing: 1.6, bloom: 0.4 });

  // The track: one pip per wave, the last one the boss.
  const w = 214;
  const x0 = right - w;
  const y = 78;
  for (let i = 0; i < RUN.waves; i++) {
    const pipW = w / RUN.waves - 4;
    const x = x0 + i * (w / RUN.waves);
    const done = i + 1 < run.wave;
    const now = i + 1 === run.wave;
    const boss = i + 1 === RUN.waves;
    c.fillStyle = now ? (boss ? INK.red : INK.cyan) : done ? fade(INK.cyan, 0.45) : fade(INK.line, 0.14);
    c.fillRect(x, y, pipW, 4);
    if (boss && !done) {
      c.fillStyle = now ? INK.red : fade(INK.red, 0.4);
      c.fillRect(x, y - 2, pipW, 8);
    }
  }
  glowText(c, run.bossActive ? 'ARCHITECT ENGAGED' : `${run.foesLeft} HOSTILES LEFT`, right - 232, 56, {
    font: `600 12px ${MONO}`, colour: run.bossActive ? INK.red : INK.dim, align: 'right', spacing: 1.2, bloom: 0.4,
  });
}

/** Hull, shield and dash, stacked bottom-left over the sheet where the eye already is. */
export function drawMeters(c, pilot, run, time) {
  const x = 30;
  const y = ARENA.bottom - 118;
  panel(c, x - 8, y - 22, 236, 116);

  bar(c, x, y, 200, 11, pilot.health / pilot.maxHealth, pilot.health <= 30 ? INK.red : INK.good, 'HULL', `${Math.ceil(pilot.health)}/${pilot.maxHealth}`);
  bar(c, x, y + 30, 200, 9, pilot.shield / pilot.maxShield, PILOT.shield, 'SHIELD', `${Math.ceil(pilot.shield)}/${pilot.maxShield}`);

  // Dash is a charge, not a bar: four ticks that fill is read faster than a sliver.
  heading(c, 'DASH', x, y + 58, INK.faint, 9);
  const ready = pilot.dashCool <= 0;
  const fill = ready ? 1 : 1 - pilot.dashCool / run.dashCooldown;
  for (let i = 0; i < 4; i++) {
    const on = fill > (i + 1) / 4 - 0.001;
    c.fillStyle = on ? (ready ? INK.cyan : fade(INK.cyan, 0.5)) : fade(INK.line, 0.14);
    c.fillRect(x + 42 + i * 18, y + 51, 14, 8);
  }
  glowText(c, ready ? 'READY · BANKS ½ POT' : 'CHARGING', x + 118, y + 59, {
    font: `600 10px ${MONO}`, colour: ready ? INK.gold : INK.faint, spacing: 0.8, bloom: ready ? 0.6 : 0,
  });

  const weapon = WEAPONS[run.weapon];
  glowText(c, weapon.name, x, y + 80, { font: `700 13px ${SANS}`, colour: INK.cyan, spacing: 1.6, bloom: 0.7 });
  glowText(c, weapon.line, x, y + 94, { font: `500 10px ${MONO}`, colour: INK.dim, spacing: 0.4, bloom: 0 });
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
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = fade(colour, 0.3);
    c.fillRect(x, y + 2, filled, h * 0.45);
    c.restore();
  }
  capsulePath(c, x, y + 2, w, h);
  c.strokeStyle = fade(colour, 0.5);
  c.lineWidth = 1;
  c.stroke();
}

/**
 * The RISK module: the game's one rule, shown as live arithmetic at the bottom centre.
 * POT is unbanked score, RISK is the multiplier every kill is paid at, and the line under it
 * says exactly what you stand to win and lose by holding on.
 */
export function drawRiskModule(c, run, time) {
  const w = 440;
  const x = VIEW.w / 2 - w / 2;
  const y = ARENA.bottom - 104;
  const hot = run.pot > 0;
  panel(c, x, y, w, 86, { edge: hot ? fade(INK.gold, 0.55) : fade(INK.cyan, 0.26), fill: hot ? 'rgba(26, 18, 4, 0.82)' : SHEET.scrim });

  heading(c, 'RISK', x + 16, y + 20, INK.faint);
  glowText(c, `x${run.risk}`, x + 58, y + 24, {
    font: `700 26px ${MONO}`, colour: run.risk > 1 ? INK.gold : INK.dim, spacing: 1, bloom: run.risk > 1 ? 1.1 : 0,
  });
  // The multiplier track: how far from the x25 ceiling, at a glance.
  const tw = 140;
  c.fillStyle = fade(INK.line, 0.12);
  c.fillRect(x + 126, y + 14, tw, 6);
  c.fillStyle = INK.gold;
  c.fillRect(x + 126, y + 14, tw * clamp((run.risk - 1) / (RISK.max - 1), 0, 1), 6);
  glowText(c, `CEILING x${RISK.max}`, x + 126, y + 34, { font: `500 9px ${MONO}`, colour: INK.faint, bloom: 0 });

  heading(c, 'POT · UNBANKED', x + w - 16, y + 20, INK.faint, 10, 'right');
  c.textAlign = 'right';
  glowText(c, comma(run.pot), x + w - 16, y + 46, {
    font: `700 28px ${MONO}`, colour: hot ? INK.gold : INK.faint, align: 'right', spacing: 1, bloom: hot ? 1.2 : 0,
  });

  const line = hot
    ? `${run.lastKillLabel} · SPACE BANKS ${Math.floor(run.pot * RISK.dashBankShare).toLocaleString('en-US')} NOW · ONE HIT LOSES ALL`
    : 'GRAZE RED FIRE AND KILL TO RAISE RISK · CLEAR THE WAVE TO BANK IT WHOLE';
  glowText(c, line, x + w / 2, y + 72, {
    font: `600 11px ${SANS}`, colour: hot ? INK.gold : INK.dim, align: 'center', spacing: 0.9, bloom: hot ? 0.8 : 0,
  });

  if (run.grazeFlash > 0) {
    glowText(c, `GRAZE +${RISK.grazeStep}`, x + w / 2, y - 10, {
      font: `700 15px ${SANS}`, colour: INK.cyan, align: 'center', spacing: 2, bloom: 1.3,
    });
  }
}

/** The bottom band: the drawing's title block, the content inventory and the control legend. */
export function drawBottomBand(c, run) {
  const y = ARENA.bottom + 2;
  c.fillStyle = SHEET.deep;
  c.fillRect(0, y, VIEW.w, VIEW.h - y);
  c.strokeStyle = fade(INK.cyan, 0.34);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(0, y + 0.5);
  c.lineTo(VIEW.w, y + 0.5);
  c.stroke();

  // Title block, bottom-left, as a drawing sheet carries it.
  glowText(c, 'NEON BREACH', 26, y + 26, { font: `700 17px ${SANS}`, colour: INK.line, spacing: 3.4, bloom: 0.8 });
  glowText(c, `SHEET 1 OF 1 · REV ${pad(run.wave, 2)} · SCALE 1:1`, 26, y + 44, {
    font: `500 10px ${MONO}`, colour: INK.faint, spacing: 0.6, bloom: 0,
  });

  const inv = `${CONTENT.waves} WAVES · ${CONTENT.foes} HOSTILE TYPES · ${CONTENT.elites} ELITE · ${CONTENT.weapons} GUNS · ${CONTENT.upgrades} REFITS · ${CONTENT.bossPhases}-PHASE BOSS`;
  glowText(c, inv, VIEW.w / 2, y + 26, { font: `600 11px ${SANS}`, colour: INK.gold, align: 'center', spacing: 1.5, bloom: 0.5 });
  glowText(c, 'WASD MOVE · MOUSE AIM · LMB FIRE · SPACE DASH & BANK · Q SWAP GUN · P PAUSE · R RESTART', VIEW.w / 2, y + 46, {
    font: `500 10px ${MONO}`, colour: INK.dim, align: 'center', spacing: 0.5, bloom: 0,
  });
}

/** The boss's health bar: only ever on screen when THE ARCHITECT is. */
export function drawBossBar(c, boss, time) {
  const w = 620;
  const x = VIEW.w / 2 - w / 2;
  const y = ARENA.y + 18;
  panel(c, x - 12, y - 24, w + 24, 56, { edge: fade(INK.red, 0.5), fill: 'rgba(28, 6, 12, 0.84)' });
  glowText(c, boss.name, VIEW.w / 2, y - 6, { font: `700 15px ${SANS}`, colour: INK.red, align: 'center', spacing: 4.2, bloom: 1.1 });
  glowText(c, `PHASE ${boss.phase + 1} / 3`, x + w, y - 6, { font: `600 11px ${MONO}`, colour: INK.gold, align: 'right', bloom: 0.5 });
  glowText(c, boss.phaseName, x, y - 6, { font: `600 11px ${SANS}`, colour: INK.gold, spacing: 1.2, bloom: 0.5 });

  const t = clamp(boss.hp / boss.maxHp, 0, 1);
  c.fillStyle = fade(INK.line, 0.1);
  c.fillRect(x, y + 4, w, 12);
  c.fillStyle = INK.red;
  c.fillRect(x, y + 4, w * t, 12);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = fade(INK.red, 0.35);
  c.fillRect(x, y + 4, w * t, 5);
  c.globalCompositeOperation = 'source-over';
  // Phase thresholds marked on the bar, so the next transition is never a surprise.
  for (const mark of [0.66, 0.33]) {
    c.fillStyle = fade(INK.line, 0.6);
    c.fillRect(x + w * mark - 1, y + 1, 2, 18);
  }
  c.strokeStyle = fade(INK.red, 0.6);
  c.lineWidth = 1;
  c.strokeRect(x + 0.5, y + 4.5, w - 1, 11);
  glowText(c, `${Math.ceil(boss.hp)} / ${boss.maxHp}`, VIEW.w / 2, y + 30, {
    font: `600 10px ${MONO}`, colour: INK.dim, align: 'center', bloom: 0,
  });
}

/**
 * The fitted-refit strip, bottom-right: what this run has become, in the same words the choice
 * screen used. It is the only place the build is written down, so it never leaves the sheet.
 */
export function drawRefitStrip(c, run, refits) {
  const taken = run.mods.taken;
  const w = 232;
  const rowH = 20;
  const h = 34 + Math.max(1, taken.length) * rowH;
  const x = ARENA.right - w - 12;
  const y = ARENA.bottom - h - 12;
  panel(c, x, y, w, h);
  heading(c, 'FITTED REFITS', x + 14, y + 20, INK.cyan);
  glowText(c, `${taken.length}/${CONTENT.upgrades}`, x + w - 14, y + 20, {
    font: `700 10px ${MONO}`, colour: INK.line, align: 'right', bloom: 0.4,
  });
  if (taken.length === 0) {
    glowText(c, 'NONE · FIRST CHOICE AFTER WAVE 2', x + 14, y + 40, { font: `500 9.5px ${SANS}`, colour: INK.faint, spacing: 0.4, bloom: 0 });
    return;
  }
  for (let i = 0; i < taken.length; i++) {
    const refit = refits.find((r) => r.id === taken[i]);
    if (!refit) continue;
    const ry = y + 34 + i * rowH;
    c.fillStyle = fade(INK.gold, 0.16);
    c.fillRect(x + 14, ry, 4, 12);
    glowText(c, refit.name, x + 24, ry + 10, { font: `600 10px ${SANS}`, colour: INK.line, spacing: 0.9, bloom: 0.3 });
    glowText(c, refit.tag, x + w - 14, ry + 10, { font: `700 9px ${SANS}`, colour: INK.gold, align: 'right', spacing: 1, bloom: 0 });
  }
}
