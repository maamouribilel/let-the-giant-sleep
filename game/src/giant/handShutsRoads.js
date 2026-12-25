// Her free hand, and what it does to the map. She scratches where it itches and leaves her hand there, asleep, for the
// rest of the night. There are seven places it can lie, so there are seven maps: one road shut under an arm as high
// as a church, and the one it lay on before set free.

export const SHOULDER = { x: -325, z: -160 };

/** `elbow` and `wrist` on the plan, `point` the way the fingers lie in degrees (0 is toward her feet, 90 south), `near` and `on` where the hand is lying, `itches` where she felt it, and `shuts` what the arm lies across. */
export const HAND_RESTS = [
  { id: 'belly', near: 'her belly', on: 'on her belly', itches: 'on her belly', shuts: 'the Top Quilt', elbow: [-232, -292], wrist: [-112, -132], point: 28 },
  { id: 'hip', near: 'her hip', on: 'over her hip', itches: 'by her hip', shuts: 'the Hip Climb', elbow: [-189, -245], wrist: [-40, -115], point: 40 },
  { id: 'middle', near: 'her middle', on: 'across her middle', itches: 'round her middle', shuts: 'the Belly', elbow: [-169, -126], wrist: [-112, 70], point: 42 },
  { id: 'heart', near: 'her heart', on: 'over her heart', itches: 'on her chest', shuts: 'the Chest', elbow: [-290, -4], wrist: [-330, 190], point: 96 },
  { id: 'cheek', near: 'her cheek', on: 'under her cheek', itches: 'on her cheek', shuts: 'the Lip Road', elbow: [-329, 0], wrist: [-466, 142], point: 100 },
  { id: 'meadow', near: 'the meadow', on: 'out in the meadow', itches: 'out at her elbow', shuts: 'the North Road', elbow: [-215, -276], wrist: [-85, -424], point: 8 },
  { id: 'pillow', near: 'the pillow', on: 'up on the pillow', itches: 'behind her ear', shuts: 'the Fence Road', elbow: [-400, -301], wrist: [-556, -422], point: 196 },
];
/** A road's name as it stands on a tag: Lip Road, not the Lip Road. */
export const roadOf = (rest) => rest.shuts.replace(/^the /, '');
export const restById = (id) => HAND_RESTS.find((rest) => rest.id === id) ?? HAND_RESTS[0];

// ---- which road it shuts next ----

/** Where her hand goes for an itch at a point: the nearest place to it that she is not lying on already. */
export function reachFor(x, z, lying) {
  let best = null;
  let least = 1e9;
  for (const rest of HAND_RESTS) {
    const [px, pz] = palmOf(rest);
    const far = Math.hypot(px - x, pz - z);
    if (rest === lying || far >= least) continue;
    least = far;
    best = rest;
  }
  return best;
}

/** Whether a way runs under her arm once it is down: `lies` tells how high the arm will be over a point. */
export const runsUnder = (route, lies) => route.points.some((p) => lies(p.x, p.z) > 3);

// ---- how it gets there ----

/** The moments of a reach, in seconds from when her hand lets go of the land. */
export const LIFTED = 1.9;
/** With somebody aboard she stops here a while, before her own face. Most take about so long over it. */
export const FACE_TO_FACE = 2.4;
export const LINGERS = 3.5;
export const TURNS = 3.1;
export const OVER = 4.7;
export const FALLS = 6;
export const LANDS = 6.6;

/** An itch she slaps at. But with somebody aboard she is gentle: how fast these moments go by on each stretch of the way. */
const [ACROSS, HOVERS, SETS_DOWN] = [0.55, 1.7, 0.4];
export const gently = (t) => (t < TURNS ? 1 : t < OVER ? ACROSS : t < FALLS ? HOVERS : SETS_DOWN);
/** So long a ride on it takes, from lifting off to stepping down. */
export const RIDE_LASTS = TURNS + LINGERS + (OVER - TURNS) / ACROSS + (FALLS - OVER) / HOVERS + (LANDS - FALLS) / SETS_DOWN;

// ---- the ground it covers ----

/** Fingers and thumb as they lie, in the hand's own frame (x along it, z to the thumb's side): root, tip, thickness at each, height at each. */
export const DIGITS = [
  [[58, 23], [113, 35], 10.5, 8.5, 13, 10], [[62, 8], [124, 12], 11, 8.5, 13.5, 10.5],
  [[60, -8], [118, -13], 10.5, 8.5, 13, 10], [[53, -22], [97, -33], 9.5, 7.5, 12, 9.5], [[30, 30], [72, 58], 13, 9.5, 15, 11],
];

/** From the hand's own frame to the plan. */
export function handToPlan(rest, x, z) {
  const turn = (rest.point * Math.PI) / 180;
  return [rest.wrist[0] + Math.cos(turn) * x - Math.sin(turn) * z, rest.wrist[1] + Math.sin(turn) * x + Math.cos(turn) * z];
}
/** The middle of the hand: the spot she scratches. */
export const palmOf = (rest) => handToPlan(rest, 44, 0);
/** The best place to stand on it: the back of her wrist, broad and nearly level wherever she lies. */
export const backOf = (rest) => handToPlan(rest, -4, -2);

/** Round the hand from one side of the wrist to the other, finger by finger: its outline, in its own frame. */
export const OUTLINE = (() => {
  const line = [[-26, -31], [4, -31], [28, -33]];
  const around = ([[ax, az], [bx, bz], ra, rb]) => {
    const long = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    line.push([ax + uz * ra, az - ux * ra]);
    for (let i = 0; i <= 6; i += 1) {
      const a = -Math.PI / 2 + (i / 6) * Math.PI;
      line.push([bx + (ux * Math.cos(a) - uz * Math.sin(a)) * rb, bz + (uz * Math.cos(a) + ux * Math.sin(a)) * rb]);
    }
    line.push([ax - uz * ra, az + ux * ra]);
  };
  for (const digit of [DIGITS[3], DIGITS[2], DIGITS[1], DIGITS[0], DIGITS[4]]) around(digit);
  line.push([4, 33], [-26, 31]);
  return line;
})();

/** The point beside the hand, `out` metres clear of it, that is nearest to a point on the plan. */
export function besideHand(rest, x, z, out = 7) {
  let best = null;
  let least = 1e9;
  for (const [a, b] of OUTLINE) {
    const [mx, mz] = [a - 46, b];
    const long = Math.hypot(mx, mz) || 1;
    const spot = handToPlan(rest, a + (mx / long) * out, b + (mz / long) * out);
    const far = Math.hypot(spot[0] - x, spot[1] - z);
    if (far >= least) continue;
    least = far;
    best = spot;
  }
  return best;
}
