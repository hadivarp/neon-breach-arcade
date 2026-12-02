// Screenshot staging, outside the game. This script is never shipped under game/ and never runs
// in normal play: tools/capture.mjs injects it into a freshly loaded game/index.html, where it
// drives the real game through the public hooks on window.NEON and then holds the frame.
// Every pixel the camera sees is still the shipped game's own render.
(() => {
  const { game, input, config } = window.NEON;
  const { ARENA, FOES, TOLERANCE } = config;
  const STEP = 1 / 120;

  const fly = window.NEON_AUTOPILOT();
  const run = (steps, piloted = true) => {
    for (let i = 0; i < steps; i++) {
      if (piloted) fly(STEP);
      game.update(STEP);
      input.endFrame();
    }
  };
  const settle = (steps) => run(steps, false);
  // A brute's windup and a sentinel's charge are derived from their own timers every frame, so
  // staging them means staging the timer: anything assigned directly is gone by the next update.
  const WINDUP = { brute: (w) => (FOES.brute.shockEvery - 1.3) + w * 1.3, sentinel: (w) => (FOES.sentinel.fireEvery - 0.75) + w * 0.75 };
  const place = (kind, dx, dy, state = {}) => {
    const foe = game.spawnAt(kind, ARENA.cx + dx, ARENA.cy + dy);
    foe.angle = Math.atan2(game.pilot.y - foe.y, game.pilot.x - foe.x);
    const wind = state.windup ?? state.charge;
    if (wind !== undefined && WINDUP[kind]) {
      foe.timer = WINDUP[kind](wind);
      delete state.windup;
      delete state.charge;
    }
    Object.assign(foe, state);
    return foe;
  };
  const sweep = () => {
    for (const f of game.foes) f.alive = false;
    game.foes.length = 0;
    game.arsenal.clear();
    game.hazards.clear();
    // Floating numbers from the warm-up run would otherwise hang over the composed frame.
    game.effects.numbers.length = 0;
    game.effects.rings.length = 0;
    game.quiesce();
  };
  const idle = () => {
    input.mouse.down = false;
    for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) input.forceHold(k, false);
  };

  const SCENES = {
    cover() {
      game.stage({
        seed: 20261202, wave: 7, lives: 2, score: 148260, best: 196400, kills: 183,
        shotsFired: 1420, shotsHit: 1012, elapsed: 254, weapon: 'rail',
        refits: ['overclock', 'plating', 'callipers'],
        seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver', 'prism'],
      });
      run(300);
      sweep();
      idle();
      const p = game.pilot;
      // The pilot sits in clear sheet to the right of the stamp, firing back into it: at cover
      // size the eye has to find her in the first glance, not after reading the ring.
      Object.assign(p, { x: ARENA.cx - 100, y: ARENA.cy + 70, vx: 225, vy: -145, aim: -0.78 });
      p.health = Math.min(p.maxHealth, 84);
      p.shield = Math.min(p.maxShield, 26);
      place('brute', -268, -52, { windup: 0.82 });
      place('hunter', 95, -55, { lunge: 0.9 });
      place('hunter', 150, -150, { lunge: 0.3 });
      place('sentinel', 250, 30, { charge: 0.9 });
      place('sentinel', -300, 185, { charge: 0.35 });
      place('weaver', 60, -240, { laying: 0.5 });
      place('prism', -300, -10, {});
      place('prism', 300, 185, { scale: FOES.prism.shardScale, radius: FOES.prism.radius * FOES.prism.shardScale });
      place('drone', 180, -60, {});
      place('drone', -150, -240, {});
      place('drone', 310, -210, {});
      place('drone', -230, 215, {});
      place('hunter', 255, 215, { lunge: 0.45 });
      place('prism', 300, 60, {});
      game.hazards.layMine(ARENA.cx + 200, ARENA.cy + 120, FOES.weaver);
      game.hazards.layMine(ARENA.cx + 90, ARENA.cy + 210, FOES.weaver);
      for (const [ox, oy, a] of [[130, -70, Math.PI * 0.74], [165, 55, Math.PI * 1.1], [330, 95, Math.PI * 1.16]]) {
        game.arsenal.fireHostile(p.x + ox, p.y + oy, a, 330, 11, 6.5);
      }
      p.invuln = 3;
      game.fireNow();
      settle(7);
      game.fireNow();
      settle(3);
      p.invuln = 0;
      game.effects.number(ARENA.cx - 180, ARENA.cy - 158, 'PRECISION +8,250', '#ff3b4e', 'crit');
      game.effects.number(ARENA.cx + 150, ARENA.cy - 178, '44', '#dbefff');
      Object.assign(game.run, {
        pot: 41260, streak: 6, bestMult: 25,
        lastBand: { id: 'precision', name: 'PRECISION', within: 1.6, mult: 10, colour: '#ff3b4e', m: 1.2 },
        ledger: [
          { text: 'BRUTE 1.2m PRECISION ×10 ×2.5', value: '+8,250', colour: '#ff3b4e' },
          { text: 'HUNTER 2.4m CLOSE ×6 ×2.5', value: '+2,250', colour: '#ffd84d' },
          { text: 'DRONE 4.6m FINE ×3 ×2.5', value: '+750', colour: '#6dff9e' },
          { text: 'WAVE 06 CLEARED', value: '+28,400', colour: '#ffd84d' },
          { text: 'POT ERASED BY A HIT', value: '-9,120', colour: '#ff3b4e' },
        ],
        deaths: [
          { cause: 'KILLED BY BRUTE SHOCKWAVE', wave: 5, at: 161 },
          { cause: 'KILLED BY SENTINEL SHOT', wave: 3, at: 78 },
        ],
      });
      game.quiesce();
    },

    boss() {
      game.stage({
        seed: 777, wave: 10, lives: 2, score: 268400, best: 268400, kills: 241,
        shotsFired: 2210, shotsHit: 1588, elapsed: 418, weapon: 'rail',
        refits: ['heavy-slugs', 'phase-drive', 'callipers', 'crit-array'],
        seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver', 'prism', 'warden'],
      });
      run(900);
      const boss = game.boss;
      boss.hp = boss.maxHp * 0.30;
      run(300);
      sweep();
      idle();
      const p = game.pilot;
      Object.assign(p, { x: ARENA.cx - 215, y: ARENA.cy + 225, vx: 250, vy: -120, aim: -0.92 });
      p.health = Math.min(p.maxHealth, 96);
      p.shield = Math.min(p.maxShield, 30);
      // The boss cell is 252 px wide on the judge's sheet: the Architect has to own the sheet
      // or it reads as a dark smear. Centre it and leave the core mid-charge.
      boss.x = ARENA.cx;
      boss.y = ARENA.cy - 30;
      boss.charge = 0.88;
      place('hunter', 230, 215, { lunge: 0.7 });
      place('drone', -295, -150, {});
      place('drone', 300, -175, {});
      for (let i = 0; i < 4; i++) {
        game.hazards.beam(boss.x, boss.y, (i / 4) * Math.PI * 2 + 0.5, { warn: 1.0, fire: 0.9, spin: 0.9, damage: 28, follow: boss });
      }
      for (let i = 0; i < 22; i++) {
        game.arsenal.fireHostile(boss.x, boss.y, (i / 22) * Math.PI * 2 + 0.2, 250, 12, 7);
      }
      game.fireNow();
      settle(52);
      game.fireNow();
      settle(5);
      Object.assign(game.run, {
        pot: 96400, streak: 9, bestMult: 32.5,
        lastBand: { id: 'close', name: 'CLOSE', within: 3.0, mult: 6, colour: '#ffd84d', m: 2.7 },
        ledger: [
          { text: 'DRONE 1.4m PRECISION ×10 ×3.25', value: '+3,250', colour: '#ff3b4e' },
          { text: 'WARDEN 2.7m CLOSE ×6 ×3.25', value: '+27,300', colour: '#ffd84d' },
          { text: 'PRISM 1.1m PRECISION ×10 ×3.25', value: '+6,825', colour: '#ff3b4e' },
          { text: 'WAVE 09 CLEARED', value: '+61,400', colour: '#ffd84d' },
          { text: 'HUNTER 4.8m FINE ×3 ×3.25', value: '+1,462', colour: '#6dff9e' },
        ],
        deaths: [
          { cause: 'KILLED BY HUNTER LUNGE', wave: 8, at: 352 },
          { cause: 'KILLED BY ARCHITECT BEAM', wave: 10, at: 404 },
        ],
      });
      game.quiesce();
      game.run.foesLeft = 1;
      game.run.bossActive = true;
    },

    refit() {
      game.stage({
        seed: 4242, wave: 6, lives: 3, score: 94380, best: 196400, kills: 118,
        shotsFired: 980, shotsHit: 712, elapsed: 192, weapon: 'pulse',
        refits: ['thrusters', 'overclock'], seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver'],
      });
      run(200);
      sweep();
      idle();
      const p = game.pilot;
      p.x = ARENA.cx - 100;
      p.y = ARENA.cy + 200;
      place('drone', 250, -170, {});
      place('drone', -300, -80, {});
      place('hunter', -250, 70, {});
      place('hunter', 300, 60, { lunge: 0.5 });
      place('brute', -120, -220, { windup: 0.4 });
      place('weaver', 270, -230, { laying: 0.3 });
      place('sentinel', 180, 190, { charge: 0.6 });
      settle(8);
      game.quiesce();
      Object.assign(game.run, {
        pot: 0, streak: 5,
        ledger: [
          { text: 'WAVE 06 CLEARED', value: '+28,400', colour: '#ffd84d' },
          { text: 'BRUTE 1.9m PRECISION ×10 ×2.25', value: '+7,425', colour: '#ff3b4e' },
          { text: 'DRONE 2.8m CLOSE ×6 ×2.25', value: '+1,350', colour: '#ffd84d' },
        ],
        deaths: [{ cause: 'KILLED BY HUNTER LUNGE', wave: 4, at: 112 }],
      });
      game.openRefit(1);
    },

    /** The attract sheet, as a player first meets it. Not submitted; checked so it cannot rot. */
    title() {
      game.run.best = 268400;
      settle(2);
    },

    /** Paused mid-run: the one screen the dim change could have broken unnoticed. */
    pause() {
      game.stage({
        seed: 909, wave: 5, lives: 2, score: 74200, best: 196400, kills: 96,
        shotsFired: 760, shotsHit: 548, elapsed: 151, weapon: 'pulse',
        refits: ['overclock', 'plating'],
        seen: ['drone', 'sentinel', 'hunter', 'brute'],
      });
      run(220);
      idle();
      input.forceTap('KeyP');
      game.update(1 / 120);
      input.endFrame();
    },

    over() {
      game.stage({
        seed: 31337, wave: 8, lives: 0, score: 214860, best: 214860, prevBest: 196400, kills: 206,
        shotsFired: 1760, shotsHit: 1265, elapsed: 361, weapon: 'rail',
        refits: ['overclock', 'plating', 'callipers', 'crit-array', 'phase-drive'],
        seen: ['drone', 'sentinel', 'hunter', 'brute', 'weaver', 'prism', 'warden'],
      });
      run(240);
      sweep();
      idle();
      place('brute', -250, 240, { windup: 0.62 });
      place('prism', 60, 250, {});
      place('weaver', 290, 235, { laying: 0.3 });
      place('drone', -90, 268, {});
      place('hunter', 190, 262, { lunge: 0.6 });
      place('sentinel', -300, 215, { charge: 0.7 });
      settle(6);
      game.quiesce();
      Object.assign(game.run, {
        lastCause: 'killed by sentinel shot \u00b7 wave 8 \u00b7 6 hostiles left',
        bestMult: 32.5, closeKills: 148, banked: 186400, lostPot: 28460,
        ledger: [
          { text: 'POT ERASED BY A HIT', value: '-28,460', colour: '#ff3b4e' },
          { text: 'BRUTE 1.6m PRECISION \u00d710 \u00d73.25', value: '+10,725', colour: '#ff3b4e' },
          { text: 'PRISM 2.9m CLOSE \u00d76 \u00d73.25', value: '+4,095', colour: '#ffd84d' },
          { text: 'WAVE 07 CLEARED', value: '+41,200', colour: '#ffd84d' },
          { text: 'WEAVER 4.4m FINE \u00d73 \u00d73', value: '+2,160', colour: '#6dff9e' },
        ],
        deaths: [
          { cause: 'KILLED BY SENTINEL SHOT', wave: 8, at: 361 },
          { cause: 'KILLED BY WEAVER MINE', wave: 7, at: 298 },
          { cause: 'KILLED BY BRUTE SHOCKWAVE', wave: 5, at: 186 },
        ],
      });
      // The run is over, so the pilot is not on the sheet and her callouts are not either.
      game.pilot.alive = false;
      game.setState('gameover');
    },
  };

  window.STAGE = (name) => {
    if (!SCENES[name]) throw new Error('no scene named ' + name);
    SCENES[name]();
    game.hold();
    return true;
  };
})();
