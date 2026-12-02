// The arena is a drawing: THE ARCHITECT's blueprint of the room you are standing in.
// Everything here is drafting furniture — grid, dimension lines, registration marks, the
// revision hatch where the next wave will breach. None of it ever uses red: red is danger.

import { ARENA, VIEW } from './config.js';
import { SHEET, INK, fade } from './palette.js';
import { TAU } from './mathx.js';

const MINOR = 24;
const MAJOR = 120;

/** The static sheet, baked once into an offscreen canvas: grid and furniture never animate. */
export function bakeSheet() {
  const sheet = document.createElement('canvas');
  sheet.width = VIEW.w;
  sheet.height = VIEW.h;
  const c = sheet.getContext('2d');

  const wash = c.createRadialGradient(ARENA.cx, ARENA.cy, 60, ARENA.cx, ARENA.cy, ARENA.w * 0.72);
  wash.addColorStop(0, SHEET.wash);
  wash.addColorStop(0.55, SHEET.base);
  wash.addColorStop(1, SHEET.deep);
  c.fillStyle = wash;
  c.fillRect(0, 0, VIEW.w, VIEW.h);

  c.save();
  c.beginPath();
  c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  c.clip();

  c.lineWidth = 1;
  c.strokeStyle = SHEET.gridMinor;
  c.beginPath();
  for (let x = ARENA.x; x <= ARENA.right; x += MINOR) {
    c.moveTo(Math.round(x) + 0.5, ARENA.y);
    c.lineTo(Math.round(x) + 0.5, ARENA.bottom);
  }
  for (let y = ARENA.y; y <= ARENA.bottom; y += MINOR) {
    c.moveTo(ARENA.x, Math.round(y) + 0.5);
    c.lineTo(ARENA.right, Math.round(y) + 0.5);
  }
  c.stroke();

  c.strokeStyle = SHEET.gridMajor;
  c.beginPath();
  for (let x = ARENA.x; x <= ARENA.right; x += MAJOR) {
    c.moveTo(Math.round(x) + 0.5, ARENA.y);
    c.lineTo(Math.round(x) + 0.5, ARENA.bottom);
  }
  for (let y = ARENA.y; y <= ARENA.bottom; y += MAJOR) {
    c.moveTo(ARENA.x, Math.round(y) + 0.5);
    c.lineTo(ARENA.right, Math.round(y) + 0.5);
  }
  c.stroke();

  drawCentreMarks(c);
  drawDimensionLines(c);
  c.restore();

  drawFence(c);
  drawCorners(c);
  return sheet;
}

/** The sheet's centre cross and its quarter ticks: a drawing always says where its middle is. */
function drawCentreMarks(c) {
  c.strokeStyle = SHEET.ruleFaint;
  c.lineWidth = 1;
  c.setLineDash([9, 7]);
  c.beginPath();
  c.moveTo(ARENA.cx, ARENA.y);
  c.lineTo(ARENA.cx, ARENA.bottom);
  c.moveTo(ARENA.x, ARENA.cy);
  c.lineTo(ARENA.right, ARENA.cy);
  c.stroke();
  c.setLineDash([]);

  c.strokeStyle = fade(INK.cyan, 0.13);
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(ARENA.cx, ARENA.cy, 96, 0, TAU);
  c.moveTo(ARENA.cx - 18, ARENA.cy);
  c.lineTo(ARENA.cx + 18, ARENA.cy);
  c.moveTo(ARENA.cx, ARENA.cy - 18);
  c.lineTo(ARENA.cx, ARENA.cy + 18);
  c.stroke();
}

/** Dimension lines with arrow ticks along the top and left edges, labelled in arena units. */
function drawDimensionLines(c) {
  c.strokeStyle = SHEET.ruleFaint;
  c.fillStyle = fade(INK.line, 0.30);
  c.lineWidth = 1;
  c.font = '500 10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  c.textBaseline = 'middle';

  const top = ARENA.y + 20;
  c.beginPath();
  c.moveTo(ARENA.x + 34, top);
  c.lineTo(ARENA.right - 34, top);
  for (const x of [ARENA.x + 34, ARENA.right - 34]) {
    c.moveTo(x, top - 5);
    c.lineTo(x, top + 5);
  }
  c.stroke();
  c.textAlign = 'center';
  c.fillText(`${ARENA.w} U`, ARENA.cx, top - 8);

  const left = ARENA.x + 20;
  c.beginPath();
  c.moveTo(left, ARENA.y + 44);
  c.lineTo(left, ARENA.bottom - 34);
  for (const y of [ARENA.y + 44, ARENA.bottom - 34]) {
    c.moveTo(left - 5, y);
    c.lineTo(left + 5, y);
  }
  c.stroke();
  c.save();
  c.translate(left - 8, ARENA.cy);
  c.rotate(-Math.PI / 2);
  c.fillText(`${ARENA.h} U`, 0, 0);
  c.restore();
}

/** The fence: a heavy double rule, the one line in the drawing the pilot cannot cross. */
function drawFence(c) {
  c.strokeStyle = fade(INK.cyan, 0.55);
  c.lineWidth = 2;
  c.strokeRect(ARENA.x + 0.5, ARENA.y + 0.5, ARENA.w - 1, ARENA.h - 1);
  c.strokeStyle = fade(INK.cyan, 0.16);
  c.lineWidth = 1;
  c.strokeRect(ARENA.x + 5.5, ARENA.y + 5.5, ARENA.w - 11, ARENA.h - 11);
}

/** Registration marks: the four corner crosses a plate is aligned by. */
function drawCorners(c) {
  const arms = 22;
  c.strokeStyle = fade(INK.cyan, 0.75);
  c.lineWidth = 2;
  for (const [cx, cy, sx, sy] of [
    [ARENA.x, ARENA.y, 1, 1],
    [ARENA.right, ARENA.y, -1, 1],
    [ARENA.x, ARENA.bottom, 1, -1],
    [ARENA.right, ARENA.bottom, -1, -1],
  ]) {
    c.beginPath();
    c.moveTo(cx, cy + sy * arms);
    c.lineTo(cx, cy);
    c.lineTo(cx + sx * arms, cy);
    c.stroke();
  }
}

/**
 * The live layer over the baked sheet: the grid breathing under the pilot, the breach hatch
 * where the next wave is about to come through, and slow drafting motes.
 */
export function drawSheetLive(c, time, pilot, breaches) {
  c.save();
  c.beginPath();
  c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  c.clip();

  // The three grid cells nearest the pilot light up: the drawing knows where you are.
  if (pilot) {
    const gx = Math.round((pilot.x - ARENA.x) / MAJOR) * MAJOR + ARENA.x;
    const gy = Math.round((pilot.y - ARENA.y) / MAJOR) * MAJOR + ARENA.y;
    c.strokeStyle = SHEET.gridLive;
    c.lineWidth = 1.2;
    c.globalAlpha = 0.5 + Math.sin(time * 2.2) * 0.12;
    c.beginPath();
    c.moveTo(gx + 0.5, ARENA.y);
    c.lineTo(gx + 0.5, ARENA.bottom);
    c.moveTo(ARENA.x, gy + 0.5);
    c.lineTo(ARENA.right, gy + 0.5);
    c.stroke();
    c.globalAlpha = 1;
  }

  // Revision hatch: the spot the next hostile is drawn into, 45-degree pencil hatching.
  for (const b of breaches) {
    const t = 1 - b.life / b.max;
    c.save();
    c.translate(b.x, b.y);
    c.globalAlpha = (1 - t) * 0.9;
    c.strokeStyle = fade(INK.gold, 0.8);
    c.lineWidth = 1.2;
    const r = b.radius * (0.5 + t * 0.6);
    c.beginPath();
    for (let i = -3; i <= 3; i++) {
      const o = i * 9;
      c.moveTo(-r + o, r);
      c.lineTo(r + o, -r);
    }
    c.stroke();
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
    c.restore();
  }
  c.globalAlpha = 1;
  c.restore();
}

/** Slow motes drifting across the sheet. Cheap, and it stops the background looking printed. */
export function createMotes(rng) {
  const motes = [];
  for (let i = 0; i < 46; i++) {
    motes.push({
      x: rng.range(ARENA.x, ARENA.right),
      y: rng.range(ARENA.y, ARENA.bottom),
      vx: rng.range(-9, 9),
      vy: rng.range(-7, 7),
      size: rng.range(0.7, 2.1),
      alpha: rng.range(0.08, 0.3),
    });
  }
  return {
    update(dt) {
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < ARENA.x) m.x = ARENA.right;
        if (m.x > ARENA.right) m.x = ARENA.x;
        if (m.y < ARENA.y) m.y = ARENA.bottom;
        if (m.y > ARENA.bottom) m.y = ARENA.y;
      }
    },
    draw(c) {
      c.save();
      c.fillStyle = INK.line;
      for (const m of motes) {
        c.globalAlpha = m.alpha;
        c.fillRect(m.x, m.y, m.size, m.size);
      }
      c.restore();
    },
  };
}
