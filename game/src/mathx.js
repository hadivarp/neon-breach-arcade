// Small scalar and vector helpers shared by every system. Nothing here allocates.

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a, b, t) => a + (b - a) * t;

/** Frame-rate independent approach: `t` is the share closed per second. */
export const approach = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

export const dist2 = (ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
};

export const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));

/** Shortest signed turn from angle `a` to angle `b`, in radians. */
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Turn `a` toward `b` by at most `max` radians. */
export function turnToward(a, b, max) {
  const d = angleDelta(a, b);
  return a + clamp(d, -max, max);
}

/** Smooth 0..1 ramp, for telegraphs and fades. */
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeIn = (t) => t * t;
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

/** Hard-edged 0..1 pulse that spends `up` of its period high; drives warning strobes. */
export const strobe = (time, period, up = 0.5) => ((time % period) / period < up ? 1 : 0);
