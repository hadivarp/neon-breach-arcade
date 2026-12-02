// The sweep: a small plan view of the sheet in the top-right, so the count in the corner and
// the shape of the fight agree. It draws dots, never silhouettes — at this size a dot is
// honest and a tiny ship is a smear.

import { ARENA } from './config.js';
import { INK, FOE, PILOT, fade } from './palette.js';
import { TAU } from './mathx.js';
import { glowText } from './neon.js';
import { bay, BAY } from './hud.js';

const H = 158;

export function drawRadar(c, pilot, foes, mines, boss, time, y) {
  const { x, w: W } = BAY.right;
  const live = foes.reduce((n, f) => n + (f.alive ? 1 : 0), 0);
  const top = bay(c, x, y, W, H, 'PLAN VIEW', {
    note: `${live} CONTACTS`, noteColour: live > 0 ? INK.line : INK.faint,
  });

  const px = x + 12;
  const py = top;
  const pw = W - 24;
  const ph = H - 46;
  const sx = pw / ARENA.w;
  const sy = ph / ARENA.h;
  const at = (ox, oy) => [px + (ox - ARENA.x) * sx, py + (oy - ARENA.y) * sy];

  c.save();
  c.fillStyle = 'rgba(8, 22, 48, 0.72)';
  c.fillRect(px, py, pw, ph);
  c.strokeStyle = fade(INK.cyan, 0.26);
  c.lineWidth = 1;
  c.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
  c.beginPath();
  c.moveTo(px + pw / 2, py);
  c.lineTo(px + pw / 2, py + ph);
  c.moveTo(px, py + ph / 2);
  c.lineTo(px + pw, py + ph / 2);
  c.strokeStyle = fade(INK.line, 0.10);
  c.stroke();

  for (const m of mines) {
    const [mx, my] = at(m.x, m.y);
    c.fillStyle = fade(INK.red, m.arm <= 0 ? 0.8 : 0.4);
    c.fillRect(mx - 1.5, my - 1.5, 3, 3);
  }
  for (const f of foes) {
    if (!f.alive) continue;
    const [fx, fy] = at(f.x, f.y);
    c.fillStyle = FOE[f.kind] ?? INK.line;
    const r = f.elite ? 4 : f.radius > 20 ? 3 : 2.2;
    c.beginPath();
    c.arc(fx, fy, r, 0, TAU);
    c.fill();
  }
  if (boss) {
    const [bx, by] = at(boss.x, boss.y);
    c.strokeStyle = INK.red;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(bx, by, 7, 0, TAU);
    c.stroke();
  }
  const [ax, ay] = at(pilot.x, pilot.y);
  c.fillStyle = PILOT.hull;
  c.beginPath();
  c.arc(ax, ay, 3.4, 0, TAU);
  c.fill();
  c.strokeStyle = fade(PILOT.hull, 0.5);
  c.lineWidth = 1;
  c.beginPath();
  c.arc(ax, ay, 8 + Math.sin(time * 3) * 2, 0, TAU);
  c.stroke();
  c.restore();
  return y + H;
}
