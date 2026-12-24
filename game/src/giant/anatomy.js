// The giant's body, written as land. She lies on her back with her feet in the east (+x) and her
// head in the west (-x), propped on a second pillow so that her sleeping face looks down the whole
// bed. Every hill in the world is one of the parts below, so the map of the island is a portrait of
// her. Metres throughout; y is up, +z is south.
import { clamp, layeredNoise, lerp, roundedBoxDistance, smoothMax, smoothstep, valueNoise } from '../util/math.js';

/** The bed she lies on: a rounded slab of meadow, with a sea of cloud past its edge. */
export const BED = { halfX: 790, halfZ: 480, corner: 90 };
export const HEAD = { x: -565, z: 0 };
/** The top of her head, where every lock of hair starts from. */
export const CROWN = { x: -648, z: 0 };
export const MOUTH = { x: -474, z: 0 };
export const NOSTRIL = { x: -494, z: 0 };
export const CHEST = { x: -175, z: 0, rx: 195, rz: 170 };
export const NAVEL = { x: -38, z: 14, radius: 27 };
export const EAR = { x: -556, z: 136, radius: 37 };
export const KNEECAP = { x: 275, z: -100 };
export const COLD_FOOT = { x: 588, z: 100 };

/** One patch of the quilt is this many metres across. */
export const PATCH = 44;

const OUTSIDE = -60;

/** The rounded cross-section every part shares: 1 at the middle, 0 at the rim, falling away beyond it. */
function swell(q, power) {
  return q >= 0 ? q ** power : -Math.min(1.5, (-q) ** power);
}

function dome(x, z, cx, cz, rx, rz, height, power = 0.55) {
  const u = (x - cx) / rx;
  const v = (z - cz) / rz;
  const q = 1 - u * u - v * v;
  return q < -2.2 ? OUTSIDE : height * swell(q, power);
}

/** A tapering limb from joint a to joint b, each joint [x, z, radius, height]. `grow` pads the radius (cloth over it). */
function limb(x, z, a, b, grow = 0, power = 0.55) {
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
function bump(x, z, cx, cz, rx, rz, height) {
  const u = (x - cx) / rx;
  const v = (z - cz) / rz;
  const d = u * u + v * v;
  return d > 7 ? 0 : height * Math.exp(-d * 1.6);
}

/** A bump stretched along a segment: ridges, lips, collarbones, brows. */
function welt(x, z, ax, az, bx, bz, radius, heightA, heightB = heightA) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  const px = x - ax - dx * t;
  const pz = z - az - dz * t;
  const d = (px * px + pz * pz) / (radius * radius);
  return d > 7 ? 0 : lerp(heightA, heightB, t) * Math.exp(-d * 1.6);
}

// ---- the limbs, joint by joint: [x, z, radius, height] ----

const SOUTH_ARM = [[-325, 160, 50, 42], [-222, 335, 40, 37], [-70, 398, 29, 24], [10, 412, 34, 22]];
const NORTH_ARM = [[-325, -160, 52, 44], [-232, -292, 42, 40], [-112, -132, 30, 50]];
const SOUTH_LEG = [[110, 66, 62, 47], [330, 84, 51, 45], [562, 94, 39, 34]];
const NORTH_LEG = [[108, -64, 66, 49], [275, -100, 50, 128], [424, -94, 40, 26]];

/** Where the braid runs: off the scalp, over the pillow's edge and out across the southern meadow. */
export const BRAID = [[-660, 92], [-668, 200], [-610, 300], [-520, 362], [-420, 400], [-345, 436]];
export const RIBBON = { x: -352, z: 432 };

const FINGERS = [
  [[72, 386, 11, 20], [156, 366, 9, 23]],
  [[80, 405, 11, 20], [176, 394, 9, 25]],
  [[80, 424, 11, 20], [172, 424, 9, 24]],
  [[70, 442, 10, 18], [148, 450, 8, 20]],
];
const THUMB = [[2, 378, 14, 22], [66, 326, 11, 21]];
const RESTING_FINGERS = [
  [[-66, -118, 10, 52], [-14, -92, 8, 55]],
  [[-62, -100, 10, 54], [-4, -72, 8, 57]],
  [[-68, -82, 10, 54], [-12, -52, 8, 58]],
  [[-80, -68, 9, 53], [-34, -36, 7, 59]],
];
const TOES = [[604, 66, 17, 92], [607, 92, 11, 85], [605, 112, 10, 77], [601, 130, 9.5, 68], [595, 146, 9, 58]];

function chainHeight(x, z, joints, grow = 0) {
  let h = OUTSIDE;
  for (let i = 0; i + 1 < joints.length; i += 1) h = smoothMax(h, limb(x, z, joints[i], joints[i + 1], grow), 14);
  return h;
}

/** The mattress: a meadow of low rumples, higher and more folded toward the foot of the bed. */
function mattressHeight(x, z) {
  const soft = layeredNoise(x * 0.012, z * 0.012) * 9;
  const fold = 1 - Math.abs(valueNoise(x * 0.0085 + z * 0.006 + 40, z * 0.014 - x * 0.002) * 2 - 1);
  const folded = smoothstep(180, 330, Math.abs(z)) * 0.55 + smoothstep(520, 720, x);
  return 2 + soft + fold * fold * fold * 22 * clamp(folded, 0, 1);
}

function pillowHeight(x, z) {
  const px = x + 600;
  const pinch = 1 - 0.1 * smoothstep(0.5, 1, Math.abs(z) / 300) * smoothstep(0.3, 1, Math.abs(px) / 170);
  const inside = -roundedBoxDistance(px, z, 172 * pinch, 296 * pinch, 70);
  if (inside < -40) return OUTSIDE;
  const t = clamp(inside / 78, -1, 1);
  // Plumper behind her head, where a second pillow is pushed in under the first.
  const plump = 34 + 44 * smoothstep(-590, -715, x) * smoothstep(290, 150, Math.abs(z));
  return t >= 0 ? plump * (1 - (1 - t) ** 2) ** 0.62 : 34 * t * 2;
}

function faceDetail(x, z) {
  const az = Math.abs(z);
  let h = 0;
  h += welt(x, az, -602, 20, -598, 66, 13, 9, 6); // brow
  h += bump(x, az, -570, 43, 24, 30, -9); // socket
  h += Math.max(0, dome(x, az, -567, 43, 21, 26, 11, 0.6)); // closed lid
  h += bump(x, az, -520, 62, 38, 34, 10); // cheek
  let nose = limb(x, z, [-592, 0, 12, 1], [-530, 0, 17, 15], 0, 0.5); // bridge
  nose = smoothMax(nose, dome(x, z, -519, 0, 24, 21, 26, 0.5), 5); // tip
  nose = smoothMax(nose, dome(x, az, -508, 17, 13, 12, 17, 0.5), 4); // wings
  h += Math.max(0, nose);
  h += bump(x, az, -494, 10, 5.5, 6, -9); // nostrils
  h += bump(x, z, -487, 0, 6, 4, -2.5); // groove above the lip
  h += Math.max(0, limb(x, az, [-482, 3, 7.5, 7], [-477, 27, 4.5, 2.5], 0, 0.5)); // upper lip
  h += Math.max(0, limb(x, az, [-465, 0, 8.5, 9], [-470, 24, 5, 3], 0, 0.5)); // lower lip
  h += welt(x, az, -474, 0, -475, 33, 3, -5, -2); // the line of the mouth
  h += bump(x, z, -438, 0, 23, 27, 17); // chin
  return h * 1.3;
}

/** How steeply her face is propped, and where that starts: just above her lips, which stay level enough to land on. */
const PROP = { from: -494, to: -622, slope: 0.76 };

/** The head without its hair: a face tilted up to look down the bed, and the round of the skull behind it. */
function headHeight(x, z) {
  const across = 106 * (1 - 0.27 * smoothstep(-520, -425, x) + 0.12 * smoothstep(-545, -610, x));
  const lying = dome(x, z, HEAD.x, HEAD.z, 146, across, 104, 0.5);
  if (lying <= 0) return lying;
  const up = smoothMax(clamp(PROP.from - x, -60, PROP.from - PROP.to), 0, 34) * PROP.slope;
  // The higher the face, the fuller its sides: a round head, not a peak.
  const full = dome(x, z, HEAD.x, HEAD.z, 146, across, 104, lerp(0.5, 0.36, smoothstep(0, 60, up)));
  const skull = dome(x, z, -640, 0, 76, 116, 226, 0.42);
  return smoothMax(full * (1 + up / 104), skull, 22);
}

/** Her hair stands off her head: this is its outside, from the fringe round to the pillow. */
const hairHeight = (x, z) => dome(x, z, -634, 0, 92, 130, 240, 0.42);

/** How deep a point is in the hair, 0 to 1: a cap over the crown, then locks fanned over the pillow. */
function hairAmount(x, z) {
  const hx = x - HEAD.x;
  const az = Math.abs(z);
  const hairline = Math.min(-60 + (az * az) / 230 + 2.5 * Math.sin(az * 0.42), 14 + 5 * Math.sin(az * 0.11));
  const cap = smoothstep(4, -8, hx - hairline);
  if (cap <= 0) return 0;
  const angle = Math.atan2(z, -hx);
  const reach = 186 + 46 * valueNoise(angle * 7 + 30, 4) + 14 * Math.sin(angle * 11) + 9 * Math.sin(angle * 23 + 1) + 40 * smoothstep(0.6, 1.5, Math.abs(angle));
  return cap * smoothstep(0, -16, Math.hypot(hx, z * 1.12) - reach);
}

/** Combed ridges running out from the crown, finer where they are close together. */
function hairStrands(x, z) {
  const cx = x - CROWN.x;
  const angle = Math.atan2(z, -cx);
  const r = Math.hypot(cx, z);
  const deep = Math.min(1, r / 150);
  return 5 + deep * (3.4 * Math.sin(angle * 34 + Math.sin(r * 0.02 + angle * 3) * 1.6) + 2 * Math.sin(angle * 81 + r * 0.03));
}

/** The braid's ridge, pinched into plaits along its length. Returns [height, amount]. */
function braidShape(x, z) {
  let best = 1e9;
  let along = 0;
  let total = 0;
  for (let i = 0; i + 1 < BRAID.length; i += 1) {
    const [ax, az] = BRAID[i];
    const [bx, bz] = BRAID[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (len * len), 0, 1);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      along = total + t * len;
    }
    total += len;
  }
  const width = lerp(30, 17, along / total);
  if (best > width * 1.8) return [OUTSIDE, 0];
  const plait = 0.86 + 0.14 * Math.abs(Math.cos((along / 27) * Math.PI));
  const q = 1 - (best / (width * plait)) ** 2;
  return [lerp(46, 20, smoothstep(0, 200, along)) * swell(q, 0.55), smoothstep(-0.1, 0.12, q)];
}

function earShape(x, z, side) {
  const dx = x - EAR.x;
  const dz = z * side - EAR.z;
  const d = Math.hypot(dx, dz);
  if (d > 66) return [0, 0];
  const angle = Math.atan2(dz, dx);
  const mouth = 1 - Math.exp(-(((angle - 0.35) / 0.42) ** 2)); // the gap you walk in by, facing the lobe
  let h = 21 * mouth * Math.exp(-(((d - EAR.radius) / 8.5) ** 2));
  h += 6 * (1 - Math.exp(-(((angle - 0.35) / 0.8) ** 2))) * Math.exp(-(((d - 20) / 5) ** 2));
  h -= 9 * smoothstep(21, 3, d);
  h -= 5 * smoothstep(34, 24, d);
  return [h, smoothstep(52, 45, d)];
}

/** Her stuffed bear, tucked in beside her on the north side: a hill with a face. */
export const BEAR = { x: 150, z: -418 };
function bearHeight(x, z) {
  if (Math.abs(x - BEAR.x) > 130 || z > -330) return OUTSIDE;
  let h = dome(x, z, 140, -418, 47, 38, 46, 0.5);
  h = smoothMax(h, dome(x, z, 204, -420, 31, 29, 43, 0.42) + Math.max(0, dome(x, z, 195, -420, 12, 12, 10, 0.5)), 7);
  for (const side of [1, -1]) {
    h = smoothMax(h, dome(x, z, 227, -420 + side * 22, 11, 11, 38, 0.3), 4);
    h = smoothMax(h, limb(x, z, [168, -420 + side * 24, 13, 36], [138, -420 + side * 44, 12, 26]), 6);
    h = smoothMax(h, limb(x, z, [106, -418 + side * 16, 17, 30], [70, -418 + side * 25, 15, 34]), 7);
  }
  return h;
}

/** Her nightshirt: a V at the collar, sleeves to just above the elbow. */
function shirtAmount(x, z) {
  const az = Math.abs(z);
  const collar = -306 - Math.min(az, 74) * 0.92;
  return smoothstep(collar - 1.5, collar + 1.5, x) * Math.max(smoothstep(176, 172, az), sleeveAmount(x, z));
}

/** Her short sleeves, which end above the elbow: 0 to 1. */
function sleeveAmount(x, z) {
  return smoothstep(148, 144, Math.hypot(x + 325, Math.abs(z) - 150));
}

/** The dark curve of her closed lashes, 0 to 1. */
export function lashAmount(x, z) {
  const across = (Math.abs(z) - 43) / 23;
  if (Math.abs(across) > 1.05) return 0;
  const curve = -549 - 11 * across * across;
  return smoothstep(4.4, 2.2, Math.abs(x - curve)) * smoothstep(1.05, 0.9, Math.abs(across));
}

/** Her eyebrows, 0 to 1: a thicket on each side. */
function browAmount(x, z) {
  const az = Math.abs(z);
  const curve = -599 - 8 * Math.sin(clamp((az - 17) / 52, 0, 1) * Math.PI);
  return smoothstep(7.5, 4.5, Math.abs(x - curve) * (1 + 0.7 * smoothstep(40, 72, az))) * smoothstep(14, 20, az) * smoothstep(75, 66, az);
}

/** How far the quilt reaches: 1 on it, 0 off it. The south-east corner has slipped from the cold foot. */
function quiltAmount(x, z) {
  const top = -168 + 9 * Math.sin(z * 0.021) + 5 * Math.sin(z * 0.057 + 1);
  const side = 338 + 12 * Math.sin(x * 0.019) + 7 * Math.sin(x * 0.047 + 2);
  const foot = 672 + 10 * Math.sin(z * 0.023);
  return Math.min(smoothstep(top, top + 5, x), smoothstep(side, side - 6, Math.abs(z)), smoothstep(foot, foot - 6, x));
}

/** 1 where the quilt has slipped off the cold foot (and can be pulled back over it). */
export function slippedAmount(x, z) {
  const edge = 516 + 14 * Math.sin(z * 0.05) - smoothstep(150, 330, z) * 40;
  return smoothstep(edge, edge + 6, x) * smoothstep(8, 16, z + 6 * Math.sin(x * 0.04));
}

/** Each patch is stuffed: it rises between its seams. */
function patchPuff(x, z) {
  const u = Math.abs(Math.sin((x / PATCH) * Math.PI));
  const v = Math.abs(Math.sin((z / PATCH) * Math.PI));
  return (u * v) ** 0.32;
}

/**
 * The land at one point. Fills `out` with the height and with how much of each surface shows there
 * (each 0 to 1): quilt, skin, shirt, hair, pillow, plush, sheet (the turned-down fold), slipped, blush, lash.
 */
export function shapeLand(x, z, out) {
  const ground = mattressHeight(x, z);
  let h = ground;
  let skin = 0;
  let hair = 0;
  let quilt = 0;
  let sheet = 0;

  const pillowRise = pillowHeight(x, z);
  h = smoothMax(h, pillowRise, 8);
  const pillow = smoothstep(-2, 2.5, pillowRise - ground);

  // Her bare parts: neck, shoulders, chest, the outflung arm and the open hand, the slipped foot.
  let body = OUTSIDE;
  if (x > -500 && x < 240) {
    body = limb(x, z, [-452, 0, 52, 40], [-350, 0, 66, 46]);
    body = smoothMax(body, limb(x, z, [-325, -160, 58, 42], [-325, 160, 58, 42]), 16);
    body = smoothMax(body, dome(x, z, -235, 0, 152, 160, 66), 22);
    body += welt(x, Math.abs(z), -338, 18, -316, 132, 9, 6);
    body = smoothMax(body, chainHeight(x, z, SOUTH_ARM), 12);
    body = smoothMax(body, dome(x, z, 24, 412, 68, 55, 27, 0.42), 10);
    for (const finger of FINGERS) body = smoothMax(body, chainHeight(x, z, finger), 5);
    body = smoothMax(body, chainHeight(x, z, THUMB), 6);
    body += bump(x, z, 26, 412, 46, 36, -13);
  } else if (x > 480) {
    body = limb(x, z, SOUTH_LEG[1], SOUTH_LEG[2]);
    body = smoothMax(body, dome(x, z, 577, 96, 36, 42, 50), 12);
    body = smoothMax(body, limb(x, z, [592, 68, 24, 72], [588, 136, 18, 48]), 10);
    for (const toe of TOES) body = smoothMax(body, dome(x, z, toe[0], toe[1], toe[2], toe[2], toe[3], 0.17), 4);
  }
  skin = smoothstep(-1.5, 2, body - h);
  h = smoothMax(h, body, 9);
  let shirt = shirtAmount(x, z) * skin;
  if (shirt > 0) h += shirt * (2 + 1.1 * Math.sin((x * 0.8 + Math.abs(z)) * 0.085) * smoothstep(30, 90, Math.abs(z)));

  // The head, its ears, then the hair over both.
  if (x < -390) {
    const head = headHeight(x, z) + faceDetail(x, z);
    skin = Math.max(skin, smoothstep(-1, 2.5, head - h));
    h = smoothMax(h, head, 7);
    for (const side of [1, -1]) {
      const [rise, amount] = earShape(x, z, side);
      h += rise;
      skin = Math.max(skin, amount);
    }
    hair = hairAmount(x, z) * (1 - earShape(x, z, z < 0 ? -1 : 1)[1]);
    if (hair > 0) h = lerp(h, smoothMax(h, hairHeight(x, z), 10), hair) + hair * hairStrands(x, z);
    const brow = browAmount(x, z);
    if (brow > 0) {
      h += brow * 2.5;
      hair = Math.max(hair, brow);
    }
  }
  if (x < -300 && z > 40) {
    const [ridge, amount] = braidShape(x, z);
    h = smoothMax(h, ridge, 5);
    hair = Math.max(hair, amount * smoothstep(-6, 1, ridge - h + 5));
  }

  // The quilt lies over everything from her chest down, and sags between what it covers.
  const covered = quiltAmount(x, z);
  if (covered > 0) {
    let cloth = dome(x, z, -205, 0, 170, 172, 64);
    cloth = smoothMax(cloth, dome(x, z, -52, 0, 150, 148, 56), 34);
    cloth = smoothMax(cloth, dome(x, z, 84, 0, 120, 152, 46), 34);
    cloth = smoothMax(cloth, chainHeight(x, z, SOUTH_LEG, 20), 30);
    cloth = smoothMax(cloth, chainHeight(x, z, NORTH_LEG, 17), 26);
    if (x > 480) cloth = Math.max(cloth, body);
    let top = smoothMax(ground, cloth, 30) + 2.4 + patchPuff(x, z) * 2.6;
    const navel = Math.hypot(x - NAVEL.x, z - NAVEL.z);
    top += 3.5 * Math.exp(-(((navel - NAVEL.radius - 7) / 9) ** 2)) - 15 * smoothstep(NAVEL.radius + 5, 4, navel);
    const foldStart = -168 + 9 * Math.sin(z * 0.021) + 5 * Math.sin(z * 0.057 + 1);
    sheet = covered * smoothstep(foldStart + 36, foldStart + 33, x);
    top += sheet * 2.6 * Math.sqrt(clamp(Math.sin(clamp((x - foldStart) / 36, 0, 1) * Math.PI), 0, 1));
    h = lerp(h, Math.max(h, top), covered);
    quilt = covered;
    skin *= 1 - covered;
    shirt *= 1 - covered;
  }

  // The other arm lies on top of the quilt, its hand on her belly.
  if (x > -400 && x < 40 && z < 0) {
    let arm = chainHeight(x, z, NORTH_ARM);
    arm = smoothMax(arm, dome(x, z, -86, -98, 33, 30, 54, 0.45), 8);
    for (const finger of RESTING_FINGERS) arm = smoothMax(arm, chainHeight(x, z, finger), 4);
    const bare = smoothstep(-1.5, 1.5, arm - h);
    const sleeve = Math.min(shirtAmount(x, z), sleeveAmount(x, z)) * bare;
    h = smoothMax(h, arm + sleeve * 2, 6);
    skin = Math.max(skin, bare);
    shirt = Math.max(shirt, sleeve);
    quilt *= 1 - bare;
    sheet *= 1 - bare;
  }

  const bear = bearHeight(x, z);
  const plush = smoothstep(-1.5, 1.5, bear - h);
  h = smoothMax(h, bear, 5);

  // The mattress ends in a piped seam, then a sheer drop to the clouds.
  const inside = -roundedBoxDistance(x, z, BED.halfX, BED.halfZ, BED.corner);
  h += 3.2 * Math.exp(-(((inside - 9) / 4.5) ** 2));
  h = lerp(-70, h, smoothstep(-9, 4, inside));

  const slipped = quilt > 0 ? slippedAmount(x, z) : 0;
  const lips = smoothstep(3, 0, Math.abs(x + 474) - 9 + (z * z) / 95) * (Math.abs(z) < 34 ? 1 : 0);
  const cheeks = Math.exp(-(((x + 520) / 30) ** 2) - ((Math.abs(z) - 62) / 28) ** 2) * 0.6;
  const noseTip = Math.exp(-(((x + 512) / 15) ** 2) - (z / 15) ** 2) * 0.45;

  out.height = h;
  out.shirt = shirt;
  out.plush = plush;
  out.lash = lashAmount(x, z);
  out.skin = skin * (1 - hair);
  out.hair = hair;
  out.pillow = pillow * (1 - skin) * (1 - hair) * (1 - quilt);
  out.quilt = quilt;
  out.sheet = sheet;
  out.slipped = slipped;
  out.blush = Math.max(lips, cheeks, noseTip) * skin;
  out.inside = inside;
  return out;
}
