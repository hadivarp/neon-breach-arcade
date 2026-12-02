// The pilot: movement, the dash, the two health pools and the rules for taking a hit.
// Nothing here knows about hostiles — damage arrives from outside through `hurt()`.

import { ARENA, PILOT_STATS, RUN } from './config.js';
import { PILOT } from './palette.js';
import { clamp, TAU } from './mathx.js';

export function createPilot() {
  return {
    x: ARENA.cx,
    y: ARENA.cy,
    vx: 0,
    vy: 0,
    aim: -Math.PI / 2,
    radius: PILOT_STATS.radius,
    health: PILOT_STATS.maxHealth,
    maxHealth: PILOT_STATS.maxHealth,
    shield: PILOT_STATS.maxShield,
    maxShield: PILOT_STATS.maxShield,
    sinceHit: 99,
    invuln: RUN.spawnGrace,
    hurtFlash: 0,
    thrust: 0,
    dashLeft: 0,
    dashCool: 0,
    dashAngle: 0,
    fireCool: 0,
    alive: true,
    trail: [],
  };
}

/** Move, dash and regenerate. `mods` is the run's upgrade state; `want` is the input axis. */
export function updatePilot(pilot, want, mods, dt, particles, effects, audio) {
  const speed = PILOT_STATS.speed * mods.speedMul;
  pilot.sinceHit += dt;
  pilot.invuln = Math.max(0, pilot.invuln - dt);
  pilot.hurtFlash = Math.max(0, pilot.hurtFlash - dt * 2.4);
  pilot.fireCool = Math.max(0, pilot.fireCool - dt);
  pilot.dashCool = Math.max(0, pilot.dashCool - dt);

  if (pilot.dashLeft > 0) {
    pilot.dashLeft -= dt;
    pilot.vx = Math.cos(pilot.dashAngle) * PILOT_STATS.dashSpeed;
    pilot.vy = Math.sin(pilot.dashAngle) * PILOT_STATS.dashSpeed;
    if (Math.random() < 0.9) {
      particles.emit({
        x: pilot.x, y: pilot.y, colour: PILOT.dash,
        vx: -pilot.vx * 0.12 + (Math.random() - 0.5) * 60,
        vy: -pilot.vy * 0.12 + (Math.random() - 0.5) * 60,
        life: 0.3, size: 3, drag: 3.4, shape: 'spark',
      });
    }
  } else {
    const targetX = want.x * speed;
    const targetY = want.y * speed;
    const rate = (want.x !== 0 || want.y !== 0) ? PILOT_STATS.accel : PILOT_STATS.friction;
    const k = 1 - Math.exp(-rate * dt);
    pilot.vx += (targetX - pilot.vx) * k;
    pilot.vy += (targetY - pilot.vy) * k;
  }

  pilot.x += pilot.vx * dt;
  pilot.y += pilot.vy * dt;
  pilot.thrust = clamp(Math.hypot(pilot.vx, pilot.vy) / speed, 0, 1.6);

  // The arena fence stops the pilot dead; bleeding speed into the wall feels better than bouncing.
  const r = pilot.radius;
  if (pilot.x < ARENA.x + r) {
    pilot.x = ARENA.x + r;
    pilot.vx *= -0.2;
  }
  if (pilot.x > ARENA.right - r) {
    pilot.x = ARENA.right - r;
    pilot.vx *= -0.2;
  }
  if (pilot.y < ARENA.y + r) {
    pilot.y = ARENA.y + r;
    pilot.vy *= -0.2;
  }
  if (pilot.y > ARENA.bottom - r) {
    pilot.y = ARENA.bottom - r;
    pilot.vy *= -0.2;
  }

  if (pilot.sinceHit > PILOT_STATS.shieldDelay && pilot.shield < pilot.maxShield) {
    pilot.shield = Math.min(pilot.maxShield, pilot.shield + PILOT_STATS.shieldRegen * mods.shieldRegenMul * dt);
  }

  pilot.trail.push({ x: pilot.x, y: pilot.y, life: 0.34 });
  for (let i = pilot.trail.length - 1; i >= 0; i--) {
    pilot.trail[i].life -= dt;
    if (pilot.trail[i].life <= 0) pilot.trail.splice(i, 1);
  }
  if (pilot.trail.length > 26) pilot.trail.splice(0, pilot.trail.length - 26);
}

/** Begin a dash if one is charged. Returns true when it fired, so the caller can sound it. */
export function tryDash(pilot, want, mods, particles, effects, audio) {
  if (pilot.dashCool > 0 || pilot.dashLeft > 0) return false;
  const moving = want.x !== 0 || want.y !== 0;
  pilot.dashAngle = moving ? Math.atan2(want.y, want.x) : pilot.aim;
  pilot.dashLeft = PILOT_STATS.dashTime;
  pilot.dashCool = PILOT_STATS.dashCooldown * mods.dashCoolMul;
  pilot.invuln = Math.max(pilot.invuln, PILOT_STATS.dashTime + PILOT_STATS.dashInvuln);
  effects.ring(pilot.x, pilot.y, { to: 54, life: 0.3, colour: PILOT.dash, width: 2 });
  particles.burst(pilot.x, pilot.y, 14, PILOT.dash, { speed: 230, life: 0.3, angle: pilot.dashAngle + Math.PI, arc: 1.5 });
  audio.sfx.dash();
  return true;
}

/**
 * Apply `amount` of damage. Shield soaks first and bleeds into health only when it empties.
 * Returns 'none', 'shield', 'health' or 'down'.
 */
export function hurtPilot(pilot, amount, mods, particles, effects, audio) {
  if (pilot.invuln > 0 || !pilot.alive) return 'none';
  pilot.sinceHit = 0;
  pilot.invuln = PILOT_STATS.invulnOnHit;
  pilot.hurtFlash = 1;
  let left = amount;
  let outcome = 'shield';
  if (pilot.shield > 0) {
    const soaked = Math.min(pilot.shield, left);
    pilot.shield -= soaked;
    left -= soaked;
    effects.ring(pilot.x, pilot.y, { to: 50, life: 0.3, colour: PILOT.shield, width: 2.4 });
    if (pilot.shield <= 0) audio.sfx.shieldBreak();
  }
  if (left > 0) {
    pilot.health -= left;
    outcome = 'health';
    effects.kick(7);
    effects.flashScreen('#ff2f55', 0.4, 0.22);
    audio.sfx.playerHurt();
    particles.burst(pilot.x, pilot.y, 16, '#ff5577', { speed: 210, life: 0.5 });
  } else {
    effects.kick(3);
    audio.sfx.foeHit();
  }
  if (pilot.health <= 0) {
    pilot.health = 0;
    pilot.alive = false;
    outcome = 'down';
  }
  return outcome;
}

/** Full repair and a breath of mercy: used on respawn and at the start of a run. */
export function revivePilot(pilot, mods) {
  pilot.health = pilot.maxHealth;
  pilot.shield = pilot.maxShield;
  pilot.alive = true;
  pilot.invuln = RUN.spawnGrace;
  pilot.vx = 0;
  pilot.vy = 0;
  pilot.x = ARENA.cx;
  pilot.y = ARENA.cy;
  pilot.dashLeft = 0;
  pilot.dashCool = 0;
  pilot.trail.length = 0;
}

/** The pilot's explosion, loud enough that losing a life is never a surprise. */
export function blowUpPilot(pilot, particles, effects, audio) {
  effects.kick(18);
  effects.flashScreen('#ff3355', 0.85, 0.45);
  effects.ring(pilot.x, pilot.y, { to: 190, life: 0.6, colour: '#ff5577', width: 4 });
  effects.ring(pilot.x, pilot.y, { to: 120, life: 0.45, colour: '#ffffff', width: 2 });
  particles.debris(pilot.x, pilot.y, 26, PILOT.hull);
  particles.burst(pilot.x, pilot.y, 34, '#ff7799', { speed: 330, life: 0.8 });
  for (let i = 0; i < 8; i++) particles.smoke(pilot.x + (Math.random() - 0.5) * 30, pilot.y + (Math.random() - 0.5) * 30, '#6a2a3a', 14);
  audio.sfx.foeDie(true);
  audio.sfx.gameOver();
}

/** Point the ship at the cursor. Kept apart from movement so screenshots can aim without input. */
export function aimPilot(pilot, targetX, targetY) {
  pilot.aim = Math.atan2(targetY - pilot.y, targetX - pilot.x);
  if (!Number.isFinite(pilot.aim)) pilot.aim = -Math.PI / 2;
  pilot.aim = ((pilot.aim % TAU) + TAU) % TAU;
}
