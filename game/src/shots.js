// Staging for the entry's still images. Each scene sets a seed and a run state, then lets the
// real game run under the autopilot for a fixed number of fixed-size steps and stops.
// Nothing here draws anything: every pixel in a screenshot is the shipped game's own output.

import { ARENA, FOES } from './config.js';
import { INK } from './palette.js';
import { TAU } from './mathx.js';
import { createAutopilot } from './bot.js';

/** Put a hostile at an offset from the arena's centre, already in the state we want to show. */
function place(game, kind, dx, dy, state = {}) {
  const foe = game.spawnAt(kind, ARENA.cx + dx, ARENA.cy + dy);
  foe.angle = Math.atan2(game.pilot.y - foe.y, game.pilot.x - foe.x);
  Object.assign(foe, state);
  return foe;
}

/** Clear the arena of everything the autopilot left lying about, before composing a frame. */
function sweep(game) {
  for (const f of game.foes) f.alive = false;
  game.foes.length = 0;
  game.arsenal.clear();
  game.hazards.clear();
  game.quiesce();
}

/** Let the frame breathe for a few steps so trails, sparks and glows are mid-flight. */
function settle(game, steps) {
  for (let i = 0; i < steps; i++) game.update(1 / 120);
}

/** The scenes, each one a real moment of play the capture tool freezes. */
export const SCENES = {
  // The cover: wave seven, every hostile type met, a fat pot riding on the next few seconds.
  cover: {
    stage: {
      seed: 20261202, wave: 7, lives: 2, score: 148260, best: 196400, kills: 183,
      shotsFired: 1420, shotsHit: 1012, elapsed: 254, weapon: 'rail',
      refits: ['overclock', 'plating', 'razor-edge'],
      seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver', 'prism'],
      cause: 'last life: brute shockwave · wave 5', health: 84, shield: 26,
    },
    extras: [['brute', -260, -150], ['sentinel', 330, 120], ['weaver', 380, -200], ['prism', -330, 150], ['hunter', 150, -90], ['drone', 60, -230]],
    steps: 300,
    compose: (game) => {
      sweep(game);
      const p = game.pilot;
      p.x = ARENA.cx - 150;
      p.y = ARENA.cy + 110;
      p.vx = 210;
      p.vy = -120;
      p.aim = -0.62;
      p.health = Math.min(p.maxHealth, 84);
      p.shield = Math.min(p.maxShield, 26);
      place(game, 'brute', -330, -120, { windup: 0.7 });
      place(game, 'hunter', 40, -130, { lunge: 0.85 });
      place(game, 'hunter', -120, -246, { lunge: 0.3 });
      place(game, 'sentinel', 250, 10, { charge: 0.85 });
      place(game, 'sentinel', 440, -150, { charge: 0.35 });
      place(game, 'weaver', 180, -250, { laying: 0.4 });
      place(game, 'prism', -320, 130, {});
      place(game, 'prism', 390, 160, { scale: FOES.prism.shardScale, radius: FOES.prism.radius * FOES.prism.shardScale });
      place(game, 'drone', 150, -30, {});
      place(game, 'drone', -40, -330, {});
      place(game, 'drone', -230, -20, {});
      place(game, 'drone', 330, -300, {});
      game.hazards.layMine(ARENA.cx + 250, ARENA.cy + 120, FOES.weaver);
      game.hazards.layMine(ARENA.cx + 120, ARENA.cy + 190, FOES.weaver);
      game.hazards.layMine(ARENA.cx + 60, ARENA.cy - 190, FOES.weaver);
      game.hazards.shockwave(ARENA.cx - 330, ARENA.cy - 120, 170, 24, '#b57bff', 0.45);
      // Fire incoming at the pilot, two rounds of it close enough to be a graze.
      for (const [ox, oy, a] of [[120, -40, Math.PI * 0.86], [150, 30, Math.PI * 0.92], [330, 60, Math.PI * 1.04]]) {
        game.arsenal.fireHostile(p.x + ox, p.y + oy, a, 330, 11, 6.5);
      }
      game.fireNow();
      settle(game, 7);
      game.fireNow();
      settle(game, 3);
      game.effects.number(ARENA.cx - 330, ARENA.cy - 176, '132', INK.gold, 'crit');
      game.effects.number(ARENA.cx + 86, ARENA.cy - 150, '44', INK.line);
      game.run.risk = 14;
      game.run.pot = 10080;
      game.run.lastKillLabel = 'BRUTE 330 x RISK 14 = 4,620';
      game.run.grazeFlash = 0.4;
      game.quiesce();
      game.run.foesLeft = game.foes.length;
    },
  },
  // The boss, mid-telegraph: beams drawn on the floor before they fire.
  boss: {
    stage: {
      seed: 777, wave: 10, lives: 2, score: 268400, best: 268400, kills: 241,
      shotsFired: 2210, shotsHit: 1588, elapsed: 418, weapon: 'rail',
      refits: ['heavy-slugs', 'phase-drive', 'razor-edge', 'crit-array'],
      seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver', 'prism', 'warden'],
      cause: 'last life: hunter lunge · wave 8', health: 96, shield: 44,
    },
    steps: 900,
    compose: (game) => {
      const boss = game.boss;
      // Push the fight into its last phase, then let the transition finish.
      boss.hp = boss.maxHp * 0.30;
      settle(game, 300);
      sweep(game);
      const p = game.pilot;
      p.x = ARENA.cx - 250;
      p.y = ARENA.cy + 210;
      p.vx = 240;
      p.vy = -80;
      p.aim = -0.9;
      p.health = Math.min(p.maxHealth, 96);
      p.shield = Math.min(p.maxShield, 30);
      boss.x = ARENA.cx + 40;
      boss.y = ARENA.y + 250;
      boss.charge = 0.5;
      place(game, 'hunter', 230, 170, { lunge: 0.7 });
      place(game, 'drone', -330, -60, {});
      place(game, 'drone', 390, 60, {});
      // Four beams mid-telegraph: drawn on the floor, not yet firing.
      for (let i = 0; i < 4; i++) {
        game.hazards.beam(boss.x, boss.y, (i / 4) * TAU + 0.5, { warn: 1.0, fire: 0.9, spin: 0.9, damage: 28, follow: boss });
      }
      for (let i = 0; i < 14; i++) {
        game.arsenal.fireHostile(boss.x, boss.y, (i / 14) * TAU + 0.2, 250, 12, 7);
      }
      game.fireNow();
      settle(game, 52);
      game.fireNow();
      settle(game, 5);
      game.run.risk = 21;
      game.run.pot = 24750;
      game.run.lastKillLabel = 'WARDEN 1400 x RISK 21 = 29,400';
      game.quiesce();
      game.run.foesLeft = 1;
      game.run.bossActive = true;
    },
  },
  // The choice between waves, with the three cards showing what each one costs.
  refit: {
    stage: {
      seed: 4242, wave: 6, lives: 3, score: 94380, best: 196400, kills: 118,
      shotsFired: 980, shotsHit: 712, elapsed: 192, weapon: 'pulse',
      refits: ['thrusters', 'overclock'], seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver'],
      health: 100, shield: 60,
    },
    steps: 200,
    compose: (game) => {
      sweep(game);
      const p = game.pilot;
      p.x = ARENA.cx - 120;
      p.y = ARENA.cy + 190;
      place(game, 'drone', 300, -150, {});
      place(game, 'drone', -380, -60, {});
      place(game, 'hunter', -300, 60, {});
      place(game, 'hunter', 420, 40, { lunge: 0.5 });
      place(game, 'brute', -140, -210, { windup: 0.4 });
      place(game, 'weaver', 360, -230, { laying: 0.3 });
      place(game, 'sentinel', 240, 170, { charge: 0.6 });
      settle(game, 8);
      game.quiesce();
      game.run.risk = 9;
      game.run.pot = 0;
      game.openRefit(1);
    },
  },
  // The report at the end of a run, with the reason it ended.
  over: {
    stage: {
      seed: 31337, wave: 8, lives: 0, score: 214860, best: 214860, prevBest: 196400, kills: 206,
      shotsFired: 1760, shotsHit: 1265, elapsed: 361, weapon: 'rail',
      refits: ['overclock', 'plating', 'razor-edge', 'crit-array', 'phase-drive'],
      seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver', 'prism', 'warden'],
      health: 100, shield: 60,
    },
    steps: 240,
    compose: (game) => {
      sweep(game);
      place(game, 'brute', -300, -120, { windup: 0.5 });
      place(game, 'prism', 300, 40, {});
      place(game, 'weaver', 380, -180, { laying: 0.3 });
      place(game, 'drone', 120, 180, {});
      place(game, 'sentinel', -120, -220, { charge: 0.6 });
      settle(game, 6);
      game.run.lastCause = 'killed by sentinel shot · wave 8 · 6 hostiles left';
      game.run.bestRisk = 23;
      game.run.banked = 186400;
      game.run.lostPot = 28460;
      game.setState('gameover');
    },
  },
};

/**
 * Stage the scene named by `?shot=`, run it forward, and report whether the loop should hold
 * the frame. Returns false when no scene was asked for, so normal play is untouched.
 */
export function applyShotScene(game, params) {
  const name = params.get('shot');
  if (!name) return false;
  const scene = SCENES[name];
  if (!scene) return false;

  game.stage(scene.stage);
  for (const [kind, dx, dy] of scene.extras ?? []) {
    game.spawnAt(kind, ARENA.cx + dx, ARENA.cy + dy);
  }

  const input = window.NEON?.input ?? null;
  const fly = input ? createAutopilot(game, input) : null;
  const step = 1 / 120;
  for (let i = 0; i < scene.steps; i++) {
    if (fly) fly(step);
    game.update(step);
    if (input) input.endFrame();
  }
  if (input) {
    input.mouse.down = false;
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) input.forceHold(code, false);
  }
  scene.compose?.(game);
  scene.after?.(game);
  return true;
}
