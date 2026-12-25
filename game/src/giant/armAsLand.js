// Her arm as part of the land: bones laid over whatever they come down on, sleeve and skin, so that you
// can walk on it, sail round it, and find the road it lies across shut.
import { clamp, lerp, smoothMax, smoothstep } from '../util/math.js';
import { shirtAmount, sleeveAmount } from './anatomy.js';
import { chainHeight, dome, OUTSIDE, swell } from './forms.js';
import { DIGITS, handToPlan, SHOULDER } from './handShutsRoads.js';

const PIECES = 10;

/** A bone laid over uneven ground: straight where it can be, lifted wherever the ground would come through. */
function lay(a, b, ra, rb, ta, tb, groundAt) {
  const line = Array.from({ length: PIECES + 1 }, (_, i) => {
    const t = i / PIECES;
    return groundAt(lerp(a[0], b[0], t), lerp(a[1], b[1], t));
  });
  let tops = line.map((ground, i) => Math.max(lerp(line[0] + ta, line[PIECES] + tb, i / PIECES), ground + lerp(ta, tb, i / PIECES) * 0.75));
  for (let pass = 0; pass < 3; pass += 1) tops = tops.map((h, i) => (i === 0 || i === PIECES ? h : (tops[i - 1] + h * 2 + tops[i + 1]) / 4));
  return { a, dx: b[0] - a[0], dz: b[1] - a[1], ra, rb, ta, tb, tops };
}

function boneHeight(x, z, bone) {
  const { a, dx, dz, ra, rb, ta, tb, tops } = bone;
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  const px = x - a[0] - dx * t;
  const pz = z - a[1] - dz * t;
  const r = lerp(ra, rb, t);
  const q = 1 - (px * px + pz * pz) / (r * r);
  if (q < -0.9) return OUTSIDE;
  const i = Math.min(PIECES - 1, Math.floor(t * PIECES));
  const top = lerp(tops[i], tops[i + 1], t * PIECES - i);
  const thick = lerp(ta, tb, t);
  return q >= 0 ? top - thick + thick * swell(q, 0.5) : top - thick + 46 * swell(q, 0.8);
}

// How she lay when the wardens first drew the map.
const OLD_ARM = [[-325, -160, 52, 44], [-232, -292, 42, 40], [-112, -132, 30, 50]];
const OLD_FINGERS = [[[-66, -118, 10, 52], [-14, -92, 8, 55]], [[-62, -100, 10, 54], [-4, -72, 8, 57]], [[-68, -82, 10, 54], [-12, -52, 8, 58]], [[-80, -68, 9, 53], [-34, -36, 7, 59]]];

/** Where her fingertips are when her hand lies at `rest`: { x, z, heading, r }, heading as an angle from +x toward +z. */
export function fingerTips(rest) {
  const ends = rest.id === 'belly' ? OLD_FINGERS.map(([a, b]) => [a, b, b[2]]) : DIGITS.map(([root, tip, , r]) => [handToPlan(rest, ...root), handToPlan(rest, ...tip), r]);
  return ends.map(([a, b, r]) => ({ x: b[0], z: b[1], heading: Math.atan2(b[1] - a[1], b[0] - a[0]), r }));
}

/**
 * Her arm as it lies at `rest`, as land: { box, at(x, z) }. `at` gives [height, sleeve], the sleeve 0 to 1.
 * `groundAt` is the height of the land without the arm.
 */
export function armAsLand(rest, groundAt) {
  if (rest.id === 'belly') {
    return {
      box: [-400, -350, 40, 0],
      at(x, z) {
        let arm = smoothMax(chainHeight(x, z, OLD_ARM), dome(x, z, -86, -98, 33, 30, 54, 0.45), 8);
        for (const finger of OLD_FINGERS) arm = smoothMax(arm, chainHeight(x, z, finger), 4);
        return [arm, Math.min(shirtAmount(x, z), sleeveAmount(x, z))];
      },
    };
  }
  const shoulder = [SHOULDER.x, SHOULDER.z];
  const on = (p) => handToPlan(rest, ...p);
  const upper = lay(shoulder, rest.elbow, 52, 43, 38, 36, groundAt);
  const bones = [
    lay(rest.elbow, rest.wrist, 42, 29, 36, 27, groundAt),
    lay(rest.wrist, on([56, 9]), 29, 24, 27, 20, groundAt), lay(rest.wrist, on([52, -11]), 28, 22, 26, 19, groundAt),
  ];
  const digits = DIGITS.map(([root, tip, ra, rb, ta, tb]) => lay(on(root), on(tip), ra, rb, ta, tb, groundAt));
  const points = [shoulder, rest.elbow, rest.wrist, ...DIGITS.flatMap(([root, tip]) => [on(root), on(tip)])];
  const reach = 62;
  return {
    box: [Math.min(...points.map((p) => p[0])) - reach, Math.min(...points.map((p) => p[1])) - reach, Math.max(...points.map((p) => p[0])) + reach, Math.max(...points.map((p) => p[1])) + reach],
    at(x, z) {
      const sleeved = boneHeight(x, z, upper);
      let arm = sleeved;
      for (const bone of bones) arm = smoothMax(arm, boneHeight(x, z, bone), 10);
      const rest = bones.reduce((top, bone) => Math.max(top, boneHeight(x, z, bone)), OUTSIDE);
      for (const digit of digits) arm = smoothMax(arm, boneHeight(x, z, digit), 3);
      return [arm, sleeveAmount(x, z) * smoothstep(-3, 1, sleeved - rest)];
    },
  };
}
