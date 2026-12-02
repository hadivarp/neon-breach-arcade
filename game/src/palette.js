// THE ARCHITECT draws the arena as a blueprint and you are the correction it never approved.
// Two ink rules keep a crowded sheet readable: everything cool is drafting, everything RED is
// danger — hostile fire, threat callouts, damage. Nothing decorative is ever red.

export const SHEET = {
  deep: '#040d1f',
  base: '#0a1c3f',
  wash: '#0d2350',
  gridMinor: 'rgba(126, 196, 255, 0.085)',
  gridMajor: 'rgba(126, 196, 255, 0.20)',
  gridLive: 'rgba(63, 240, 255, 0.34)',
  rule: 'rgba(197, 231, 255, 0.46)',
  ruleFaint: 'rgba(197, 231, 255, 0.18)',
  scrim: 'rgba(4, 11, 26, 0.80)',
  scrimSoft: 'rgba(4, 11, 26, 0.52)',
};

export const INK = {
  line: '#dbefff',
  dim: 'rgba(190, 222, 252, 0.62)',
  faint: 'rgba(170, 206, 240, 0.34)',
  cyan: '#3ff0ff',
  gold: '#ffc14d',
  good: '#6dff9e',
  red: '#ff3b4e',
  redSoft: 'rgba(255, 59, 78, 0.22)',
};

export const PILOT = {
  hull: '#3ff0ff',
  fill: '#0d3d5c',
  core: '#ffffff',
  shield: '#8aa8ff',
  dash: '#b9fbff',
};

export const SHOT = {
  pulse: '#6ff6ff',
  rail: '#ffffff',
  hostile: '#ff2d44',
  hostileCore: '#ffe3e6',
  mine: '#ff6a2a',
};

/** One hue per hostile, each legible as a filled silhouette at contact-sheet size. */
export const FOE = {
  drone: '#7fd6ff', droneFill: '#0f3660',
  sentinel: '#ffd84d', sentinelFill: '#4a3a10',
  hunter: '#6dff9e', hunterFill: '#0f4430',
  brute: '#b57bff', bruteFill: '#331a5c',
  weaver: '#ff6a2a', weaverFill: '#4a1e0a',
  prism: '#ff7ad9', prismFill: '#4d1240',
  warden: '#ffffff', wardenFill: '#2a3560',
  architect: '#ff5468', architectFill: '#3d0f1c', architectCore: '#3ff0ff',
};

export const LOOT = {
  repair: '#6dff9e',
  shield: '#8aa8ff',
  streak: '#ffd84d',
};

/** `rgba()` from a `#rrggbb`, so one named colour fades without a second constant. */
export function fade(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Blend two `#rrggbb` colours; `t` 0 gives `a`, 1 gives `b`. Damage flashes and boss phases. */
export function mix(a, b, t) {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round((((x >> s) & 255) * (1 - t)) + (((y >> s) & 255) * t));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}
