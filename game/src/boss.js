// THE ARCHITECT: the author of the sheet, and the last wave. Three phases, each with its own
// named attack set, and not one of them lands without a telegraph the player can read and beat.

import { ARENA, BOSS, FOES } from './config.js';
import { INK, FOE } from './palette.js';
import { TAU, clamp, approach } from './mathx.js';
import { ringVolley } from './weapons.js';
import { spawnFoe } from './enemies.js';

export const PHASE_NAMES = ['PROJECTILE GEOMETRY', 'AREA DENIAL', 'FINAL REVISION'];

/** The attack rotation of each phase, by name; `runAttack` below does the work. */
const PHASE_ATTACKS = [
  ['ring', 'burst', 'ring'],
  ['beams', 'wave', 'burst', 'seed'],
  ['spiral', 'cross', 'wave', 'seed'],
];

/** Seconds of quiet between attacks, per phase: the pressure is in the gaps closing. */
const PHASE_REST = [1.25, 0.92, 0.6];

export function createArchitect() {
  return {
    name: BOSS.name,
    x: ARENA.cx,
    y: ARENA.y + 190,
    vx: 0,
    vy: 0,
    radius: BOSS.radius,
    hp: BOSS.hp,
    maxHp: BOSS.hp,
    phase: 0,
    phaseName: PHASE_NAMES[0],
    state: 'entering',
    stateLeft: BOSS.entryTime,
    alpha: 0,
    flash: 0,
    spin: 0,
    charge: 0,
    attackIndex: 0,
    attackLeft: 2.2,
    busy: 0,
    spiralLeft: 0,
    spiralAngle: 0,
    drift: 0,
    alive: true,
  };
}

/** Damage the boss. It is untouchable while it arrives and while a phase is turning over. */
export function damageArchitect(boss, amount) {
  if (boss.state !== 'fighting') return 0;
  boss.hp -= amount;
  boss.flash = 1;
  if (boss.hp <= 0) {
    boss.hp = 0;
    boss.state = 'dying';
    boss.stateLeft = 3.0;
  }
  return amount;
}

/**
 * One frame of the fight. `ctxv` carries dt, time, rng, particles, effects, audio, arsenal,
 * hazards and spawn — the same services every hostile is given.
 */
export function updateArchitect(boss, pilot, ctxv) {
  const { dt, effects, audio, particles } = ctxv;
  boss.flash = Math.max(0, boss.flash - dt * 6);
  boss.spin += dt * (0.26 + boss.phase * 0.12);
  boss.drift += dt;

  if (boss.state === 'entering') {
    boss.alpha = approach(boss.alpha, 1, 2.2, dt);
    boss.charge = clamp(1 - boss.stateLeft / BOSS.entryTime, 0, 1);
    boss.stateLeft -= dt;
    if (boss.stateLeft <= 0) {
      boss.state = 'fighting';
      boss.charge = 0;
      boss.attackLeft = 1.2;
      effects.kick(16);
      effects.flashScreen(INK.red, 0.7, 0.5);
    }
    return;
  }

  if (boss.state === 'shifting') {
    boss.charge = clamp(Math.sin((1 - boss.stateLeft / BOSS.phaseShift) * Math.PI), 0, 1);
    boss.stateLeft -= dt;
    if (Math.random() < 0.6) {
      particles.burst(boss.x, boss.y, 3, FOE.architectCore, { speed: 420, life: 0.6 });
    }
    if (boss.stateLeft <= 0) {
      boss.state = 'fighting';
      boss.charge = 0;
      boss.attackIndex = 0;
      boss.attackLeft = 0.9;
    }
    return;
  }

  if (boss.state === 'dying') {
    boss.stateLeft -= dt;
    boss.alpha = clamp(boss.stateLeft / 3.0, 0, 1) * 0.9 + 0.1;
    if (Math.random() < 0.55) {
      const a = Math.random() * TAU;
      const r = Math.random() * boss.radius * 1.3;
      ctxv.effects.ring(boss.x + Math.cos(a) * r, boss.y + Math.sin(a) * r, { to: 80, life: 0.4, colour: INK.red, width: 3 });
      particles.burst(boss.x + Math.cos(a) * r, boss.y + Math.sin(a) * r, 10, INK.red, { speed: 260, life: 0.6 });
      ctxv.effects.kick(5);
      audio.sfx.foeDie(true);
    }
    if (boss.stateLeft <= 0) boss.alive = false;
    return;
  }

  // Fighting: a slow figure-of-eight across the top half, so it is never cornered or static.
  const tx = ARENA.cx + Math.sin(boss.drift * 0.32) * ARENA.w * 0.28;
  const ty = ARENA.y + 210 + Math.sin(boss.drift * 0.54) * 70;
  boss.vx = approach(boss.vx, (tx - boss.x) * 1.5, 2, dt);
  boss.vy = approach(boss.vy, (ty - boss.y) * 1.5, 2, dt);
  boss.x += boss.vx * dt;
  boss.y += boss.vy * dt;

  // A phase turns over the moment the health bar crosses its mark.
  const share = boss.hp / boss.maxHp;
  const nextPhase = share <= BOSS.phaseAt[1] ? 2 : share <= BOSS.phaseAt[0] ? 1 : 0;
  if (nextPhase > boss.phase) {
    boss.phase = nextPhase;
    boss.phaseName = PHASE_NAMES[nextPhase];
    boss.state = 'shifting';
    boss.stateLeft = BOSS.phaseShift;
    boss.spiralLeft = 0;
    ctxv.arsenal.clearHostile(particles);
    ctxv.hazards.clear();
    effects.kick(20);
    effects.flashScreen('#ffffff', 0.8, 0.5);
    effects.ring(boss.x, boss.y, { to: 900, life: 0.9, colour: INK.red, width: 7 });
    effects.announce(`PHASE ${nextPhase + 1}`, PHASE_NAMES[nextPhase], { colour: INK.red, danger: true, time: 2.0 });
    audio.sfx.bossPhase();
    return;
  }

  if (boss.spiralLeft > 0) {
    boss.spiralLeft -= dt;
    boss.spiralAngle += dt * 5.4;
    if (Math.random() < 0.7) {
      for (let arm = 0; arm < 3; arm++) {
        ctxv.arsenal.fireHostile(boss.x, boss.y, boss.spiralAngle + (arm / 3) * TAU, 250, 12, 7);
      }
    }
    return;
  }

  boss.attackLeft -= dt;
  boss.charge = clamp(1 - boss.attackLeft / 0.9, 0, 1);
  if (boss.attackLeft <= 0) {
    const set = PHASE_ATTACKS[boss.phase];
    const attack = set[boss.attackIndex % set.length];
    boss.attackIndex++;
    boss.attackLeft = PHASE_REST[boss.phase] + 0.9;
    boss.charge = 0;
    runAttack(boss, attack, pilot, ctxv);
  }
}

/** Each attack, in one short block. The telegraph is always the first thing it does. */
function runAttack(boss, attack, pilot, ctxv) {
  const { arsenal, hazards, audio, effects, particles, rng } = ctxv;
  const aim = Math.atan2(pilot.y - boss.y, pilot.x - boss.x);

  if (attack === 'ring') {
    const count = 16 + boss.phase * 6;
    ringVolley(arsenal, boss.x, boss.y, count, 210 + boss.phase * 30, 12, rng.range(0, TAU), 7);
    effects.ring(boss.x, boss.y, { to: 170, life: 0.4, colour: INK.red, width: 4 });
    audio.sfx.bossBlast();
  } else if (attack === 'burst') {
    for (let i = 0; i < 3; i++) {
      for (let s = -1; s <= 1; s++) {
        arsenal.fireHostile(boss.x, boss.y, aim + s * 0.17, 320 + i * 40, 13, 7);
      }
    }
    particles.burst(boss.x, boss.y, 12, INK.red, { angle: aim, arc: 0.8, speed: 240, life: 0.3 });
    audio.sfx.hostileShot();
  } else if (attack === 'beams') {
    for (let i = 0; i < 3; i++) {
      hazards.beam(boss.x, boss.y, aim + (i / 3) * TAU, { warn: 1.0, fire: 0.75, spin: 0.46, damage: 26, follow: boss });
    }
    audio.sfx.bossTelegraph();
  } else if (attack === 'cross') {
    for (let i = 0; i < 4; i++) {
      hazards.beam(boss.x, boss.y, (i / 4) * TAU, { warn: 0.85, fire: 0.9, spin: 0.9, damage: 28, follow: boss });
    }
    audio.sfx.bossTelegraph();
  } else if (attack === 'wave') {
    hazards.shockwave(boss.x, boss.y, 560 + boss.phase * 120, 22, INK.red, 1.0);
    effects.kick(9);
    audio.sfx.bossBlast();
  } else if (attack === 'spiral') {
    boss.spiralLeft = 2.2;
    boss.spiralAngle = rng.range(0, TAU);
    audio.sfx.bossTelegraph();
  } else if (attack === 'seed') {
    const kind = boss.phase >= 2 ? 'hunter' : 'drone';
    for (let i = 0; i < (boss.phase >= 2 ? 2 : 3); i++) {
      const a = rng.range(0, TAU);
      ctxv.spawn(spawnFoe(kind, boss.x + Math.cos(a) * 90, boss.y + Math.sin(a) * 90, 9, rng));
    }
    effects.ring(boss.x, boss.y, { to: 200, life: 0.5, colour: FOE[kind], width: 3 });
    audio.sfx.waveStart(5);
  }
}
