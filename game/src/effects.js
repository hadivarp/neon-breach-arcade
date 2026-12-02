// Feedback that is not an entity: camera shake, full-screen flashes, shockwave rings, floating
// damage numbers and the banner that announces a wave or a boss phase.

import { clamp, easeOut, TAU } from './mathx.js';
import { SCREEN_SHAKE_CAP } from './config.js';

export function createEffects() {
  let shake = 0;
  let shakeX = 0;
  let shakeY = 0;
  let flashColour = '#ffffff';
  let flash = 0;
  let flashMax = 1;
  let hitStop = 0;
  const rings = [];
  const numbers = [];
  const banners = [];

  return {
    get offsetX() {
      return shakeX;
    },
    get offsetY() {
      return shakeY;
    },
    get rings() {
      return rings;
    },
    get numbers() {
      return numbers;
    },
    get banner() {
      return banners[0] ?? null;
    },
    get flashAlpha() {
      return flashMax > 0 ? flash / flashMax : 0;
    },
    get flashColour() {
      return flashColour;
    },
    /** Seconds of frozen simulation left; a kill lands harder when the world stops for 40 ms. */
    get hitStop() {
      return hitStop;
    },

    kick(amount) {
      shake = Math.min(SCREEN_SHAKE_CAP, shake + amount);
    },

    freeze(seconds) {
      hitStop = Math.max(hitStop, seconds);
    },

    flashScreen(colour, strength = 0.5, time = 0.25) {
      flashColour = colour;
      flashMax = time;
      flash = Math.max(flash, time * strength * 2);
    },

    /** An expanding ring: explosions, shockwaves, dash pops, boss area attacks. */
    ring(x, y, opts = {}) {
      rings.push({
        x, y,
        radius: opts.from ?? 6,
        to: opts.to ?? 90,
        life: opts.life ?? 0.42,
        max: opts.life ?? 0.42,
        width: opts.width ?? 3,
        colour: opts.colour ?? '#ffffff',
        fill: opts.fill ?? false,
      });
    },

    /** Floating damage number. `tier` picks the styling: normal, crit or heal. */
    number(x, y, text, colour, tier = 'normal') {
      if (numbers.length > 70) numbers.shift();
      // A piercing shot lands the same number on a crowd in one frame. Showing all of them is a
      // smudge, so repeats in the same place are tallied onto the one already there.
      for (const other of numbers) {
        if (other.text.startsWith(text) && Math.abs(other.x - x) < 90 && Math.abs(other.y - y) < 70) {
          other.repeats = (other.repeats ?? 1) + 1;
          other.text = `${text} x${other.repeats}`;
          other.life = other.max;
          return;
        }
      }
      numbers.push({
        x: x + (Math.random() - 0.5) * 42,
        y: y + (Math.random() - 0.5) * 18,
        vy: tier === 'crit' ? -78 : -54,
        life: tier === 'crit' ? 0.95 : 0.72,
        max: tier === 'crit' ? 0.95 : 0.72,
        text, colour, tier,
      });
    },

    /** Big centred announcement. Only one shows at a time; later ones queue behind it. */
    announce(title, subtitle, opts = {}) {
      banners.push({
        title, subtitle,
        life: opts.time ?? 2.0,
        max: opts.time ?? 2.0,
        colour: opts.colour ?? '#2ff3ff',
        danger: opts.danger ?? false,
      });
      if (banners.length > 3) banners.splice(0, banners.length - 3);
    },

    clearBanners() {
      banners.length = 0;
    },

    update(dt) {
      if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);
      shake = Math.max(0, shake - shake * 7.5 * dt - 6 * dt);
      const a = Math.random() * TAU;
      shakeX = Math.cos(a) * shake;
      shakeY = Math.sin(a) * shake;
      flash = Math.max(0, flash - dt);

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.max;
        r.radius = r.from === undefined ? r.radius : r.radius;
        r.shown = 6 + (r.to - 6) * easeOut(t);
        r.alpha = clamp(1 - t, 0, 1);
      }

      for (let i = numbers.length - 1; i >= 0; i--) {
        const n = numbers[i];
        n.life -= dt;
        if (n.life <= 0) {
          numbers.splice(i, 1);
          continue;
        }
        n.y += n.vy * dt;
        n.vy += 112 * dt;
      }

      if (banners.length > 0) {
        banners[0].life -= dt;
        if (banners[0].life <= 0) banners.shift();
      }
    },

    reset() {
      shake = 0;
      flash = 0;
      hitStop = 0;
      rings.length = 0;
      numbers.length = 0;
      banners.length = 0;
    },
  };
}
