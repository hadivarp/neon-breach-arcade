// What happens next, in two panels: the wave the sheet is about to draw, and the refits this
// run is carrying. Together they say where a run is going and what it has become.

import { RUN, CONTENT, BOSS, WAVE_NAMES, FOES } from './config.js';
import { INK, FOE, fade } from './palette.js';
import { glowText } from './neon.js';
import { bay, heading, BAY, MONO, SANS } from './hud.js';
import { WAVE_PLAN, isRefitWave } from './waves.js';

/** NEXT UP: the coming wave, what is in it, and whether a refit is offered first. */
export function drawNextUp(c, run, y) {
  const { x, w } = BAY.right;
  const h = 92;
  const next = run.wave + 1;
  const boss = next >= RUN.waves;
  const top = bay(c, x, y, w, h, 'NEXT UP', {
    titleColour: boss ? INK.red : INK.cyan,
    note: run.bossActive ? '' : isRefitWave(run.wave) ? 'REFIT FIRST' : 'NO REFIT',
    noteColour: isRefitWave(run.wave) ? INK.good : INK.faint,
  });

  if (run.bossActive) {
    glowText(c, 'FINAL AUDIT', x + 14, top + 16, { font: `700 15px ${SANS}`, colour: INK.red, spacing: 1.6, bloom: 0.9 });
    glowText(c, 'NO WAVE AFTER THIS ONE', x + 14, top + 32, { font: `500 9.5px ${SANS}`, colour: INK.dim, spacing: 0.4, bloom: 0 });
    glowText(c, 'KILL THE ARCHITECT TO CLOSE THE SHEET', x + 14, top + 46, { font: `500 9px ${SANS}`, colour: INK.faint, spacing: 0.3, bloom: 0 });
    return y + h;
  }

  const label = boss ? BOSS.name : `WAVE ${String(next).padStart(2, '0')} · ${WAVE_NAMES[next - 1]}`;
  glowText(c, label, x + 14, top + 16, {
    font: `700 ${boss ? 15 : 13}px ${SANS}`, colour: boss ? INK.red : INK.line, spacing: 1.4, bloom: 0.7,
  });
  if (boss) {
    glowText(c, `${BOSS.phaseAt.length + 1} PHASES · ${BOSS.hp} HULL`, x + 14, top + 32, {
      font: `600 9.5px ${MONO}`, colour: INK.gold, bloom: 0.3,
    });
  } else {
    // The roster, as kinds and counts: a player can see a brute coming before it arrives.
    const tally = new Map();
    for (const batch of WAVE_PLAN[next - 1] ?? []) tally.set(batch.kind, (tally.get(batch.kind) ?? 0) + batch.count);
    let i = 0;
    for (const [kind, count] of tally) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      glowText(c, `${count}x ${FOES[kind].name}`, x + 14 + col * 110, top + 32 + row * 14, {
        font: `600 9.5px ${SANS}`, colour: FOE[kind] ?? INK.dim, spacing: 0.3, bloom: 0,
      });
      i++;
    }
  }
  return y + h;
}

/** FITTED REFITS: what this run has become, in the words the choice screen used. */
export function drawRefitStrip(c, run, refits, y) {
  const { x, w } = BAY.right;
  const taken = run.mods.taken;
  const rows = Math.max(1, taken.length);
  const h = 34 + rows * 17;
  const top = bay(c, x, y, w, h, 'FITTED REFITS', { note: `${taken.length}/${CONTENT.upgrades}` });
  if (taken.length === 0) {
    glowText(c, 'NONE · FIRST CHOICE AFTER WAVE 2', x + 14, top + 12, { font: `500 9.5px ${SANS}`, colour: INK.faint, spacing: 0.4, bloom: 0 });
    return y + h;
  }
  for (let i = 0; i < taken.length; i++) {
    const refit = refits.find((r) => r.id === taken[i]);
    if (!refit) continue;
    const ry = top + 12 + i * 17;
    c.fillStyle = fade(INK.gold, 0.3);
    c.fillRect(x + 14, ry - 8, 3, 10);
    glowText(c, refit.name, x + 23, ry, { font: `600 10px ${SANS}`, colour: INK.line, spacing: 0.7, bloom: 0.2 });
    glowText(c, refit.tag, x + w - 14, ry, { font: `700 9px ${SANS}`, colour: INK.gold, align: 'right', spacing: 0.9, bloom: 0 });
  }
  return y + h;
}
