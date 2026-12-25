// The places. Each has a name, a spot on the giant, and something built there. The small folk build
// with what falls out of a sewing box: cotton reels for houses, thimbles for domes, pins for poles.
import * as THREE from 'three';
import { EAR, KNEECAP, NAVEL, RIBBON } from '../giant/anatomy.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, bend, box, cone, lathe, piece, ring, stitch, tube } from '../render/shapes.js';
import land, { heightAt, heightAtRest } from './land.js';
import { createBedsideThings, THINGS, UNDER_THINGS } from './bedsideThings.js';
import { createDroppedThings, DROPPED } from './droppedThings.js';
import { addTrunk } from './flora.js';

export const POST_HEIGHT = 118;
export const POST_BALCONY = 94;
export const BEDPOSTS = [
  { id: 'southEast', x: 748, z: 430, name: 'South-East Bedpost' },
  { id: 'northEast', x: 748, z: -430, name: 'North-East Bedpost' },
  { id: 'northWest', x: -762, z: -430, name: 'North-West Bedpost' },
  { id: 'southWest', x: -762, z: 430, name: 'South-West Bedpost' },
];

/** Every place worth a name: `r` is how close counts as finding it. */
export const PLACES = [
  { id: 'palmstead', name: 'Palmstead', x: 26, z: 410, r: 46, line: 'Eleven houses, in the palm of her hand.' },
  { id: 'dairy', name: 'Elbow Dairy', x: -258, z: 404, r: 34, line: 'Milk, still warm.' },
  { id: 'lips', name: 'Lip Landing', x: -464, z: 40, r: 26, line: 'Mind the breath.' },
  { id: 'nose', name: 'The Bridge of the Nose', x: -540, z: 4, r: 30, line: 'Half way up her face, and the whole bed below you.' },
  { id: 'lashwood', name: 'Lashwood', x: -546, z: 45, r: 26, line: 'Her lashes, laid down for the night. Do not run here.' },
  { id: 'earwell', name: 'The Earwell', x: EAR.x, z: EAR.z, r: 36, line: 'She hears everything that falls in.' },
  { id: 'ribbon', name: 'The Ribbon', x: RIBBON.x, z: RIBBON.z, r: 34, line: 'It holds the whole braid.' },
  { id: 'fence', name: 'The Counting Fence', x: -596, z: -236, r: 34, line: 'One. Two. Three.' },
  { id: 'heartbeat', name: 'Heartbeat Ring', x: -226, z: 52, r: 26, line: 'Stand still and you can feel it.' },
  { id: 'shirtButtons', name: 'The Three Buttons', x: -236, z: 0, r: 26, line: 'The middle one is loose.' },
  { id: 'mobile', name: 'Under the Mobile', x: -330, z: 0, r: 28, line: 'Five charms and a moon. One lights for every trouble you settle.' },
  { id: 'tarn', name: 'Navel Tarn', x: NAVEL.x, z: NAVEL.z, r: 44, line: 'Rain that fell in the night, and stayed.' },
  { id: 'kneecap', name: 'The Kneecap', x: KNEECAP.x, z: KNEECAP.z, r: 34, line: 'The best view of her face, from under a blanket.' },
  { id: 'pinwood', name: 'Pinwood', x: 350, z: 265, r: 52, line: 'Somebody was going to finish this hem.' },
  { id: 'toes', name: 'The Cold Toes', x: 572, z: 100, r: 50, line: 'The quilt has slipped.' },
  { id: 'bear', name: 'Old Buttoneye', x: 170, z: -418, r: 70, line: 'He has not blinked in thirty years.' },
  { id: 'chin', name: 'Chin Point', x: -438, z: 0, r: 20, line: 'Everything she mumbles rolls out over this.' },
  { id: 'otherEar', name: 'The Other Ear', x: EAR.x, z: -EAR.z, r: 36, line: 'This is the one for secrets.' },
  { id: 'dimple', name: 'The Dimple', x: -516, z: -64, r: 18, line: 'It comes and goes. Tonight it is here.' },
  { id: 'shoulder', name: 'Shoulder Downs', x: -325, z: 160, r: 36, line: 'The first part of her to get cold.' },
  { id: 'thumb', name: 'Thumb Rock', x: 66, z: 326, r: 20, line: 'Everybody in Palmstead has fallen off it once.' },
  { id: 'plaits', name: 'The First Plaits', x: -640, z: 250, r: 38, line: 'Over, under, over, and mind your feet.' },
  { id: 'drifts', name: 'Pillow Drifts', x: -690, z: -226, r: 38, line: 'Feathers, up to the knee.' },
  { id: 'shin', name: 'The Long Shin', x: 446, z: 88, r: 32, line: 'Downhill all the way to the toes.' },
  { id: 'fold', name: 'The Great Fold', x: 706, z: -292, r: 40, line: 'The mattress gave up here, years ago.' },
  ...THINGS,
  ...DROPPED,
  ...BEDPOSTS.map((p) => ({ id: p.id, name: p.name, x: p.x, z: p.z, r: 40, line: 'There is a lamp at the top.' })),
];
export const placeById = (id) => PLACES.find((p) => p.id === id);

/** Where nothing should grow: the places themselves. */
export const CLEARINGS = [
  { x: 26, z: 410, r: 42 }, { x: -258, z: 404, r: 20 }, { x: -478, z: 20, r: 16 }, { x: EAR.x, z: EAR.z, r: 40 },
  { x: -596, z: -236, r: 26 }, { x: -226, z: 52, r: 16 }, { x: KNEECAP.x, z: KNEECAP.z, r: 14 }, { x: RIBBON.x, z: RIBBON.z, r: 30 }, { x: 176, z: -88, r: 8 },
  { x: -278, z: 0, r: 12 }, { x: -236, z: 0, r: 12 }, { x: -194, z: 0, r: 12 }, ...BEDPOSTS.map((p) => ({ x: p.x, z: p.z, r: 20 })), ...UNDER_THINGS, ...DROPPED.map(({ x, z, clear }) => ({ x, z, r: clear })),
];

/** Flat places above the ground an actor can stand on: { x, z, r, y } with y above the ground there. */
export const PLATFORMS = BEDPOSTS.map((p) => ({ x: p.x, z: p.z, r: 13, inner: 6.4, y: POST_BALCONY + 0.4, base: 0 }));

const BRASS = '#d8a344';
const WOOD = '#8a5a38';
const PALE_WOOD = '#d9b98a';
const THREADS = ['#d4504a', '#2f8f95', '#e3a93c', '#7d5a9c', '#5f9150', '#e08a9b', '#3b69a8'];

/** Brass catches the sun: a highlight, and a bright edge. */
export const BRASS_GLSL = /* glsl */ `
  vec3 brassGaze = normalize(vWorld - cameraPosition);
  vec3 brassNormal = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
  vec3 brassMirror = reflect(brassGaze, brassNormal);
  float shine = pow(max(dot(brassMirror, uSunDir), 0.0), 10.0);
  float edge = pow(1.0 - max(dot(-brassGaze, brassNormal), 0.0), 3.0);
  // What brass shows is mostly the sky and the clouds: pale at the horizon, a dark line just under it.
  vec3 brassSky = mix(mix(uFogSun, uFogColor, 0.35), uFogColor * 0.55, smoothstep(0.05, 0.75, brassMirror.y));
  brassSky *= mix(0.35, 1.0, smoothstep(-0.22, 0.03, brassMirror.y));
  emissiveExtra += vec3(1.0, 0.72, 0.30) * (brassSky * (0.42 + 0.3 * edge) + uSunColor * shine * 1.6);`;

/** Windows and lamps: a warm glow by day, and the brightest thing in sight by night. */
export const LAMP_GLSL = 'emissiveExtra += diffuseColor.rgb * mix(0.35, 2.6, uNight);';

function reelHouse(color, height, radius, windowTurn) {
  const threads = [];
  const rounds = Math.round(height / 0.42);
  for (let i = 0; i <= rounds; i += 1) threads.push([radius * (0.8 + (i % 2) * 0.045), 0.55 + (i / rounds) * height]);
  const top = height + 0.55;
  const solid = [
    piece(tube(radius * 1.08, radius * 1.12, 0.6, 18), PALE_WOOD, { at: [0, 0.3, 0] }),
    piece(lathe(threads, 18), color, { shade: 0.2 }),
    piece(tube(radius * 1.12, radius * 1.08, 0.55, 18), PALE_WOOD, { at: [0, top + 0.27, 0] }),
    piece(lathe([[radius * 1.02, 0], [radius * 0.9, 0.4], [radius * 0.72, 1.7], [radius * 0.5, 2.25], [0, 2.45]], 16), '#b9bcc4', { at: [0, top + 0.5, 0], shade: 0.2 }),
    piece(box(1.0, 1.7, 0.25), WOOD, { at: [Math.sin(windowTurn) * radius * 0.83, 1.4, Math.cos(windowTurn) * radius * 0.83], turn: [0, windowTurn, 0] }),
    piece(tube(0.2, 0.24, 1.4, 6), '#6d5a52', { at: [radius * 0.42, top + 2.6, 0.2] }),
  ];
  const glow = [0.9, -0.9, 2.6].map((a) => piece(box(0.72, 0.72, 0.16), '#ffc765', { at: [Math.sin(windowTurn + a) * radius * 0.84, height * 0.62 + 0.4, Math.cos(windowTurn + a) * radius * 0.84], turn: [0, windowTurn + a, 0] }));
  return { solid, glow };
}

function shift(parts, x, y, z, turn = 0) {
  const m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
  for (const g of [...parts.solid, ...parts.glow]) g.applyMatrix4(m);
  return parts;
}

function lampPost(height = 3.4) {
  return {
    solid: [piece(tube(0.07, 0.1, height, 6), '#4d4a55', { at: [0, height / 2, 0] }), piece(cone(0.42, 0.35, 8), '#4d4a55', { at: [0, height + 0.52, 0] })],
    glow: [piece(ball(0.3, 1), '#ffd27a', { at: [0, height + 0.16, 0] })],
  };
}

/** A string of little flags sagging between two points. */
function bunting(from, to, sag = 1.5) {
  const parts = { solid: [], glow: [] };
  const at = (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag, from[2] + (to[2] - from[2]) * t];
  const count = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 1.5);
  const turn = Math.atan2(to[0] - from[0], to[2] - from[2]) + Math.PI / 2;
  for (let i = 0; i < count; i += 1) {
    parts.solid.push(bar(at(i / count), at((i + 1) / count), 0.03, '#efe6d6', 4));
    if (i === 0) continue;
    const [x, y, z] = at(i / count);
    const flag = piece(tube(0.52, 0.52, 0.04, 3), THREADS[(i * 3 + count) % THREADS.length], { at: [0, -0.28, 0], turn: [Math.PI / 2, 0, 0] });
    parts.solid.push(flag.rotateY(turn).translate(x, y, z));
  }
  return parts;
}

function village(origin) {
  const parts = { solid: [], glow: [] };
  const add = (p, x, z, turn = 0) => {
    const local = heightAtRest(origin.x + x, origin.z + z) - heightAtRest(origin.x, origin.z);
    shift(p, x, local - 0.15, z, turn);
    parts.solid.push(...p.solid);
    parts.glow.push(...p.glow);
  };
  const houses = [[-22, -8, 5.2, 3.1], [-24, 6, 4, 2.7], [-14, 17, 6.2, 3.3], [2, 22, 4.4, 2.8], [16, 18, 5.4, 3.1], [27, 8, 4.2, 2.7], [28, -6, 6, 3.2], [17, -17, 4.6, 2.8], [-3, -22, 5.6, 3.2], [-15, -19, 3.8, 2.6], [38, 18, 3.6, 2.5]];
  houses.forEach(([x, z, h, r], i) => {
    add(reelHouse(THREADS[i % THREADS.length], h, r, Math.atan2(-x, -z)), x, z);
    addTrunk(origin.x + x, origin.z + z, r * 1.1);
  });
  // The meeting hall is a brass thimble, the biggest there is.
  const hall = { solid: [piece(lathe([[4.7, 0], [4.8, 0.5], [4.3, 0.9], [3.9, 5.6], [3.2, 7.4], [1.7, 8.3], [0, 8.5]], 22), BRASS, { shade: 0.25 }), piece(box(1.6, 2.5, 0.4), WOOD, { at: [0, 1.6, 4.3] })], glow: [] };
  for (let i = 0; i < 9; i += 1) hall.glow.push(piece(ball(0.27, 1), '#ffcf77', { at: [Math.sin(i * 0.7) * 4.12, 4.4, Math.cos(i * 0.7) * 4.12] }));
  add(hall, 16, 1, -0.9);
  addTrunk(origin.x + 16, origin.z + 1, 5);
  for (const [x, z] of [[-10, 4], [3, 12], [12, 9], [14, -7], [-8, -11], [4, -13]]) add(lampPost(), x, z);
  // Flags from the hall to the rooftops: somebody is always getting married.
  const roof = (x, z, h) => [x, heightAtRest(origin.x + x, origin.z + z) - heightAtRest(origin.x, origin.z) + h, z];
  for (const [x, z, h] of [[-22, -8, 7.6], [-14, 17, 8.8], [2, 22, 7], [28, -6, 8.6], [-3, -22, 8.2], [16, 18, 8]]) parts.solid.push(...bunting(roof(16, 1, 8.4), roof(x, z, h)).solid);
  // Washing day.
  const line = { solid: [bar([-7, 0, 0], [-7, 3.4, 0], 0.08, WOOD), bar([7, 0, 0], [7, 3.4, 0], 0.08, WOOD), bar([-7, 3.3, 0], [7, 3.3, 0], 0.025, '#e9e0cf')], glow: [] };
  ['#efe6d6', '#d4504a', '#8fb7d6', '#e3a93c', '#efe6d6'].forEach((c, i) => line.solid.push(piece(box(1.7, 1.4 + (i % 2) * 0.5, 0.05), c, { at: [-4.9 + i * 2.4, 2.5 - (i % 2) * 0.25, 0], shade: 0.15 })));
  add(line, -9, -30, 0.35);
  return parts;
}

function dairy() {
  const churn = (x, z, s) => piece(lathe([[0.8, 0], [0.85, 1.5], [0.5, 2.1], [0.5, 2.6], [0.62, 2.65], [0.62, 2.85], [0, 2.95]], 14), '#c9d2da', { at: [x, 0, z], size: s, shade: 0.3 });
  const parts = {
    solid: [
      piece(lathe([[4.4, 0], [4.5, 6.4], [2.6, 9], [2.5, 11], [3, 11.2], [3, 11.9], [0, 12.4]], 24), '#d7dfe6', { shade: 0.22 }),
      piece(ring(4.5, 0.18, 6, 28), '#3f74ad', { at: [0, 5.6, 0], turn: [Math.PI / 2, 0, 0] }),
      piece(ring(4.48, 0.18, 6, 28), '#3f74ad', { at: [0, 1.2, 0], turn: [Math.PI / 2, 0, 0] }),
      piece(box(2.2, 3.1, 0.5), WOOD, { at: [0, 1.6, -4.4] }),
      piece(box(6.5, 0.25, 3.4), WOOD, { at: [0, 0.6, -7] }),
      churn(-2.4, -7.2, 0.62), churn(-1.1, -7.5, 0.62), churn(2.4, -7, 0.62), churn(5.6, -3.5, 0.9),
    ],
    glow: [0.8, -0.8, 2.4, -2.4].map((a) => piece(box(1, 1.1, 0.2), '#ffcb70', { at: [-Math.sin(a) * 4.45, 3.8, -Math.cos(a) * 4.45], turn: [0, a, 0] })),
  };
  return parts;
}

function countingFence() {
  const parts = { solid: [], glow: [] };
  for (let i = -3; i <= 3; i += 1) {
    if (i === 0) continue;
    parts.solid.push(piece(box(0.34, 2.7, 0.34), PALE_WOOD, { at: [0, 1.3, i * 3] }));
  }
  for (const y of [0.8, 1.7]) for (const side of [-1, 1]) parts.solid.push(piece(box(0.16, 0.34, 6.6), PALE_WOOD, { at: [0, y, side * 6] }));
  parts.solid.push(piece(box(0.16, 0.34, 6.2), '#f3ead8', { at: [0, 1.0, 0] }));
  const post = lampPost(4);
  shift(post, 0, 0, 10.4);
  parts.solid.push(...post.solid, piece(box(0.12, 1.4, 3.2), '#f3ead8', { at: [0.1, 3.3, -10.4] }), piece(box(0.3, 4, 0.3), PALE_WOOD, { at: [0, 2, -10.4] }));
  parts.glow.push(...post.glow);
  return parts;
}

function ribbonBow() {
  const loop = (side) => piece(bend(ring(9, 2.7, 8, 26), (v) => { v.z *= 1.7 - Math.abs(v.x) * 0.05; v.y *= 0.72; }), '#cf3440', { at: [0, 9, side * 10], turn: [0, Math.PI / 2, side * 0.12], shade: 0.35 });
  const tail = (side) => piece(bend(box(3.6, 26, 0.9).translate(0, -13, 0), (v) => { v.z += Math.sin(v.y * 0.2) * 1.6; }), '#b62a37', { at: [0, 8, side * 3], turn: [side * 1.25, 0, 0.2] });
  return { solid: [loop(1), loop(-1), tail(1), tail(-1), piece(ball(4.4, 2), '#e04a52', { at: [0, 9, 0], size: [1, 1.05, 0.9], shade: 0.3 })], glow: [] };
}

function shirtButton() {
  const parts = { solid: [piece(lathe([[0, 1.1], [5.4, 1.1], [6.2, 1.9], [7.4, 1.9], [8, 1.2], [8, 0], [0, 0]], 30), '#f0e3cc', { at: [0, 0.4, 0] })], glow: [] };
  for (const [x, z] of [[1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9]]) parts.solid.push(piece(tube(0.85, 0.85, 0.2, 12), '#5d4436', { at: [x, 1.55, z] }));
  parts.solid.push(bar([-1.9, 1.75, -1.9], [1.9, 1.75, 1.9], 0.34, '#cf5a55'), bar([-1.9, 1.75, 1.9], [1.9, 1.75, -1.9], 0.34, '#cf5a55'));
  return parts;
}

function heartbeatRing() {
  const parts = { solid: [], glow: [] };
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    const h = 6.5 + (i % 3) * 1.4;
    parts.solid.push(piece(tube(0.16, 0.36, h, 7), '#c3c9d3', { at: [Math.cos(a) * 11, h / 2 - 0.4, Math.sin(a) * 11], turn: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12] }));
    const b = ((i + 1) / 9) * Math.PI * 2;
    parts.solid.push(bar([Math.cos(a) * 11, h * 0.86, Math.sin(a) * 11], [Math.cos(b) * 11, (6.5 + ((i + 1) % 9 % 3) * 1.4) * 0.86, Math.sin(b) * 11], 0.09, '#d4504a', 5));
  }
  parts.glow.push(piece(ball(0.8, 2), '#ff6a5c', { at: [0, 0.9, 0], size: [1, 0.6, 1] }));
  return parts;
}

function kneeLookout() {
  const parts = {
    solid: [
      piece(tube(5.4, 5.8, 1.2, 20), PALE_WOOD, { at: [0, 0.2, 0] }),
      piece(lathe([[4.4, 0], [4.4, 4.4], [4.9, 4.6], [4.6, 5]], 22), '#e7ddcb', { at: [0, 0.8, 0], shade: 0.2 }),
      piece(lathe([[4.5, 0], [4.1, 2.1], [2.8, 3.8], [0, 4.6]], 22), BRASS, { at: [0, 5.7, 0] }),
      bar([0.4, 7.4, 0], [7.4, 12.6, 0], 0.7, '#7f8a9a', 12),
      bar([0, 9, 0], [0, 19, 0], 0.11, '#c9ced6'),
      piece(box(0.05, 2.4, 4.6), '#d4504a', { at: [0, 17.4, 2.4] }),
    ],
    glow: [0.5, 1.8, 3.4, 5].map((a) => piece(box(0.9, 1.2, 0.2), '#ffc765', { at: [Math.sin(a) * 4.42, 3.4, Math.cos(a) * 4.42], turn: [0, a, 0] })),
  };
  return parts;
}

function bedpost() {
  const H = POST_HEIGHT;
  return {
    solid: [
      piece(lathe([[9.4, -26], [9.4, 1.5], [7.4, 3], [6.2, 7], [5.6, 12], [4.4, 16], [4.2, 48], [5.6, 50], [5.6, 53], [4.2, 55], [4, 90], [5.4, 92.4], [13, 93.6], [13.2, 94.4], [5, 94.6], [3.6, 97], [3.4, 104], [6, 106], [6, 107], [0, 107.2]], 26), BRASS, { shade: 0.1 }),
      ...Array.from({ length: 16 }, (_, i) => bar([Math.cos(i * 0.3927) * 12.6, 94, Math.sin(i * 0.3927) * 12.6], [Math.cos(i * 0.3927) * 12.6, 95.5, Math.sin(i * 0.3927) * 12.6], 0.12, BRASS, 5)),
      piece(ring(12.6, 0.16, 5, 40), BRASS, { at: [0, 95.5, 0], turn: [Math.PI / 2, 0, 0] }),
      bar([9.8, 0, 0], [9.8, 94, 0], 0.12, '#efe6d6', 5),
      piece(box(3, 0.3, 3), WOOD, { at: [10.4, 0.5, 0] }),
      piece(ball(1.6, 2), BRASS, { at: [0, H + 9.8, 0] }),
    ],
    glow: [],
  };
}

/** The bed itself: brass rails arching over her head, and lower ones past her feet. */
function bedEnd(x, posts, crown, rail) {
  const parts = { solid: [], glow: [] };
  const half = 430;
  const arch = (z, top) => top - (top - rail) * Math.abs(z / half) ** 2.2;
  const steps = 36;
  for (const [drop, r] of [[0, 5], [26, 3]]) {
    for (let i = 0; i < steps; i += 1) {
      const a = -half + (i / steps) * half * 2;
      const b = -half + ((i + 1) / steps) * half * 2;
      parts.solid.push(bar([x, arch(a, crown) - drop, a], [x, arch(b, crown) - drop, b], r, BRASS, 9));
    }
  }
  for (let i = 1; i < posts; i += 1) {
    const z = -half + (i / posts) * half * 2;
    parts.solid.push(bar([x, -60, z], [x, arch(z, crown) - 26, z], 2.6, BRASS, 8), piece(ball(5, 2), BRASS, { at: [x, arch(z, crown) - 26, z] }));
  }
  return parts;
}

export function createLandmarks(scene) {
  const solid = cloth({ vertexColors: true, side: THREE.DoubleSide });
  const brass = cloth({ vertexColors: true, side: THREE.DoubleSide }, { color: BRASS_GLSL });
  const lamp = cloth({ vertexColors: true }, { color: LAMP_GLSL });
  const shadow = shadowCloth({});

  const place = (parts, x, z, { turn = 0, y = null, metal = false, casts = true } = {}) => {
    shift(parts, x, y ?? heightAtRest(x, z), z, turn);
    const mesh = new THREE.Mesh(stitch(parts.solid), metal ? brass : solid);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = shadow;
    scene.add(mesh);
    if (parts.glow.length > 0) scene.add(new THREE.Mesh(stitch(parts.glow), lamp));
    return mesh;
  };
  const spot = placeById;

  place(village(spot('palmstead')), spot('palmstead').x, spot('palmstead').z);
  place(dairy(), -258, 410, { turn: 0 });
  addTrunk(-258, 410, 5);
  place(countingFence(), spot('fence').x, spot('fence').z);
  place(ribbonBow(), RIBBON.x, RIBBON.z, { turn: 0.62, y: heightAtRest(RIBBON.x, RIBBON.z) - 3 });
  for (const x of [-278, -236, -194]) place(shirtButton(), x, 0, { turn: x === -236 ? 0.4 : 0 });
  place(heartbeatRing(), spot('heartbeat').x, spot('heartbeat').z);
  place(kneeLookout(), KNEECAP.x, KNEECAP.z, { turn: 0.5, metal: true });
  addTrunk(KNEECAP.x, KNEECAP.z, 5.6);

  const globes = {};
  for (const post of BEDPOSTS) {
    const y = heightAtRest(post.x, post.z);
    place(bedpost(), post.x, post.z, { metal: true, turn: Math.atan2(post.z, -post.x) });
    addTrunk(post.x, post.z, 9);
    const lit = { value: 0 };
    const globe = new THREE.Mesh(ball(8.6, 4), cloth({ color: '#fff0cf' }, { uniforms: { uLit: lit }, header: 'uniform float uLit;', color: `emissiveExtra += mix(vec3(0.05), vec3(3.6, 2.3, 0.9), uLit); ${BRASS_GLSL}` }));
    globe.position.set(post.x, y + POST_HEIGHT - 2, post.z);
    scene.add(globe);
    globes[post.id] = lit;
  }
  place(bedEnd(-784, 14, 205, 104), 0, 0, { y: 0, metal: true, casts: false });
  place(bedEnd(784, 14, 112, 74), 0, 0, { y: 0, metal: true, casts: false });

  createDroppedThings(place);
  const clock = createBedsideThings(scene, place);

  // Old Buttoneye's eyes and nose, sewn on.
  const face = { solid: [], glow: [] };
  for (const side of [-1, 1]) face.solid.push(piece(tube(3.6, 3.6, 1.4, 20), '#17120f', { at: [214, heightAtRest(214, -420 + side * 11) + 0.7, -420 + side * 11], turn: [side * 0.25, 0, -0.35] }));
  face.solid.push(piece(ball(4.6, 2), '#2a1a14', { at: [192, heightAtRest(192, -420) + 0.4, -420], size: [0.8, 0.45, 1.2] }));
  place(face, 0, 0, { y: 0 });

  // The tarn: rain in a dip of the quilt, and a walnut shell to row on it.
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(NAVEL.radius + 3, 40).rotateX(-Math.PI / 2),
    cloth({ color: '#2e6f8a', transparent: true, opacity: 0.93 }, {
      header: 'float ripple(vec2 p) { return sin(p.x * 0.9 + uTime * 1.1) * sin(p.y * 1.1 - uTime * 0.9) + 0.6 * sin((p.x + p.y) * 0.6 - uTime * 1.4); }',
      color: /* glsl */ `
        vec3 look = normalize(vWorld - cameraPosition);
        vec3 n = normalize(vec3(ripple(vWorld.xz + vec2(0.4, 0.0)) - ripple(vWorld.xz), 9.0, ripple(vWorld.xz + vec2(0.0, 0.4)) - ripple(vWorld.xz)));
        vec3 r = reflect(look, n);
        float f = 0.12 + 0.88 * pow(1.0 - max(dot(-look, n), 0.0), 4.0);
        emissiveExtra += mix(uFogSun, uFogColor, smoothstep(0.0, 0.5, r.y)) * f * 0.75 + uSunColor * pow(max(dot(r, uSunDir), 0.0), 180.0) * 5.0;`,
    }),
  );
  water.position.set(NAVEL.x, land.tarnLevel, NAVEL.z);
  scene.add(water);
  const boat = { solid: [piece(bend(ball(1.7, 2), (v) => { if (v.y > 0) v.y *= 0.05; v.x *= 1.4; }), '#8f5f3a', { shade: 0.3 }), bar([0, 0, 0], [0, 3.2, 0], 0.06, WOOD), piece(box(0.04, 1.8, 1.4), '#f3ead8', { at: [0, 2.2, 0.75] })], glow: [] };
  place(boat, NAVEL.x + 9, NAVEL.z - 8, { y: land.tarnLevel + 0.1, turn: 0.8 });

  return {
    /** Bring each bedpost's globe up or down to match which lamps have been lit, and keep the hall clock going. */
    step(dt, night) {
      const { lamps } = night;
      clock(dt, night);
      for (const [id, lit] of Object.entries(globes)) lit.value += ((lamps[id] ? 1 : 0) - lit.value) * Math.min(1, dt * 2);
    },
  };
}

/** The height to stand at: the ground, or a platform just underfoot. */
export function floorAt(x, z, y) {
  let floor = heightAt(x, z);
  for (const p of PLATFORMS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r && d > p.inner - 1) {
      const top = heightAtRest(p.x, p.z) + p.y;
      if (y > top - 1.2) floor = Math.max(floor, top);
    }
  }
  return floor;
}
