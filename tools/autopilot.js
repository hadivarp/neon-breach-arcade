// The autopilot, as a plain script so both the capture tool and the headless sim harness can
// load it. It plays the tolerance rule: close for the multiplier, break off to survive.
// It is never shipped under game/ and never runs in normal play.
window.NEON_AUTOPILOT = function createAutopilot() {
  const { game, input, config } = window.NEON;
  const { ARENA, TOLERANCE } = config;
  let dashCool = 0;

  return (dt) => {
    const { pilot, foes, boss, run } = game;
    dashCool -= dt;
    if (!pilot.alive) {
      input.mouse.down = false;
      return;
    }

    let near = null;
    let nearD = Infinity;
    for (const f of foes) {
      if (!f.alive || f.spawnIn > 0) continue;
      const d = Math.hypot(f.x - pilot.x, f.y - pilot.y);
      if (d < nearD) {
        nearD = d;
        near = f;
      }
    }
    const target = near ?? (boss && boss.state === 'fighting' ? boss : null);
    input.mouse.x = target ? target.x : ARENA.cx;
    input.mouse.y = target ? target.y : ARENA.cy;
    input.mouse.down = target !== null;

    // Close to just inside the CLOSE band, where a kill pays six times over.
    let ax = (ARENA.cx - pilot.x) * 0.0016;
    let ay = (ARENA.cy - pilot.y) * 0.0016;
    if (near) {
      const want = 2.4 * TOLERANCE.metre;
      const pull = nearD > want ? 1.2 : -1.4;
      ax += (near.x - pilot.x) / Math.max(1, nearD) * pull;
      ay += (near.y - pilot.y) / Math.max(1, nearD) * pull;
    }
    // Incoming fire still outranks greed.
    for (const s of game.arsenal.shots) {
      if (!s.live || !s.hostile) continue;
      const d = Math.hypot(s.x - pilot.x, s.y - pilot.y);
      if (d < 120) {
        ax += (pilot.x - s.x) / Math.max(1, d) * 1.6;
        ay += (pilot.y - s.y) / Math.max(1, d) * 1.6;
      }
    }
    if (boss && boss.state === 'fighting') {
      const d = Math.hypot(boss.x - pilot.x, boss.y - pilot.y);
      if (d < boss.radius + 60) {
        ax += (pilot.x - boss.x) / Math.max(1, d) * 2.2;
        ay += (pilot.y - boss.y) / Math.max(1, d) * 2.2;
      }
    }

    input.forceHold('KeyW', ay < -0.2);
    input.forceHold('KeyS', ay > 0.2);
    input.forceHold('KeyA', ax < -0.2);
    input.forceHold('KeyD', ax > 0.2);

    if (dashCool <= 0 && (run.pot > 20000 || (near && nearD < 34))) {
      dashCool = 1.3;
      input.forceTap('Space');
    }
  };
};
