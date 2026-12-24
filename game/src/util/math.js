// Small numeric helpers shared by the land, the actors and the interface. No browser, no three.js.

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(lo, hi, v) {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

/** The larger of two heights with the crease between them rounded over a band of `k` metres. */
export function smoothMax(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** Move `current` toward `target` at a rate that does not depend on the frame time. */
export const damp = (current, target, rate, dt) => lerp(current, target, 1 - Math.exp(-rate * dt));

/** The shortest signed turn, in radians, from one heading to another. */
export function angleDelta(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export const dampAngle = (current, target, rate, dt) => current + angleDelta(current, target) * (1 - Math.exp(-rate * dt));

/** A seeded stream of numbers in [0, 1): the same seed always scatters the same world. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  };
}

function latticeValue(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise in [0, 1]. */
export function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const near = lerp(latticeValue(ix, iz), latticeValue(ix + 1, iz), ux);
  const far = lerp(latticeValue(ix, iz + 1), latticeValue(ix + 1, iz + 1), ux);
  return lerp(near, far, uz);
}

/** Three octaves of value noise, still in [0, 1]. */
export function layeredNoise(x, z) {
  return valueNoise(x, z) * 0.57 + valueNoise(x * 2.03 + 17.1, z * 2.03 - 9.4) * 0.28 + valueNoise(x * 4.11 - 3.7, z * 4.11 + 21.9) * 0.15;
}

/** Signed distance to a rounded rectangle centred on the origin: negative inside. */
export function roundedBoxDistance(x, z, halfX, halfZ, corner) {
  const qx = Math.abs(x) - halfX + corner;
  const qz = Math.abs(z) - halfZ + corner;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - corner;
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
