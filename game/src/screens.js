// Full-sheet screens: the refit choice between waves, the pause card, the game over report and
// the victory report. Each one is a drawing in the same hand as the HUD, and each one states
// numbers rather than adjectives.

import { VIEW, ARENA, RUN, CONTENT, WAVE_NAMES, ONE_RULE, TOLERANCE } from './config.js';
import { SHEET, INK, FOE, PILOT, fade } from './palette.js';
import { clamp, TAU } from './mathx.js';
import { glowText, polyPath } from './neon.js';
import { panel, heading, formatClock } from './hud.js';

const SANS = '"Helvetica Neue", Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const pad = (n, w) => String(Math.max(0, Math.floor(n))).padStart(w, '0');
const comma = (n) => Math.floor(n).toLocaleString('en-US');

function dim(c, alpha = 0.72) {
  c.fillStyle = `rgba(3, 9, 22, ${alpha})`;
  c.fillRect(0, 0, VIEW.w, VIEW.h);
}

/** The refit choice: three cards, each with what it gives and what it takes, both in numbers. */
export function drawRefitScreen(c, run, offers, hover, time) {
  dim(c, 0.80);
  heading(c, `WAVE ${pad(run.wave, 2)} CLEARED  ·  REFIT THE SHIP`, VIEW.w / 2, 150, INK.cyan, 13);
  c.textAlign = 'center';
  glowText(c, 'CHOOSE ONE REFIT', VIEW.w / 2, 198, { font: `700 36px ${SANS}`, colour: INK.line, align: 'center', spacing: 7, bloom: 1.1 });
  glowText(c, `EVERY REFIT COSTS SOMETHING · BANKED ${comma(run.score)} · NEXT: ${WAVE_NAMES[clamp(run.wave, 0, RUN.waves - 1)]}`, VIEW.w / 2, 228, {
    font: `600 12px ${SANS}`, colour: INK.dim, align: 'center', spacing: 1.4, bloom: 0,
  });

  const cw = 320;
  const ch = 268;
  const gap = 36;
  const total = offers.length * cw + (offers.length - 1) * gap;
  const x0 = VIEW.w / 2 - total / 2;
  for (let i = 0; i < offers.length; i++) {
    const r = offers[i];
    const x = x0 + i * (cw + gap);
    const y = 268;
    const on = hover === i;
    panel(c, x, y, cw, ch, {
      edge: on ? INK.cyan : fade(INK.cyan, 0.3),
      fill: on ? 'rgba(10, 32, 62, 0.95)' : 'rgba(6, 18, 40, 0.92)',
      width: on ? 2.2 : 1.2,
      cut: 14,
    });
    glowText(c, `[${i + 1}]`, x + 20, y + 32, { font: `700 15px ${MONO}`, colour: on ? INK.cyan : INK.faint, bloom: on ? 0.8 : 0 });
    glowText(c, r.tag, x + cw - 20, y + 32, { font: `700 10px ${SANS}`, colour: INK.gold, align: 'right', spacing: 1.8, bloom: 0.4 });
    glowText(c, r.name, x + 20, y + 76, { font: `700 23px ${SANS}`, colour: INK.line, spacing: 2, bloom: 0.9 });

    c.strokeStyle = fade(INK.line, 0.2);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + 20, y + 96.5);
    c.lineTo(x + cw - 20, y + 96.5);
    c.stroke();

    heading(c, 'GAIN', x + 20, y + 124, INK.faint, 9);
    glowText(c, r.gain, x + 20, y + 148, { font: `700 15px ${MONO}`, colour: INK.good, spacing: 0.3, bloom: 0.7 });
    heading(c, 'COST', x + 20, y + 186, INK.faint, 9);
    glowText(c, r.cost, x + 20, y + 210, { font: `700 15px ${MONO}`, colour: INK.red, spacing: 0.3, bloom: 0.7 });

    glowText(c, on ? 'CLICK OR PRESS TO FIT' : 'HOVER TO INSPECT', x + cw / 2, y + ch - 20, {
      font: `600 10px ${SANS}`, colour: on ? INK.cyan : INK.faint, align: 'center', spacing: 1.4, bloom: 0,
    });
  }

  glowText(c, `${CONTENT.upgrades} REFITS IN THE SHEET · NEVER THE SAME THREE TWICE`, VIEW.w / 2, 588, {
    font: `500 11px ${MONO}`, colour: INK.faint, align: 'center', spacing: 0.6, bloom: 0,
  });
}

/** One statistic in the end-of-run report: label above, value below, aligned on a column. */
function stat(c, x, y, label, value, colour = INK.line, big = false) {
  heading(c, label, x, y, INK.faint, 9);
  glowText(c, value, x, y + (big ? 34 : 26), {
    font: `700 ${big ? 30 : 20}px ${MONO}`, colour, spacing: 1, bloom: big ? 1 : 0.4,
  });
}

/** The shared body of the two end screens: the big number, the cause, and the statistics. */
function drawReport(c, run, opts) {
  dim(c, 0.62);
  const cx = VIEW.w / 2;
  panel(c, cx - 430, 120, 860, 500, { edge: fade(opts.accent, 0.6), fill: 'rgba(5, 13, 30, 0.95)', cut: 20, width: 2 });

  heading(c, opts.kicker, cx, 170, opts.accent, 12);
  glowText(c, opts.title, cx, 228, { font: `700 56px ${SANS}`, colour: opts.accent, align: 'center', spacing: 9, bloom: 1.3 });

  heading(c, 'FINAL SCORE', cx, 282, INK.faint, 11);
  glowText(c, pad(run.score, 7), cx, 348, { font: `700 76px ${MONO}`, colour: INK.line, align: 'center', spacing: 5, bloom: 1.4 });

  const best = run.score >= run.best;
  glowText(c, best ? `NEW BEST · PREVIOUS ${pad(run.prevBest, 7)}` : `BEST ${pad(run.best, 7)}`, cx, 376, {
    font: `600 13px ${MONO}`, colour: best ? INK.gold : INK.dim, align: 'center', spacing: 1.2, bloom: best ? 0.9 : 0,
  });

  // Criterion three: the run always ends with a stated reason.
  const cause = opts.cause ?? run.lastCause ?? 'RUN ENDED';
  panel(c, cx - 320, 398, 640, 44, { edge: fade(opts.accent, 0.45), fill: 'rgba(30, 6, 13, 0.8)' });
  glowText(c, cause.toUpperCase(), cx, 426, { font: `700 15px ${SANS}`, colour: opts.accent, align: 'center', spacing: 2.4, bloom: 1 });

  const cols = [cx - 384, cx - 192, cx, cx + 192];
  const y = 470;
  stat(c, cols[0], y, 'WAVE REACHED', `${pad(run.wave, 2)}/${RUN.waves}`);
  stat(c, cols[1], y, 'HOSTILES DOWN', String(run.kills));
  stat(c, cols[2], y, 'ACCURACY', `${run.shotsFired > 0 ? Math.round((run.shotsHit / run.shotsFired) * 100) : 0}%`);
  stat(c, cols[3], y, 'TIME SURVIVED', formatClock(run.elapsed));

  const y2 = 538;
  stat(c, cols[0], y2, 'BEST MULTIPLIER', `x${run.bestMult.toFixed(run.bestMult % 1 ? 1 : 0)}`, INK.gold);
  stat(c, cols[1], y2, 'CLOSE KILLS', `${run.closeKills}/${run.kills}`, INK.gold);
  stat(c, cols[2], y2, 'POT LOST TO HITS', comma(run.lostPot), INK.red);
  stat(c, cols[3], y2, 'REFITS FITTED', `${run.mods.taken.length}/${CONTENT.upgrades}`);

  glowText(c, 'PRESS  R  TO RUN IT AGAIN   ·   ESC FOR THE MAIN SHEET', cx, 648, {
    font: `600 13px ${SANS}`, colour: INK.dim, align: 'center', spacing: 2.6, bloom: 0.4,
  });
}

export function drawGameOver(c, run) {
  drawReport(c, run, { kicker: 'BREACH CONTAINED', title: 'RUN OVER', accent: INK.red });
}

export function drawVictory(c, run) {
  drawReport(c, run, {
    kicker: 'THE BLUEPRINT IS YOURS',
    title: 'ARCHITECT DOWN',
    accent: INK.good,
    cause: `ALL ${RUN.waves} WAVES CLEARED · ARCHITECT DESTROYED IN PHASE 3`,
  });
}

export function drawPause(c, run, audio) {
  dim(c, 0.74);
  const cx = VIEW.w / 2;
  panel(c, cx - 260, 230, 520, 320, { edge: fade(INK.cyan, 0.5), fill: 'rgba(5, 14, 32, 0.95)', cut: 16, width: 2 });
  heading(c, 'DRAWING HELD', cx, 278, INK.cyan, 11);
  glowText(c, 'PAUSED', cx, 336, { font: `700 48px ${SANS}`, colour: INK.line, align: 'center', spacing: 8, bloom: 1.2 });
  const lines = [
    ['P  or  ESC', 'RESUME'],
    ['R', 'RESTART THE RUN'],
    ['M', audio.muted ? 'SOUND: MUTED' : `SOUND: ON (${Math.round(audio.volume * 100)}%)`],
    ['[  /  ]', 'VOLUME DOWN / UP'],
    ['N', audio.musicOn ? 'MUSIC: ON' : 'MUSIC: OFF'],
    ['BACKSPACE', 'ABANDON TO MAIN SHEET'],
  ];
  for (let i = 0; i < lines.length; i++) {
    const y = 382 + i * 28;
    glowText(c, lines[i][0], cx - 180, y, { font: `700 13px ${MONO}`, colour: INK.cyan, bloom: 0.4 });
    glowText(c, lines[i][1], cx - 40, y, { font: `600 13px ${SANS}`, colour: INK.dim, spacing: 1, bloom: 0 });
  }
}

/** The attract sheet. Not a submitted screenshot, but the first thing a player ever sees. */
export function drawTitle(c, run, time, audio) {
  const cx = VIEW.w / 2;
  heading(c, 'A BREACH IN THE ARCHITECT’S OWN DRAWING', cx, 206, INK.cyan, 12);
  glowText(c, 'NEON BREACH', cx, 300, { font: `700 92px ${SANS}`, colour: INK.line, align: 'center', spacing: 16, bloom: 1.5 });
  glowText(c, ONE_RULE, cx, 346, {
    font: `700 15px ${SANS}`, colour: INK.gold, align: 'center', spacing: 1.4, bloom: 0.9,
  });
  const bands = TOLERANCE.bands.map((b) => `${b.name} x${b.mult}`).join('   ·   ');
  glowText(c, bands, cx, 370, { font: `600 12px ${MONO}`, colour: INK.dim, align: 'center', spacing: 0.8, bloom: 0 });

  panel(c, cx - 250, 404, 500, 62, { edge: fade(INK.cyan, 0.55) });
  glowText(c, 'PRESS  ENTER  OR  CLICK  TO BREACH', cx, 442, {
    font: `700 20px ${SANS}`, colour: INK.cyan, align: 'center', spacing: 4, bloom: 1.1 + Math.sin(time * 3) * 0.3,
  });

  const inv = `${CONTENT.waves} WAVES · ${CONTENT.foes} HOSTILE KINDS (${CONTENT.elites} ELITE) · ${CONTENT.weapons} GUNS · ${CONTENT.upgrades} REFITS · ${CONTENT.bossPhases}-PHASE BOSS`;
  glowText(c, inv, cx, 492, { font: `600 13px ${SANS}`, colour: INK.line, align: 'center', spacing: 2, bloom: 0.5 });
  glowText(c, 'WASD MOVE · MOUSE AIM · LMB FIRE · SPACE DASH & BANK · Q SWAP GUN · P PAUSE · R RESTART', cx, 520, {
    font: `500 11px ${MONO}`, colour: INK.dim, align: 'center', spacing: 0.6, bloom: 0,
  });
  glowText(c, `BEST ${pad(run.best, 7)}`, cx, 566, { font: `700 18px ${MONO}`, colour: INK.gold, align: 'center', spacing: 2, bloom: 0.8 });
  glowText(c, audio.muted ? 'M · SOUND MUTED' : `M · SOUND ON  ${Math.round(audio.volume * 100)}%`, cx, 596, {
    font: `600 11px ${MONO}`, colour: INK.faint, align: 'center', spacing: 1, bloom: 0,
  });
}

