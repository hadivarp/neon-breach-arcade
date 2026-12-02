// A small autopilot that plays the tolerance rule: it closes to point-blank range for the
// multiplier, breaks off when something is about to hit it, and dashes to bank a fat pot.
// It exists so the game can be driven without hands — it flies the staged capture scenes and
// the stress test. It is never switched on during normal play.

import { ARENA, TOLERANCE } from './config.js';
import { dist } from './mathx.js';

/** The range the bot tries to hold: just inside the CLOSE band, where kills pay six times over. */
const WANT_METRES = 2.4;

export function createAutopilot(game, input) {
  let dashCool = 0;
  return function fly(dt) {
    const { pilot, foes, boss, run } = game;
    dashCool -= dt;
    if (!pilot.alive) {
      input.mouse.down = false;
      return;
    }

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
    const target = nearest ?? (boss && boss.state === 'fighting' ? boss : null);

    input.mouse.x = target ? target.x : ARENA.cx;
    input.mouse.y = target ? target.y : ARENA.cy;
    input.mouse.down = target !== null;

    let ax = (ARENA.cx - pilot.x) * 0.0016;
    let ay = (ARENA.cy - pilot.y) * 0.0016;

    // Close on the nearest hostile until it is inside the band worth killing it in.
    if (nearest) {
      const want = WANT_METRES * TOLERANCE.metre;
      const pull = nearestD > want ? 1.2 : -1.4;
      ax += (nearest.x - pilot.x) / Math.max(1, nearestD) * pull;
      ay += (nearest.y - pilot.y) / Math.max(1, nearestD) * pull;
    }
    // Incoming fire still outranks greed.
    for (const s of game.arsenal.shots) {
      if (!s.live || !s.hostile) continue;
      const d = dist(s.x, s.y, pilot.x, pilot.y);
      if (d < 120) {
        ax += (pilot.x - s.x) / Math.max(1, d) * 1.6;
        ay += (pilot.y - s.y) / Math.max(1, d) * 1.6;
      }
    }
    if (boss && boss.state === 'fighting') {
      const d = dist(boss.x, boss.y, pilot.x, pilot.y);
      if (d < boss.radius + 60) {
        ax += (pilot.x - boss.x) / Math.max(1, d) * 2.2;
        ay += (pilot.y - boss.y) / Math.max(1, d) * 2.2;
      }
    }

    input.forceHold('KeyW', ay < -0.2);
    input.forceHold('KeyS', ay > 0.2);
    input.forceHold('KeyA', ax < -0.2);
    input.forceHold('KeyD', ax > 0.2);

    if (dashCool <= 0 && (run.pot > 20000 || (nearest && nearestD < 34))) {
      dashCool = 1.3;
      input.forceTap('Space');
    }
  };
}
