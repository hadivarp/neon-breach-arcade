// The rule, drawn on the floor: the tolerance bands as dimension circles around the pilot, so
// "kill close" is something you can see rather than something you have to be told.

import { TOLERANCE } from './config.js';
import { INK, fade } from './palette.js';
import { TAU } from './mathx.js';

/** Faint drafting circles at each band's radius, labelled with what a kill inside it pays. */
export function drawToleranceRings(c, pilot, time) {
  c.save();
  c.translate(pilot.x, pilot.y);
  c.font = '600 9px ui-monospace, "SF Mono", Menlo, monospace';
  c.textAlign = 'center';
  for (const band of TOLERANCE.bands) {
    if (!Number.isFinite(band.within)) continue;
    const r = band.within * TOLERANCE.metre;
    c.strokeStyle = fade(band.colour, band.id === 'precision' ? 0.34 : 0.17);
    c.lineWidth = 1;
    c.setLineDash(band.id === 'precision' ? [3, 4] : [2, 7]);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = fade(band.colour, 0.5);
    c.fillText(`x${band.mult}`, 0, -r + 11);
  }
  c.restore();
}
