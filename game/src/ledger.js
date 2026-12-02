// What already happened, in two panels: every payout the tolerance rule has made, and every
// life this run has lost. Both exist so a player never has to guess why a number moved.

import { INK, fade } from './palette.js';
import { glowText } from './neon.js';
import { bay, heading, BAY, MONO, SANS, formatClock } from './hud.js';
import { TOLERANCE } from './config.js';

/** TOLERANCE LEDGER: the last five payouts, newest first, each with the number it produced. */
export function drawLedger(c, run, y) {
  const { x, w } = BAY.right;
  const h = 32 + TOLERANCE.ledgerRows * 17;
  const top = bay(c, x, y, w, h, 'TOLERANCE LEDGER', { note: `LAST ${TOLERANCE.ledgerRows}` });
  if (run.ledger.length === 0) {
    glowText(c, 'NO PAYOUTS YET', x + 14, top + 12, { font: `500 9.5px ${SANS}`, colour: INK.faint, spacing: 0.4, bloom: 0 });
    return y + h;
  }
  for (let i = 0; i < run.ledger.length; i++) {
    const row = run.ledger[i];
    const ry = top + 12 + i * 17;
    c.globalAlpha = i === 0 ? 1 : 0.62;
    glowText(c, row.text, x + 14, ry, { font: `600 9.5px ${SANS}`, colour: row.colour, spacing: 0.3, bloom: i === 0 ? 0.5 : 0 });
    glowText(c, row.value, x + w - 14, ry, {
      font: `700 10px ${MONO}`, colour: row.value.startsWith('-') ? INK.red : INK.line, align: 'right', bloom: i === 0 ? 0.5 : 0,
    });
    c.globalAlpha = 1;
  }
  return y + h;
}

/** WHY YOU DIED: the causes, so the third criterion is answered on the sheet, not in the code. */
export function drawWhyYouDied(c, run, y) {
  const { x, w } = BAY.left;
  const h = 100;
  const top = bay(c, x, y, w, h, 'WHY YOU DIED', { titleColour: INK.red, note: `${run.deaths.length}/3`, noteColour: INK.red });
  if (run.deaths.length === 0) {
    glowText(c, 'NO LIVES LOST YET', x + 14, top + 14, { font: `600 10px ${SANS}`, colour: INK.good, spacing: 0.8, bloom: 0.3 });
    glowText(c, 'A HIT ALSO ERASES THE POT', x + 14, top + 30, { font: `500 9px ${SANS}`, colour: INK.faint, spacing: 0.4, bloom: 0 });
  } else {
    for (let i = 0; i < run.deaths.length; i++) {
      const d = run.deaths[i];
      const ry = top + 13 + i * 16;
      glowText(c, `W${String(d.wave).padStart(2, '0')}`, x + 14, ry, { font: `700 9.5px ${MONO}`, colour: INK.red, bloom: 0.3 });
      glowText(c, d.cause.replace(/^KILLED BY /, ''), x + 46, ry, { font: `600 9.5px ${SANS}`, colour: INK.dim, spacing: 0.3, bloom: 0 });
      glowText(c, formatClock(d.at), x + w - 14, ry, { font: `500 9px ${MONO}`, colour: INK.faint, align: 'right', bloom: 0 });
    }
  }
  glowText(c, 'R = INSTANT RESTART', x + 14, y + h - 12, { font: `700 9.5px ${MONO}`, colour: INK.cyan, bloom: 0.4 });
  return y + h;
}
