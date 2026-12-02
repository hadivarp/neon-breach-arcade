// The sweep: a small plan view of the sheet in the top-right, so the count in the corner and
// the shape of the fight agree. It draws dots, never silhouettes — at this size a dot is
// honest and a tiny ship is a smear.

import { ARENA } from './config.js';
import { INK, FOE, PILOT, fade } from './palette.js';
import { TAU } from './mathx.js';
import { glowText } from './neon.js';
import { panel, heading } from './hud.js';

const W = 232;
const H = 150;

export function drawRadar(c, pilot, foes, mines, boss, time) {
  const x = ARENA.right - W - 12;
  const y = ARENA.y + 16;
  panel(c, x, y, W, H);
  heading(c, 'PLAN VIEW', x + 14, y + 20, INK.cyan);
  const live = foes.reduce((n, f) => n + (f.alive ? 1 : 0), 0);
  glowText(c, `${live} CONTACTS`, x + W - 14, y + 20, { font: `700 10px ui-monospace, Menlo, monospace`, colour: live > 0 ? INK.line : INK.faint, align: 'right', bloom: 0.4 });

  const px = x + 12;
  const py = y + 30;
  const pw = W - 24;
  const ph = H - 42;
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
}
