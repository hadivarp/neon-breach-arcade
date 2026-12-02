// The world and its rules: what exists, what hits what, and which screen the player is looking
// at. Rendering lives in render.js and the loop in main.js; this file is the game itself.

import { ARENA, RUN, TOLERANCE, PILOT_STATS, WEAPONS, WEAPON_ORDER, FOES, BOSS, LOOT_RULES } from './config.js';
import { INK, FOE, LOOT, PILOT } from './palette.js';
import { clamp, dist2, TAU } from './mathx.js';
import { makeRng } from './rng.js';
import { createParticles } from './particles.js';
import { createEffects } from './effects.js';
import { createArsenal } from './weapons.js';
import { createHazards } from './hazards.js';
import { createLoot, applyDrop } from './pickups.js';
import { createMotes } from './arena.js';
import { createPilot, updatePilot, aimPilot, tryDash, hurtPilot, revivePilot, blowUpPilot } from './player.js';
import { spawnFoe, makeShard, updateFoes, damageFoe, burstFoe } from './enemies.js';
import { createDirector, waveName, waveRoster, waveTotal, isRefitWave } from './waves.js';
import { createArchitect, updateArchitect, damageArchitect, PHASE_NAMES } from './boss.js';
import { createRun, tickRun, creditKill, bank, losePot, recordDeath, loadBest } from './run.js';
import { offerRefits, applyRefit, REFITS } from './upgrades.js';

export function createGame(audio, input) {
  const particles = createParticles();
  const effects = createEffects();
  const arsenal = createArsenal();
  const hazards = createHazards();
  const loot = createLoot();
  const director = createDirector();

  let rng = makeRng(1337);
  let motes = createMotes(makeRng(3));
  let pilot = createPilot();
  let foes = [];
  let boss = null;
  let run = createRun(loadBest());
  let state = 'title';
  let seen = new Set();
  let threatCard = null;
  let refitOffers = [];
  let refitHover = -1;
  let breaks = 0;
  let respawn = 0;
  let time = 0;
  let paused = false;

  const game = {
    get state() {
      return state;
    },
    get run() {
      return run;
    },
    get pilot() {
      return pilot;
    },
    get foes() {
      return foes;
    },
    get boss() {
      return boss;
    },
    get seen() {
      return seen;
    },
    get threatCard() {
      return threatCard;
    },
    get refitOffers() {
      return refitOffers;
    },
    get refitHover() {
      return refitHover;
    },
    get time() {
      return time;
    },
    particles, effects, arsenal, hazards, loot, motes,
    get breachMarks() {
      return breachMarks;
    },
  };

  const breachMarks = [];

  /** Start a fresh run: new rng, empty world, wave one. */
  function reset(seed = (Date.now() & 0xffff)) {
    rng = makeRng(seed);
    motes = createMotes(makeRng(seed ^ 0x5f));
    pilot = createPilot();
    foes = [];
    boss = null;
    run = createRun(run.best);
    seen = new Set();
    threatCard = null;
    refitOffers = [];
    breachMarks.length = 0;
    particles.clear();
    effects.reset();
    arsenal.clear();
    hazards.clear();
    loot.clear();
    director.clear();
    applyMods();
    beginWave(1);
    state = 'playing';
  }
  game.reset = reset;

  /** Re-derive the pilot's ceilings from the refits taken, keeping current fill ratios sane. */
  function applyMods() {
    const m = run.mods;
    pilot.maxHealth = Math.max(40, PILOT_STATS.maxHealth + m.maxHealthAdd);
    pilot.maxShield = Math.max(0, PILOT_STATS.maxShield + m.maxShieldAdd);
    pilot.health = Math.min(pilot.health, pilot.maxHealth);
    pilot.shield = Math.min(pilot.shield, pilot.maxShield);
    run.dashCooldown = PILOT_STATS.dashCooldown * m.dashCoolMul;
  }

  function beginWave(wave) {
    run.wave = wave;
    run.waveName = waveName(wave);
    run.foesLeft = waveTotal(wave);
    director.begin(wave);
    if (wave === RUN.waves) {
      boss = createArchitect();
      run.bossActive = true;
      run.foesLeft = 1;
      effects.announce(BOSS.name, 'THREE PHASES · THE SHEET ITSELF', { colour: INK.red, danger: true, time: 3.0 });
      audio.sfx.bossIntro();
      audio.setIntensity(1);
    } else {
      effects.announce(`WAVE ${String(wave).padStart(2, '0')}`, `${run.waveName}  ·  ${waveRoster(wave)}`, { colour: INK.cyan, time: 2.4 });
      audio.sfx.waveStart(wave);
      audio.setIntensity(0.25 + wave * 0.06);
    }
  }

  /** Draw a hostile into the arena, marking the sheet where it arrives. */
  const MAX_FOES = 60;

  function introduce(foe) {
    if (foes.length >= MAX_FOES) return;
    foes.push(foe);
    breachMarks.push({ x: foe.x, y: foe.y, radius: 32, life: 0.7, max: 0.7 });
    if (!seen.has(foe.kind)) {
      seen.add(foe.kind);
      run.kindsMet = seen.size;
      threatCard = { kind: foe.kind, life: 2.6, max: 2.6 };
    }
  }

  /** Everything a brain is allowed to reach. One object, built once per frame. */
  function services(dt) {
    return { dt, time, rng, particles, effects, audio, arsenal, hazards, spawn: introduce, wave: run.wave };
  }

  function hurt(amount, cause) {
    if (!pilot.alive || state !== 'playing') return;
    const before = pilot.health;
    const outcome = hurtPilot(pilot, amount, run.mods, particles, effects, audio);
    if (outcome === 'none') return;
    losePot(run, effects, pilot.x, pilot.y);
    if (run.mods.hitPenalty > 0 && outcome !== 'none') {
      pilot.health = Math.max(0, pilot.health - run.mods.hitPenalty);
      if (pilot.health <= 0) pilot.alive = false;
    }
    if (!pilot.alive || pilot.health <= 0) down(cause);
  }

  function down(cause) {
    pilot.alive = false;
    recordDeath(run, `killed by ${cause}`);
    run.lives--;
    blowUpPilot(pilot, particles, effects, audio);
    if (run.lives > 0) {
      respawn = RUN.respawnDelay;
      effects.announce(`${run.lives} CREDIT${run.lives === 1 ? '' : 'S'} LEFT`, run.lastCause.toUpperCase(), { colour: INK.red, danger: true, time: 1.6 });
    } else {
      finish('gameover');
    }
  }

  function finish(which) {
    state = which;
    run.prevBest = run.best;
    if (which === 'victory') bank(run, 1, effects, audio, ARENA.cx, ARENA.cy);
    if (run.score > run.best) run.best = run.score;
    audio.setIntensity(0);
    if (which === 'victory') audio.sfx.victory();
    effects.clearBanners();
  }

  /** Player fire landing on a hostile: damage, score, death, and the prism's split. */
  function hitFoe(shot, foe) {
    const dealt = damageFoe(foe, shot.damage);
    run.shotsHit++;
    particles.burst(shot.x, shot.y, shot.crit ? 10 : 5, shot.crit ? INK.gold : FOE[foe.kind] ?? INK.line, {
      angle: Math.atan2(-shot.vy, -shot.vx), arc: 1.4, speed: 200, life: 0.3,
    });
    effects.number(foe.x, foe.y - foe.radius, String(Math.round(dealt)), shot.crit ? INK.gold : INK.line, shot.crit ? 'crit' : 'normal');
    const kb = shot.knock * 0.4;
    foe.vx += Math.cos(Math.atan2(shot.vy, shot.vx)) * kb;
    foe.vy += Math.sin(Math.atan2(shot.vy, shot.vx)) * kb;
    if (!foe.alive) killFoe(foe);
  }

  function killFoe(foe) {
    burstFoe(foe, particles, effects, audio);
    creditKill(run, foe, pilot, effects);
    loot.maybeDrop(foe.x, foe.y, rng, foe.elite ? LOOT_RULES.eliteDrops : 1, foe.elite);
    if (foe.kind === 'prism' && foe.scale >= 1) {
      const base = rng.range(0, TAU);
      for (let i = 0; i < FOES.prism.splits; i++) introduce(makeShard(foe, base + (i / FOES.prism.splits) * TAU, rng));
    }
  }

  /** Projectile resolution: player fire against hostiles, hostile fire against the pilot. */
  function resolveShots(dt) {
    for (const shot of arsenal.shots) {
      if (!shot.live) continue;

      if (shot.hostile) {
        const d2 = dist2(shot.x, shot.y, pilot.x, pilot.y);
        const touch = shot.radius + pilot.radius;
        if (d2 < touch * touch) {
          shot.live = false;
          particles.burst(shot.x, shot.y, 8, INK.red, { speed: 200, life: 0.35 });
          hurt(shot.damage, 'hostile fire');
        }
        continue;
      }

      for (const foe of foes) {
        if (!foe.alive || foe.spawnIn > 0) continue;
        const touch = shot.radius + foe.radius;
        if (dist2(shot.x, shot.y, foe.x, foe.y) > touch * touch) continue;
        if (shot.hits) {
          if (shot.hits.has(foe.id)) continue;
          shot.hits.add(foe.id);
        }
        hitFoe(shot, foe);
        if (shot.pierce > 0) shot.pierce--;
        else {
          shot.live = false;
          break;
        }
      }

      if (shot.live && boss && boss.state === 'fighting') {
        const touch = shot.radius + boss.radius * 0.92;
        if (dist2(shot.x, shot.y, boss.x, boss.y) < touch * touch) {
          const dealt = damageArchitect(boss, shot.damage);
          if (dealt > 0) {
            run.shotsHit++;
            effects.number(shot.x, shot.y, String(Math.round(dealt)), shot.crit ? INK.gold : INK.line, shot.crit ? 'crit' : 'normal');
            particles.burst(shot.x, shot.y, 6, INK.red, { speed: 220, life: 0.3 });
          }
          if (shot.pierce > 0) shot.pierce--;
          else shot.live = false;
        }
      }
    }
  }

  /** Walking into a hostile hurts, and shoves you both apart so you are never stuck inside one. */
  function resolveContact() {
    if (!pilot.alive) return;
    for (const foe of foes) {
      if (!foe.alive || foe.spawnIn > 0) continue;
      const touch = foe.radius + pilot.radius;
      if (dist2(foe.x, foe.y, pilot.x, pilot.y) > touch * touch) continue;
      const a = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
      pilot.vx += Math.cos(a) * 150;
      pilot.vy += Math.sin(a) * 150;
      foe.vx -= Math.cos(a) * 90;
      foe.vy -= Math.sin(a) * 90;
      hurt(foe.contact, `${foe.name.toLowerCase()} impact`);
    }
    if (boss && boss.state !== 'dying') {
      const touch = boss.radius * 0.78 + pilot.radius;
      if (dist2(boss.x, boss.y, pilot.x, pilot.y) < touch * touch) hurt(20, 'architect hull');
    }
  }

  /** Pause, mute and volume: available from every screen, handled in one place. */
  function globalKeys() {
    if (input.tapped('KeyM')) audio.setMuted(!audio.muted);
    if (input.tapped('KeyN')) audio.setMusic(!audio.musicOn);
    if (input.tapped('BracketLeft')) audio.setVolume(audio.volume - 0.1);
    if (input.tapped('BracketRight')) audio.setVolume(audio.volume + 0.1);
  }

  /** One fixed simulation step. Everything that moves, moves here. */
  game.update = (dt) => {
    time += dt;
    globalKeys();

    if (state === 'title') {
      effects.update(dt);
      motes.update(dt);
      if (input.tapped('Enter') || input.tapped('Space') || input.mouse.clicked) reset();
      return;
    }

    if (state === 'gameover' || state === 'victory') {
      effects.update(dt);
      particles.update(dt);
      motes.update(dt);
      if (input.tapped('KeyR')) reset();
      if (input.tapped('Escape')) state = 'title';
      return;
    }

    if (state === 'refit') {
      effects.update(dt);
      motes.update(dt);
      pickRefit();
      return;
    }

    if (paused) {
      if (input.tapped('KeyP') || input.tapped('Escape')) paused = false;
      if (input.tapped('KeyR')) {
        paused = false;
        reset();
      }
      if (input.tapped('Backspace')) {
        paused = false;
        state = 'title';
      }
      return;
    }

    if (input.tapped('KeyP') || input.tapped('Escape')) {
      paused = true;
      return;
    }
    if (input.tapped('KeyR')) {
      reset();
      return;
    }

    tickRun(run, dt);
    if (effects.hitStop > 0) {
      effects.update(dt);
      return;
    }

    // --- the pilot -------------------------------------------------------------------------
    if (pilot.alive) {
      aimPilot(pilot, input.mouse.x, input.mouse.y);
      updatePilot(pilot, input.axis(), run.mods, dt, particles, effects, audio);
      if (input.tapped('Space') && tryDash(pilot, input.axis(), run.mods, particles, effects, audio)) {
        bank(run, TOLERANCE.dashBankShare, effects, audio, pilot.x, pilot.y, 'DASH BANK · HALF');
      }
      if (input.tapped('KeyQ')) {
        const i = WEAPON_ORDER.indexOf(run.weapon);
        run.weapon = WEAPON_ORDER[(i + 1) % WEAPON_ORDER.length];
        audio.sfx.uiMove();
      }
      if (input.mouse.down && arsenal.fire(pilot, run.weapon, run.mods, rng, particles, effects, audio)) {
        run.shotsFired += WEAPONS[run.weapon].shots + run.mods.extraShots;
      }
    } else if (respawn > 0) {
      respawn -= dt;
      if (respawn <= 0) {
        revivePilot(pilot, run.mods);
        arsenal.clearHostile(particles);
        effects.ring(pilot.x, pilot.y, { to: 220, life: 0.6, colour: PILOT.hull, width: 4 });
      }
    }

    // --- the world -------------------------------------------------------------------------
    const svc = services(dt);
    for (const foe of director.update(dt, run.wave, rng)) introduce(foe);
    updateFoes(foes, pilot, svc);
    if (boss) updateArchitect(boss, pilot, svc);
    arsenal.update(dt, particles);
    hazards.update(dt, pilot, hurt, particles, audio);
    particles.update(dt);
    effects.update(dt);
    motes.update(dt);

    for (const drop of loot.update(dt, pilot, run.mods)) {
      const note = applyDrop(drop, pilot, run);
      effects.number(pilot.x, pilot.y - 28, note.text, note.colour);
      effects.ring(drop.x, drop.y, { to: 70, life: 0.3, colour: note.colour, width: 2 });
      audio.sfx.pickup();
    }

    resolveShots(dt);
    resolveContact();

    for (let i = breachMarks.length - 1; i >= 0; i--) {
      breachMarks[i].life -= dt;
      if (breachMarks[i].life <= 0) breachMarks.splice(i, 1);
    }
    if (threatCard) {
      threatCard.life -= dt;
      if (threatCard.life <= 0) threatCard = null;
    }

    for (let i = foes.length - 1; i >= 0; i--) if (!foes[i].alive) foes.splice(i, 1);
    run.foesLeft = boss ? 1 : foes.length + director.pending;

    // --- wave and run flow -----------------------------------------------------------------
    if (boss && !boss.alive) {
      boss = null;
      run.bossActive = false;
      finish('victory');
      return;
    }
    if (!boss && foes.length === 0 && director.pending === 0 && pilot.alive) {
      breaks += dt;
      if (breaks > 0.45) {
        breaks = 0;
        clearWave();
      }
    } else {
      breaks = 0;
    }
  };

  function clearWave() {
    const moved = bank(run, TOLERANCE.waveBankShare, effects, audio, pilot.x, pilot.y - 40, `WAVE ${String(run.wave).padStart(2, '0')} CLEARED`);
    effects.announce(`WAVE ${String(run.wave).padStart(2, '0')} CLEARED`, moved > 0 ? `POT BANKED  +${moved.toLocaleString('en-US')}` : 'NOTHING IN THE POT', { colour: INK.gold, time: 2.0 });
    if (isRefitWave(run.wave)) {
      refitOffers = offerRefits(run.mods, rng);
      refitHover = -1;
      if (refitOffers.length > 0) {
        state = 'refit';
        audio.setIntensity(0.1);
        return;
      }
    }
    beginWave(run.wave + 1);
  }

  /** The refit screen: keys 1-3 or a click, with the mouse highlighting the card under it. */
  function pickRefit() {
    const cw = 320;
    const gap = 36;
    const total = refitOffers.length * cw + (refitOffers.length - 1) * gap;
    const x0 = 1280 / 2 - total / 2;
    refitHover = -1;
    for (let i = 0; i < refitOffers.length; i++) {
      const x = x0 + i * (cw + gap);
      if (input.mouse.x >= x && input.mouse.x <= x + cw && input.mouse.y >= 268 && input.mouse.y <= 268 + 268) refitHover = i;
    }
    let chosen = -1;
    if (input.tapped('Digit1')) chosen = 0;
    if (input.tapped('Digit2')) chosen = 1;
    if (input.tapped('Digit3')) chosen = 2;
    if (input.mouse.clicked && refitHover >= 0) chosen = refitHover;
    if (chosen < 0 || chosen >= refitOffers.length) return;
    applyRefit(refitOffers[chosen], run.mods);
    applyMods();
    audio.sfx.upgrade();
    effects.flashScreen(INK.cyan, 0.4, 0.3);
    refitOffers = [];
    state = 'playing';
    beginWave(run.wave + 1);
  }

  game.get = {
    get paused() {
      return paused;
    },
  };
  Object.defineProperty(game, 'paused', { get: () => paused });

  /** Development and screenshot hook: jump straight to a wave with a given build. */
  game.stage = (opts) => {
    reset(opts.seed ?? 99);
    run.score = opts.score ?? run.score;
    run.best = opts.best ?? run.best;
    run.lives = opts.lives ?? run.lives;
    run.kills = opts.kills ?? run.kills;
    run.shotsFired = opts.shotsFired ?? run.shotsFired;
    run.shotsHit = opts.shotsHit ?? run.shotsHit;
    run.elapsed = opts.elapsed ?? run.elapsed;
    run.lastCause = opts.cause ?? run.lastCause;
    run.weapon = opts.weapon ?? run.weapon;
    for (const id of opts.refits ?? []) {
      const refit = REFITS.find((r) => r.id === id);
      if (refit) applyRefit(refit, run.mods);
    }
    applyMods();
    for (const kind of opts.seen ?? []) seen.add(kind);
    run.kindsMet = seen.size;
    director.clear();
    if (opts.wave) beginWave(opts.wave);
    run.pot = opts.pot ?? run.pot;
    run.streak = opts.streak ?? run.streak;
    run.bestMult = opts.bestMult ?? run.bestMult;
    if (opts.ledger) run.ledger = opts.ledger.slice();
    if (opts.deaths) run.deaths = opts.deaths.slice();
    if (opts.lastBand) run.lastBand = opts.lastBand;
    if (opts.health !== undefined) pilot.health = Math.min(opts.health, pilot.maxHealth);
    if (opts.shield !== undefined) pilot.shield = Math.min(opts.shield, pilot.maxShield);
    if (opts.prevBest !== undefined) run.prevBest = opts.prevBest;
    effects.clearBanners();
    return game;
  };
  game.setState = (next) => {
    state = next;
  };
  /** Capture hook: hold the frame where it is, so a staged moment can be photographed. */
  game.held = false;
  game.hold = () => {
    game.held = true;
  };
  /** Capture hook: open the refit screen with a real draw from the pool. */
  game.openRefit = (hover = 1) => {
    refitOffers = offerRefits(run.mods, rng);
    refitHover = hover;
    state = 'refit';
  };
  /** Capture hook: pull the trigger this instant, cooldown or not. */
  /** Capture hook: stop the wave director and wipe spawn marks, so a composed frame is clean. */
  game.quiesce = () => {
    director.clear();
    breachMarks.length = 0;
    run.foesLeft = foes.length;
  };
  game.fireNow = () => {
    pilot.fireCool = 0;
    if (arsenal.fire(pilot, run.weapon, run.mods, rng, particles, effects, audio)) {
      run.shotsFired += WEAPONS[run.weapon].shots + run.mods.extraShots;
    }
  };
  game.spawnAt = (kind, x, y) => {
    const foe = spawnFoe(kind, x, y, run.wave, rng);
    foe.spawnIn = 0;
    introduce(foe);
    return foe;
  };

  return game;
}
