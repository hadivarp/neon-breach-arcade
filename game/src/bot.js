// A small autopilot. It exists so the game can be driven without hands: it plays the staged
// scenes the screenshots are taken from, and it is what the stress test flies.
// It is never switched on during normal play.

import { ARENA, RISK } from './config.js';
import { dist } from './mathx.js';

/**
 * Drives `input` as a player would: aim at the nearest hostile, keep away from the nearest
 * threat, dash when cornered or when the pot is worth banking, and hold the trigger down.
 */
export function createAutopilot(game, input) {
  let dashCool = 0;
  return function fly(dt) {
    const { pilot, foes, boss, run } = game;
    dashCool -= dt;
    if (!pilot.alive) {
      input.mouse.down = false;
      return;
    }

    let target = boss && boss.state === 'fighting' ? boss : null;
    let nearest = null;
    let nearestD = Infinity;
    for (const f of foes) {
      if (!f.alive || f.spawnIn > 0) continue;
      const d = dist(f.x, f.y, pilot.x, pilot.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = f;
      }
    }
    if (!target) target = nearest;

    input.mouse.x = target ? target.x : ARENA.cx;
    input.mouse.y = target ? target.y : ARENA.cy;
    input.mouse.down = target !== null;

    // Steer away from the nearest hostile and back toward the middle of the sheet.
    let ax = (ARENA.cx - pilot.x) * 0.0022;
    let ay = (ARENA.cy - pilot.y) * 0.0022;
    if (nearest && nearestD < 230) {
      ax += (pilot.x - nearest.x) / Math.max(1, nearestD) * 1.3;
      ay += (pilot.y - nearest.y) / Math.max(1, nearestD) * 1.3;
    }
    for (const s of game.arsenal.shots) {
      if (!s.live || !s.hostile) continue;
      const d = dist(s.x, s.y, pilot.x, pilot.y);
      if (d < 110) {
        ax += (pilot.x - s.x) / Math.max(1, d) * 1.1;
        ay += (pilot.y - s.y) / Math.max(1, d) * 1.1;
      }
    }

    input.forceHold('KeyW', ay < -0.22);
    input.forceHold('KeyS', ay > 0.22);
    input.forceHold('KeyA', ax < -0.22);
    input.forceHold('KeyD', ax > 0.22);

    if (dashCool <= 0 && (nearestD < 90 || run.pot > 6000)) {
      dashCool = 1.4;
      input.forceTap('Space');
    }
  };
}
