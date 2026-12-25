// The few round forms her whole body is modelled from: domes, tapering limbs, bumps and welts, each
// giving a height for a point on the plan. No part of her is made of anything else.
import { clamp, lerp, smoothMax } from '../util/math.js';

/** So low that nothing shows: what a form gives away from itself. */
export const OUTSIDE = -60;

/** The rounded cross-section every part shares: 1 at the middle, 0 at the rim, falling away beyond it. */
export function swell(q, power) {
  return q >= 0 ? q ** power : -Math.min(1.5, (-q) ** power);
}

export function dome(x, z, cx, cz, rx, rz, height, power = 0.55) {
  const u = (x - cx) / rx;
  const v = (z - cz) / rz;
  const q = 1 - u * u - v * v;
  return q < -2.2 ? OUTSIDE : height * swell(q, power);
}

/** A tapering limb from joint a to joint b, each joint [x, z, radius, height]. `grow` pads the radius (cloth over it). */
export function limb(x, z, a, b, grow = 0, power = 0.55) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  const px = x - a[0] - dx * t;
  const pz = z - a[1] - dz * t;
  const r = lerp(a[2], b[2], t) + grow;
  const q = 1 - (px * px + pz * pz) / (r * r);
  return q < -2.2 ? OUTSIDE : lerp(a[3], b[3], t) * swell(q, power);
}

/** A soft bump or dent added onto whatever is there. */
export function bump(x, z, cx, cz, rx, rz, height) {
  const u = (x - cx) / rx;
  const v = (z - cz) / rz;
  const d = u * u + v * v;
  return d > 7 ? 0 : height * Math.exp(-d * 1.6);
}

/** A bump stretched along a segment: ridges, lips, collarbones, brows. */
export function welt(x, z, ax, az, bx, bz, radius, heightA, heightB = heightA) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  const px = x - ax - dx * t;
  const pz = z - az - dz * t;
  const d = (px * px + pz * pz) / (radius * radius);
  return d > 7 ? 0 : lerp(heightA, heightB, t) * Math.exp(-d * 1.6);
}

/** Several limbs in a row, joint to joint, melted together where they meet. */
export function chainHeight(x, z, joints, grow = 0) {
  let h = OUTSIDE;
  for (let i = 0; i + 1 < joints.length; i += 1) h = smoothMax(h, limb(x, z, joints[i], joints[i + 1], grow), 14);
  return h;
}
