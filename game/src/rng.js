// A small seeded generator. Every spawn, drift and scatter angle comes through here so a seed
// replays exactly: that is what makes the screenshot scenes in shots.js reproducible.

/** mulberry32: 32 bits of state, good enough for an arcade game and three lines long. */
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Float in [lo, hi). */
    range: (lo, hi) => lo + next() * (hi - lo),
    /** Integer in [lo, hi]. */
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    /** True with probability `p`. */
    chance: (p) => next() < p,
    /** One member of `list`. */
    pick: (list) => list[Math.floor(next() * list.length) % list.length],
    /** Fisher-Yates, in place, returning the same array. */
    shuffle: (list) => {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
  };
}
