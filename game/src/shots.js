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
      p.x = ARENA.cx - 110;
      p.y = ARENA.cy + 60;
      p.vx = 230;
      p.vy = -140;
      p.aim = -0.85;
      p.health = Math.min(p.maxHealth, 84);
      p.shield = Math.min(p.maxShield, 26);
      // A PRECISION kill about to land, with the rest of the sheet closing in behind it.
      place(game, 'brute', -250, -120, { windup: 0.8 });
      place(game, 'hunter', -36, 10, { lunge: 0.9 });
      place(game, 'hunter', 150, -150, { lunge: 0.3 });
      place(game, 'sentinel', 250, 30, { charge: 0.9 });
      place(game, 'sentinel', -290, 160, { charge: 0.35 });
      place(game, 'weaver', 60, -240, { laying: 0.5 });
      place(game, 'prism', -300, -10, {});
      place(game, 'prism', 300, 185, { scale: FOES.prism.shardScale, radius: FOES.prism.radius * FOES.prism.shardScale });
      place(game, 'drone', 180, -60, {});
      place(game, 'drone', -150, -240, {});
      place(game, 'drone', 310, -210, {});
      place(game, 'drone', -230, 215, {});
      place(game, 'hunter', 230, 240, { lunge: 0.45 });
      game.hazards.layMine(ARENA.cx + 200, ARENA.cy + 120, FOES.weaver);
      game.hazards.layMine(ARENA.cx + 90, ARENA.cy + 210, FOES.weaver);
      // Fire incoming at the pilot, two rounds of it close enough to be a graze.
      for (const [ox, oy, a] of [[120, -40, Math.PI * 0.86], [150, 30, Math.PI * 0.92], [330, 60, Math.PI * 1.04]]) {
        game.arsenal.fireHostile(p.x + ox, p.y + oy, a, 330, 11, 6.5);
      }
      game.fireNow();
      settle(game, 7);
      game.fireNow();
      settle(game, 3);
      game.effects.number(ARENA.cx - 248, ARENA.cy - 148, 'PRECISION +8,250', INK.red, 'crit');
      game.effects.number(ARENA.cx + 150, ARENA.cy - 178, '44', INK.line);
      game.run.pot = 41260;
      game.run.streak = 6;
      game.run.bestMult = 15;
      game.run.lastBand = { id: 'precision', name: 'PRECISION', within: 1.6, mult: 10, colour: '#ff3b4e', m: 1.2 };
      game.run.ledger = [
        { text: 'BRUTE 1.2m PRECISION x25', value: '+8,250', colour: '#ff3b4e' },
        { text: 'HUNTER 2.4m CLOSE x15', value: '+2,250', colour: '#ffd84d' },
        { text: 'DRONE 4.6m FINE x7.5', value: '+750', colour: '#6dff9e' },
        { text: 'WAVE 06 CLEARED', value: '+28,400', colour: '#ffd84d' },
        { text: 'POT ERASED BY A HIT', value: '-9,120', colour: '#ff3b4e' },
      ];
      game.run.deaths = [
        { cause: 'KILLED BY BRUTE SHOCKWAVE', wave: 5, at: 161 },
        { cause: 'KILLED BY SENTINEL SHOT', wave: 3, at: 78 },
      ];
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
      p.x = ARENA.cx - 150;
      p.y = ARENA.cy + 200;
      p.vx = 240;
      p.vy = -110;
      p.aim = -1.05;
      p.health = Math.min(p.maxHealth, 96);
      p.shield = Math.min(p.maxShield, 30);
      boss.x = ARENA.cx + 20;
      boss.y = ARENA.y + 220;
      boss.charge = 0.5;
      place(game, 'hunter', 190, 150, { lunge: 0.7 });
      place(game, 'drone', -270, 40, {});
      place(game, 'drone', 280, -40, {});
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
      game.run.pot = 96400;
      game.run.streak = 9;
      game.run.bestMult = 32.5;
      game.run.lastBand = { id: 'close', name: 'CLOSE', within: 3.0, mult: 6, colour: '#ffd84d', m: 2.7 };
      game.run.ledger = [
        { text: 'DRONE 1.4m PRECISION x32.5', value: '+3,250', colour: '#ff3b4e' },
        { text: 'WARDEN 2.7m CLOSE x19.5', value: '+27,300', colour: '#ffd84d' },
        { text: 'PRISM 1.1m PRECISION x32.5', value: '+6,825', colour: '#ff3b4e' },
        { text: 'WAVE 09 CLEARED', value: '+61,400', colour: '#ffd84d' },
        { text: 'HUNTER 4.8m FINE x9.75', value: '+1,462', colour: '#6dff9e' },
      ];
      game.run.deaths = [
        { cause: 'KILLED BY HUNTER LUNGE', wave: 8, at: 352 },
        { cause: 'KILLED BY ARCHITECT BEAM', wave: 10, at: 404 },
      ];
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
      p.x = ARENA.cx - 100;
      p.y = ARENA.cy + 200;
      place(game, 'drone', 250, -170, {});
      place(game, 'drone', -300, -80, {});
      place(game, 'hunter', -250, 70, {});
      place(game, 'hunter', 300, 60, { lunge: 0.5 });
      place(game, 'brute', -120, -220, { windup: 0.4 });
      place(game, 'weaver', 270, -230, { laying: 0.3 });
      place(game, 'sentinel', 180, 190, { charge: 0.6 });
      settle(game, 8);
      game.quiesce();
      game.run.pot = 0;
      game.run.streak = 5;
      game.run.ledger = [
        { text: 'WAVE 06 CLEARED', value: '+28,400', colour: '#ffd84d' },
        { text: 'BRUTE 1.9m PRECISION x22.5', value: '+7,425', colour: '#ff3b4e' },
        { text: 'DRONE 2.8m CLOSE x13.5', value: '+1,350', colour: '#ffd84d' },
      ];
      game.run.deaths = [{ cause: 'KILLED BY HUNTER LUNGE', wave: 4, at: 112 }];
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
      place(game, 'brute', -240, -130, { windup: 0.5 });
      place(game, 'prism', 260, 50, {});
      place(game, 'weaver', 290, -180, { laying: 0.3 });
      place(game, 'drone', 110, 190, {});
      place(game, 'sentinel', -110, -220, { charge: 0.6 });
      settle(game, 6);
      game.run.lastCause = 'killed by sentinel shot · wave 8 · 6 hostiles left';
      game.run.bestMult = 32.5;
      game.run.closeKills = 148;
      game.run.banked = 186400;
      game.run.lostPot = 28460;
      game.run.deaths = [
        { cause: 'KILLED BY SENTINEL SHOT', wave: 8, at: 361 },
        { cause: 'KILLED BY WEAVER MINE', wave: 7, at: 298 },
        { cause: 'KILLED BY BRUTE SHOCKWAVE', wave: 5, at: 186 },
      ];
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
