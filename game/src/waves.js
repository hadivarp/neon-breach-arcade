// The wave director: what is drawn into the arena, when, and in what order. Ten waves, the
// last of them THE ARCHITECT. Hostiles arrive in timed batches rather than all at once, so the
// sheet fills at a readable rate and the player always has somewhere to stand.

import { RUN, WAVE_NAMES, FOES } from './config.js';
import { spawnFoe, edgeSpawnPoint } from './enemies.js';

/**
 * Each wave is a list of batches: `kind` x `count`, released `at` seconds into the wave.
 * Refits are offered after the waves listed in REFIT_AFTER.
 */
export const WAVE_PLAN = [
  [{ kind: 'drone', count: 3, at: 0 }, { kind: 'drone', count: 3, at: 4.5 }],
  [{ kind: 'drone', count: 4, at: 0 }, { kind: 'hunter', count: 2, at: 4 }, { kind: 'drone', count: 3, at: 8 }],
  [{ kind: 'sentinel', count: 2, at: 0 }, { kind: 'drone', count: 4, at: 2.5 }, { kind: 'sentinel', count: 2, at: 7 }],
  [{ kind: 'hunter', count: 3, at: 0 }, { kind: 'drone', count: 4, at: 3.5 }, { kind: 'hunter', count: 3, at: 7.5 }],
  [{ kind: 'warden', count: 1, at: 0 }, { kind: 'drone', count: 4, at: 2.5 }, { kind: 'hunter', count: 3, at: 8 }],
  [{ kind: 'brute', count: 2, at: 0 }, { kind: 'drone', count: 6, at: 1.5 }, { kind: 'sentinel', count: 3, at: 4.5 }, { kind: 'brute', count: 2, at: 8 }],
  [{ kind: 'weaver', count: 3, at: 0 }, { kind: 'hunter', count: 5, at: 2.5 }, { kind: 'weaver', count: 1, at: 5.5 }, { kind: 'sentinel', count: 3, at: 7.5 }],
  [{ kind: 'prism', count: 3, at: 0 }, { kind: 'drone', count: 5, at: 2.5 }, { kind: 'brute', count: 2, at: 5.5 }, { kind: 'prism', count: 2, at: 9 }],
  [{ kind: 'warden', count: 1, at: 0 }, { kind: 'weaver', count: 2, at: 2 }, { kind: 'brute', count: 2, at: 5 }, { kind: 'prism', count: 2, at: 8 }, { kind: 'hunter', count: 4, at: 11 }],
  [],
];

export const REFIT_AFTER = [2, 4, 6, 8, 9];

/** Everything a wave will contain, for the banner that announces it. */
export function waveRoster(wave) {
  const plan = WAVE_PLAN[wave - 1] ?? [];
  const tally = new Map();
  for (const batch of plan) tally.set(batch.kind, (tally.get(batch.kind) ?? 0) + batch.count);
  return [...tally].map(([kind, count]) => `${count}x ${FOES[kind].name}`).join('  ·  ');
}

export function waveTotal(wave) {
  return (WAVE_PLAN[wave - 1] ?? []).reduce((n, b) => n + b.count, 0);
}

export function createDirector() {
  let queue = [];
  let elapsed = 0;

  return {
    get pending() {
      return queue.length;
    },

    /** Load a wave's batches. Wave 10 loads nothing: the boss is spawned by the run itself. */
    begin(wave) {
      elapsed = 0;
      queue = (WAVE_PLAN[wave - 1] ?? []).map((b) => ({ ...b }));
    },

    /** Release any batch whose time has come. Returns the hostiles drawn in this frame. */
    update(dt, wave, rng) {
      elapsed += dt;
      const born = [];
      for (let i = queue.length - 1; i >= 0; i--) {
        const batch = queue[i];
        if (elapsed < batch.at) continue;
        for (let n = 0; n < batch.count; n++) {
          const at = edgeSpawnPoint(rng);
          born.push(spawnFoe(batch.kind, at.x, at.y, wave, rng));
        }
        queue.splice(i, 1);
      }
      return born;
    },

    clear() {
      queue = [];
      elapsed = 0;
    },
  };
}

export function waveName(wave) {
  return WAVE_NAMES[Math.min(wave, RUN.waves) - 1] ?? WAVE_NAMES[0];
}

export function isRefitWave(wave) {
  return REFIT_AFTER.includes(wave);
}
