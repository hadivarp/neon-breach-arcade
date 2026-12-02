// The hostiles and how each one thinks. One function per archetype, each short enough to read:
// a drone closes, a sentinel keeps its distance, a hunter lunges, a brute stamps, a warden does
// all three in turn.

import { ARENA, FOES } from './config.js';
import { FOE, SHOT, INK } from './palette.js';
import { TAU, clamp, dist, turnToward } from './mathx.js';

let nextId = 1;

/** Build one hostile of `kind`, scaled for `wave`, fading in at (x, y). */
export function spawnFoe(kind, x, y, wave, rng) {
  const spec = FOES[kind];
  const hpScale = 1 + (wave - 1) * 0.21;
  const speedScale = 1 + (wave - 1) * 0.028;
  const hp = Math.round(spec.hp * hpScale);
  return {
    id: nextId++,
    kind,
    name: spec.name,
    x, y,
    vx: 0, vy: 0,
    angle: rng.range(0, TAU),
    radius: spec.radius,
    hp,
    maxHp: hp,
    speed: spec.speed * speedScale,
    contact: spec.contact,
    score: spec.score,
    armor: spec.armor,
    elite: spec.elite === true,
    alive: true,
    flash: 0,
    spawnMax: spec.elite ? 1.4 : 0.55,
    spawnIn: spec.elite ? 1.4 : 0.55,
    seed: rng.range(0, 10),
    timer: rng.range(0, 1.4),
    charge: 0,
    lunge: 0,
    windup: 0,
    mode: 'close',
    modeLeft: 2.4,
    stunned: 0,
    laying: 0,
    scale: 1,
    seeded: false,
  };
}

/** A prism's shard: the same hostile at `shardScale`, with health and score scaled with it. */
export function makeShard(parent, angle, rng) {
  const spec = FOES.prism;
  const shard = spawnFoe('prism', parent.x + Math.cos(angle) * 18, parent.y + Math.sin(angle) * 18, 1, rng);
  shard.scale = spec.shardScale;
  shard.radius = spec.radius * spec.shardScale;
  shard.maxHp = Math.max(8, Math.round(parent.maxHp * 0.34));
  shard.hp = shard.maxHp;
  shard.score = Math.round(spec.score * 0.5);
  shard.speed = parent.speed * 1.5;
  shard.spawnIn = 0.2;
  shard.spawnMax = 0.2;
  shard.vx = Math.cos(angle) * 220;
  shard.vy = Math.sin(angle) * 220;
  return shard;
}

/** Where a wave comes from: just outside the fence, on whichever edge `rng` picks. */
export function edgeSpawnPoint(rng) {
  const margin = 46;
  const side = rng.int(0, 3);
  if (side === 0) return { x: rng.range(ARENA.x, ARENA.right), y: ARENA.y - margin };
  if (side === 1) return { x: ARENA.right + margin, y: rng.range(ARENA.y, ARENA.bottom) };
  if (side === 2) return { x: rng.range(ARENA.x, ARENA.right), y: ARENA.bottom + margin };
  return { x: ARENA.x - margin, y: rng.range(ARENA.y, ARENA.bottom) };
}

function steer(foe, tx, ty, speed, dt, accel = 6) {
  const a = Math.atan2(ty - foe.y, tx - foe.x);
  const k = 1 - Math.exp(-accel * dt);
  foe.vx += (Math.cos(a) * speed - foe.vx) * k;
  foe.vy += (Math.sin(a) * speed - foe.vy) * k;
  foe.angle = turnToward(foe.angle, Math.atan2(foe.vy, foe.vx), 9 * dt);
}

/** DRONE: closes on the pilot along a slowly rotating offset, so a pack arrives spread out. */
function thinkDrone(foe, pilot, ctxv) {
  const { dt } = ctxv;
  const swirl = Math.sin(ctxv.time * 0.8 + foe.seed) * 0.5;
  const a = Math.atan2(pilot.y - foe.y, pilot.x - foe.x) + swirl * 0.5;
  steer(foe, foe.x + Math.cos(a) * 100, foe.y + Math.sin(a) * 100, foe.speed, dt, 4.5);
}

/** SENTINEL: holds its standoff, strafes, and charges a visible shot before letting it go. */
function thinkSentinel(foe, pilot, ctxv) {
  const { dt, arsenal, audio } = ctxv;
  const spec = FOES.sentinel;
  const d = dist(foe.x, foe.y, pilot.x, pilot.y);
  const toward = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
  foe.angle = turnToward(foe.angle, toward, 3.4 * dt);

  const push = d < spec.standoff - 50 ? -1 : d > spec.standoff + 50 ? 1 : 0;
  const strafe = toward + Math.PI / 2 * (Math.sin(ctxv.time * 0.5 + foe.seed) > 0 ? 1 : -1);
  const tx = foe.x + Math.cos(toward) * push * 120 + Math.cos(strafe) * 70;
  const ty = foe.y + Math.sin(toward) * push * 120 + Math.sin(strafe) * 70;
  steer(foe, tx, ty, foe.speed, dt, 3.2);

  foe.timer += dt;
  const period = spec.fireEvery;
  foe.charge = clamp((foe.timer - (period - 0.75)) / 0.75, 0, 1);
  if (foe.timer >= period) {
    foe.timer = 0;
    foe.charge = 0;
    const lead = 0.22;
    const aim = Math.atan2(pilot.y + pilot.vy * lead - foe.y, pilot.x + pilot.vx * lead - foe.x);
    arsenal.fireHostile(foe.x + Math.cos(aim) * foe.radius, foe.y + Math.sin(aim) * foe.radius, aim, spec.shotSpeed, spec.shotDamage, 6.5);
    ctxv.particles.burst(foe.x, foe.y, 8, SHOT.hostile, { angle: aim, arc: 0.9, speed: 180, life: 0.25 });
    audio.sfx.hostileShot();
  }
}

/** HUNTER: stalks, then commits to a straight lunge it cannot steer out of. */
function thinkHunter(foe, pilot, ctxv) {
  const { dt } = ctxv;
  const spec = FOES.hunter;
  foe.timer += dt;
  if (foe.lunge > 0) {
    foe.lunge -= dt * 2.6;
    foe.angle = turnToward(foe.angle, Math.atan2(foe.vy, foe.vx), 2 * dt);
  } else if (foe.timer >= spec.lungeEvery) {
    foe.timer = 0;
    foe.lunge = 1;
    const a = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
    foe.vx = Math.cos(a) * spec.lungeSpeed;
    foe.vy = Math.sin(a) * spec.lungeSpeed;
    ctxv.particles.burst(foe.x, foe.y, 9, FOE.hunter, { angle: a + Math.PI, arc: 1.1, speed: 220, life: 0.3 });
  } else {
    steer(foe, pilot.x, pilot.y, foe.speed, dt, 5.5);
  }
}

/** BRUTE: walks straight at you and stamps out a shockwave you have to be elsewhere for. */
function thinkBrute(foe, pilot, ctxv) {
  const { dt, effects, audio, particles } = ctxv;
  const spec = FOES.brute;
  steer(foe, pilot.x, pilot.y, foe.speed, dt, 2.6);
  foe.timer += dt;
  foe.windup = clamp((foe.timer - (spec.shockEvery - 1.3)) / 1.3, 0, 1);
  if (foe.timer >= spec.shockEvery) {
    foe.timer = 0;
    foe.windup = 0;
    ctxv.hazards.shockwave(foe.x, foe.y, spec.shockRadius, spec.shockDamage, FOE.brute, 0.45, spec.shockInner);
    effects.kick(5);
    particles.burst(foe.x, foe.y, 20, FOE.brute, { speed: 280, life: 0.45 });
    audio.sfx.bossBlast();
  }
}

/** WEAVER: backs off along an arc and leaves armed mines where you most want to stand. */
function thinkWeaver(foe, pilot, ctxv) {
  const { dt, hazards, particles, audio } = ctxv;
  const spec = FOES.weaver;
  const toward = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
  foe.angle = turnToward(foe.angle, toward, 3 * dt);
  // It keeps a lane open between itself and the pilot, orbiting rather than closing.
  const orbit = toward + Math.PI * (0.62 + Math.sin(ctxv.time * 0.5 + foe.seed) * 0.16);
  steer(foe, foe.x + Math.cos(orbit) * 140, foe.y + Math.sin(orbit) * 140, foe.speed, dt, 3.4);

  foe.timer += dt;
  foe.laying = Math.max(0, foe.laying - dt);
  if (foe.timer >= spec.mineEvery) {
    foe.timer = 0;
    foe.laying = 0.45;
    hazards.layMine(foe.x, foe.y, spec);
    particles.burst(foe.x, foe.y, 7, SHOT.mine, { speed: 110, life: 0.3 });
    audio.sfx.hostileShot();
  }
}

/** PRISM: drifts in, hard to miss, and pays you back with two faster shards when it breaks. */
function thinkPrism(foe, pilot, ctxv) {
  const { dt } = ctxv;
  const drift = Math.sin(ctxv.time * 0.7 + foe.seed) * 0.6;
  const a = Math.atan2(pilot.y - foe.y, pilot.x - foe.x) + drift;
  steer(foe, foe.x + Math.cos(a) * 120, foe.y + Math.sin(a) * 120, foe.speed * (foe.scale < 1 ? 1.4 : 1), dt, 3);
}

/** WARDEN: the elite. Three stances on a timer — ring fire, a charge, then a drone drop. */
function thinkWarden(foe, pilot, ctxv) {
  const { dt, arsenal, audio, particles, effects, rng } = ctxv;
  foe.modeLeft -= dt;
  const toward = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
  foe.angle = turnToward(foe.angle, toward, 2.2 * dt);

  if (foe.modeLeft <= 0) {
    foe.mode = foe.mode === 'close' ? 'volley' : foe.mode === 'volley' ? 'charge' : foe.mode === 'charge' ? 'seed' : 'close';
    foe.modeLeft = foe.mode === 'volley' ? 2.1 : foe.mode === 'charge' ? 1.9 : foe.mode === 'seed' ? 1.1 : 2.4;
    foe.timer = 0;
    foe.charge = 0;
    foe.seeded = false;
  }

  if (foe.mode === 'close') {
    steer(foe, pilot.x, pilot.y, foe.speed, dt, 3);
  } else if (foe.mode === 'volley') {
    steer(foe, foe.x - (pilot.x - foe.x) * 0.3, foe.y - (pilot.y - foe.y) * 0.3, foe.speed * 0.6, dt, 2);
    foe.timer += dt;
    foe.charge = clamp(foe.timer / 0.7, 0, 1);
    if (foe.timer >= 0.7) {
      foe.timer = 0;
      const n = 11;
      for (let i = 0; i < n; i++) {
        arsenal.fireHostile(foe.x, foe.y, foe.seed + (i / n) * TAU + ctxv.time * 0.4, 230, 10, 7);
      }
      effects.ring(foe.x, foe.y, { to: 90, life: 0.3, colour: FOE.warden, width: 2.5 });
      audio.sfx.hostileShot();
    }
  } else if (foe.mode === 'charge') {
    foe.timer += dt;
    foe.charge = clamp(foe.timer / 0.6, 0, 1);
    if (foe.timer < 0.6) {
      foe.vx *= 0.9;
      foe.vy *= 0.9;
    } else if (foe.timer < 0.7) {
      foe.vx = Math.cos(toward) * 620;
      foe.vy = Math.sin(toward) * 620;
      particles.burst(foe.x, foe.y, 16, FOE.warden, { angle: toward + Math.PI, arc: 1.2, speed: 300, life: 0.4 });
      audio.sfx.dash();
    }
  } else {
    foe.vx *= 0.86;
    foe.vy *= 0.86;
    foe.timer += dt;
    if (foe.timer > 0.55 && !foe.seeded) {
      foe.seeded = true;
      for (let i = 0; i < 2; i++) {
        const a = rng.range(0, TAU);
        ctxv.spawn(spawnFoe('drone', foe.x + Math.cos(a) * 50, foe.y + Math.sin(a) * 50, ctxv.wave, rng));
      }
      effects.ring(foe.x, foe.y, { to: 120, life: 0.4, colour: FOE.drone, width: 3 });
      audio.sfx.waveStart(3);
    }

  }
}

const BRAINS = { drone: thinkDrone, sentinel: thinkSentinel, hunter: thinkHunter, brute: thinkBrute, weaver: thinkWeaver, prism: thinkPrism, warden: thinkWarden };

/**
 * Advance every hostile: fade-in, brain, separation, walls. `ctxv` carries the shared services
 * (dt, time, rng, particles, effects, audio, arsenal, spawn, wave).
 */
export function updateFoes(foes, pilot, ctxv) {
  const { dt } = ctxv;
  for (const foe of foes) {
    if (!foe.alive) continue;
    foe.flash = Math.max(0, foe.flash - dt * 7);
    if (foe.spawnIn > 0) {
      foe.spawnIn -= dt;
      foe.vx *= 0.9;
      foe.vy *= 0.9;
      foe.x += foe.vx * dt;
      foe.y += foe.vy * dt;
      continue;
    }
    if (foe.stunned > 0) {
      foe.stunned -= dt;
      foe.vx *= 0.88;
      foe.vy *= 0.88;
    } else {
      (BRAINS[foe.kind] ?? thinkDrone)(foe, pilot, ctxv);
    }

    foe.x += foe.vx * dt;
    foe.y += foe.vy * dt;

    // The fence pens hostiles in too, so nothing sits safely off screen shooting you.
    const r = foe.radius;
    if (foe.x < ARENA.x + r) {
      foe.x = ARENA.x + r;
      foe.vx = Math.abs(foe.vx) * 0.5;
    }
    if (foe.x > ARENA.right - r) {
      foe.x = ARENA.right - r;
      foe.vx = -Math.abs(foe.vx) * 0.5;
    }
    if (foe.y < ARENA.y + r) {
      foe.y = ARENA.y + r;
      foe.vy = Math.abs(foe.vy) * 0.5;
    }
    if (foe.y > ARENA.bottom - r) {
      foe.y = ARENA.bottom - r;
      foe.vy = -Math.abs(foe.vy) * 0.5;
    }
  }

  separate(foes, dt);
}

/** Hostiles push each other apart. Overlapping silhouettes are unreadable, and unfair. */
function separate(foes, dt) {
  for (let i = 0; i < foes.length; i++) {
    const a = foes[i];
    if (!a.alive || a.spawnIn > 0) continue;
    for (let j = i + 1; j < foes.length; j++) {
      const b = foes[j];
      if (!b.alive || b.spawnIn > 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const want = (a.radius + b.radius) * 0.92;
      const d2 = dx * dx + dy * dy;
      if (d2 > want * want || d2 < 0.0001) continue;
      const d = Math.sqrt(d2);
      const push = (want - d) / d * 0.5;
      const massA = b.elite ? 0 : 1;
      const massB = a.elite ? 0 : 1;
      a.x -= dx * push * massA;
      a.y -= dy * push * massA;
      b.x += dx * push * massB;
      b.y += dy * push * massB;
    }
  }
}

/** Damage a hostile through its armour. Returns the damage actually dealt. */
export function damageFoe(foe, amount) {
  const dealt = Math.max(1, amount - foe.armor);
  foe.hp -= dealt;
  foe.flash = 1;
  if (foe.hp <= 0) foe.alive = false;
  return dealt;
}

/** The death: debris, a ring, a shove on the camera. Bigger hostiles get a bigger send-off. */
export function burstFoe(foe, particles, effects, audio) {
  const colour = FOE[foe.kind] ?? FOE.drone;
  const big = foe.radius > 20;
  particles.debris(foe.x, foe.y, big ? 18 : 8, colour);
  particles.burst(foe.x, foe.y, big ? 30 : 15, colour, { speed: big ? 320 : 220, life: big ? 0.65 : 0.45 });
  effects.ring(foe.x, foe.y, { to: foe.radius * (big ? 5 : 3.4), life: big ? 0.5 : 0.34, colour, width: big ? 4 : 2.2 });
  effects.kick(big ? 9 : 2.4);
  if (big) effects.flashScreen(colour, 0.22, 0.18);
  effects.freeze(foe.elite ? 0.09 : big ? 0.045 : 0.018);
  audio.sfx.foeDie(big);
}
