// What else is in bed with her: things let go of on the edge of sleep, each big enough to be a landmark
// and each with a shape nobody could take for another. And out in the clouds the hall clock, which can
// be read from anywhere on her.
import * as THREE from 'three';
import { cloth } from '../render/dress.js';
import { minutesOf } from '../giant/clockStrikes.js';
import { ball, bar, bend, box, cone, piece, ring, stitch, tube } from '../render/shapes.js';
import { TAU } from '../util/math.js';
import { addTrunk } from './flora.js';
import { heightAtRest } from './land.js';

/** The ones you can walk up to. `r` is how close counts as finding it. */
export const THINGS = [
  { id: 'wool', name: 'The Ball of Wool', x: 12, z: -190, r: 52, line: 'It rolled here years ago. Nobody has ever found the end of it.' },
  { id: 'book', name: 'The Open Book', x: -424, z: 326, r: 44, line: 'Face down, at the good part.' },
  { id: 'spectacles', name: 'The Spectacles', x: -318, z: -424, r: 46, line: 'She has looked for them everywhere.' },
  { id: 'blocks', name: 'The Toy Blocks', x: 634, z: 384, r: 44, line: 'Somebody was going to build a castle.' },
  { id: 'slippers', name: 'The Slippers', x: 656, z: -142, r: 52, line: 'Side by side, for the morning.' },
];

const WOOD = '#6b4030';
const PALE_WOOD = '#d9b98a';
const BRASS = '#d8a344';
const CREAM = '#fbf1da';
const parts = (solid, glow = []) => ({ solid, glow });

/** A ball of wool with two needles through it, and its loose end wandering off. */
function wool() {
  const R = 27;
  const up = R - 6;
  const solid = [piece(ball(R, 4), '#2b9089', { at: [0, up, 0], shade: 0.4 })];
  const strands = ['#3fb3a9', '#2b9089', '#237a78', '#55c4b6'];
  for (let i = 0; i < 34; i += 1) {
    const a = i * 2.4;
    const small = i % 3 === 0 ? 0.86 : 1;
    const lean = [Math.sin(a) * 1.3, a, Math.cos(a * 0.7) * 1.2];
    const off = new THREE.Vector3(0, 0, R * Math.sqrt(1 - small * small)).applyEuler(new THREE.Euler(...lean));
    solid.push(piece(ring(R * small + 0.1, 1.15, 5, 40), strands[i % strands.length], { at: [off.x, up + off.y, off.z], turn: lean, shade: 0.35 }));
  }
  for (const [from, to] of [[[-34, 82, 6], [24, 0, -8]], [[36, 76, -8], [-22, 2, 10]]]) solid.push(bar(from, to, 1.7, PALE_WOOD, 12), piece(ball(5, 2), '#d4504a', { at: from }));
  // The loose end, in long lazy curls.
  let last = null;
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const [x, z] = [22 + t * 74, 14 + Math.sin(t * 15) * 9 * (0.4 + t)];
    const here = [x, heightAtRest(THINGS[0].x + x, THINGS[0].z + z) - heightAtRest(THINGS[0].x, THINGS[0].z) + 0.9, z];
    if (last) solid.push(bar(last, here, 1.15, '#3fb3a9', 6));
    last = here;
  }
  return parts(solid);
}

/** A picture book left face down like a tent. You can ride straight through it. */
function book() {
  const solid = [];
  const LONG = 86;
  for (const s of [-1, 1]) {
    const lean = -s * 0.5236;
    const out = [0, 0.5, 0.866 * s];
    const on = (y, z, lift) => [0, y + out[1] * lift, z * s + out[2] * lift];
    solid.push(piece(box(LONG, 62, 2.6), '#2f5a9c', { at: on(26, 15, 0), turn: [lean, 0, 0], shade: 0.2 }));
    solid.push(piece(box(LONG - 5, 57, 4.5), CREAM, { at: on(26.4, 14.7, -3.4), turn: [lean, 0, 0], shade: 0.25 }));
    for (const [w, h, y] of [[LONG - 12, 1.3, 24], [LONG - 12, 1.3, -24]]) solid.push(piece(box(w, h, 0.7), '#f0c45a', { at: on(26 + y * 0.866, 15 - y * 0.5, 1.5), turn: [lean, 0, 0] }));
    for (const x of [-1, 1]) solid.push(piece(box(1.3, 49, 0.7), '#f0c45a', { at: [x * (LONG / 2 - 6), ...on(26, 15, 1.5).slice(1)], turn: [lean, 0, 0] }));
    // A gold moon on the cover: a disc, and a bite taken out of it.
    solid.push(piece(tube(13, 13, 0.7, 30).rotateX(Math.PI / 2), '#f0c45a', { at: on(26, 15, 1.5), turn: [lean, 0, 0] }), piece(tube(11.5, 11.5, 0.7, 30).rotateX(Math.PI / 2), '#2f5a9c', { at: [6, ...on(27.5, 14.1, 1.95).slice(1)], turn: [lean, 0, 0] }));
  }
  solid.push(piece(tube(3.2, 3.2, LONG, 12).rotateZ(Math.PI / 2), '#24477f', { at: [0, 52, 0] }));
  // A few leaves hang loose from the spine.
  for (const a of [-0.22, -0.08, 0.1, 0.24]) solid.push(piece(box(LONG - 8, 25, 0.35).translate(0, -12.5, 0), '#fff7e4', { at: [0, 50, 0], turn: [a, 0, 0] }));
  return parts(solid);
}

/** Her reading glasses, standing up on their rims. */
function spectacles() {
  const solid = [];
  const tilt = -0.14;
  for (const s of [-1, 1]) {
    solid.push(piece(ring(24, 2.5, 10, 52), BRASS, { at: [s * 29.5, 25, 0], turn: [tilt, 0, 0] }));
    solid.push(bar([s * 53.5, 32, -1], [s * 57, 34, -4], 2.4, BRASS, 10), bar([s * 57, 34, -4], [s * 50, 18, -62], 1.8, BRASS, 9), bar([s * 50, 18, -62], [s * 48, 1, -76], 2.2, BRASS, 9), piece(ball(3.1, 2), BRASS, { at: [s * 57, 34, -4] }));
  }
  solid.push(piece(ring(7.5, 2, 8, 20, Math.PI), BRASS, { at: [0, 30, -0.7], turn: [tilt, 0, 0] }));
  return parts(solid);
}

/** Five painted blocks: a tower somebody gave up on. */
function blocks() {
  const S = 25;
  const solid = [];
  const cube = (x, y, z, turn, face, trim, mark) => {
    solid.push(piece(box(S, S, S), face, { at: [x, y, z], turn: [0, turn, 0], shade: 0.15 }));
    for (let i = 0; i < 4; i += 1) {
      const a = turn + (i * Math.PI) / 2;
      const [ox, oz] = [Math.sin(a), Math.cos(a)];
      const at = (u, v, w) => [x + ox * (S / 2 + w) + oz * u, y + v, z + oz * (S / 2 + w) - ox * u];
      for (const [u, v, w, h] of [[0, 11, S, 3], [0, -11, S, 3], [11, 0, 3, S], [-11, 0, 3, S]]) solid.push(piece(box(w, h, 0.8), trim, { at: at(u, v, 0.2), turn: [0, a, 0] }));
      if (mark === 'moon') solid.push(piece(tube(6.4, 6.4, 0.9, 24).rotateX(Math.PI / 2), trim, { at: at(0, 0, 0.2), turn: [0, a, 0] }), piece(tube(5.6, 5.6, 0.9, 24).rotateX(Math.PI / 2), face, { at: at(3, 1.4, 0.45), turn: [0, a, 0] }));
      else if (mark === 'star') for (let k = 0; k < 5; k += 1) solid.push(piece(cone(2.5, 7.4, 4).translate(0, 3.7, 0).scale(1, 1, 0.16), trim, { at: at(0, 0, 0.3), turn: [0, a, (k / 5) * TAU, 'YXZ'] }));
      else solid.push(piece(tube(5.6, 5.6, 0.9, 24).rotateX(Math.PI / 2), trim, { at: at(0, 0, 0.2), turn: [0, a, 0] }));
    }
  };
  cube(-15, S / 2 - 3, 4, 0.2, '#d4504a', '#fbf1da', 'moon');
  cube(13, S / 2 - 3, -3, -0.35, '#3b69a8', '#ffd27a', 'spot');
  cube(-3, S * 1.5 - 3, 1, 0.75, '#e3a93c', '#8a3a30', 'star');
  cube(-1, S * 2.5 - 3, 0, 0.3, '#5f9150', '#fbf1da', 'moon');
  cube(38, S / 2 - 3, 22, 0.9, '#7d5a9c', '#ffd27a', 'star');
  return parts(solid);
}

/** A pair of slippers under the rail at the foot of the bed. */
function slippers() {
  const solid = [];
  for (const s of [-1, 1]) {
    const z = s * 21;
    solid.push(
      piece(ball(1, 3), '#8f2f3a', { at: [0, 3, z], size: [46, 5, 16], shade: 0.3 }),
      piece(ball(1, 3), '#c4454c', { at: [-19, 7, z], size: [27, 15, 15.5], shade: 0.25 }),
      piece(ball(1, 2), CREAM, { at: [-24, 21, z], size: 6.5 }),
      piece(ring(14.5, 2.4, 8, 30, Math.PI), CREAM, { at: [7, 7, z], turn: [0, Math.PI / 2, 0], size: [1, 1.02, 1] }),
      piece(ball(1, 2), '#f3dcc0', { at: [22, 6.2, z], size: [20, 2.6, 12] }),
    );
  }
  return parts(solid);
}

/** Where the hall clock stands, and how high its dial is. */
const CLOCK = { x: -976, z: -866, dial: 170 };
/** For a name in the sky. */
export const HALL_CLOCK = { id: 'clock', kind: 'clock', name: 'The Hall Clock', x: CLOCK.x, z: CLOCK.z, y: CLOCK.dial - 146 };

function hallClock(scene, place) {
  const turn = Math.atan2(-CLOCK.x, -CLOCK.z);
  const { dial } = CLOCK;
  place(parts([
    piece(box(138, 330, 84), WOOD, { at: [0, dial - 236, 0], shade: 0.3 }),
    piece(box(176, 26, 104), '#8a5a3c', { at: [0, dial - 82, 0] }),
    piece(box(160, 156, 94), WOOD, { at: [0, dial, 0] }),
    piece(box(186, 18, 110), '#8a5a3c', { at: [0, dial + 84, 0] }),
    piece(tube(80, 80, 92, 40, false).rotateX(Math.PI / 2).scale(1, 0.42, 1), WOOD, { at: [0, dial + 90, 0] }),
    ...[-84, 0, 84].map((x) => piece(ball(11, 2), BRASS, { at: [x, dial + (x === 0 ? 132 : 102), 0] })),
    piece(ring(70, 5, 10, 60), BRASS, { at: [0, dial, 49] }),
    piece(box(70, 120, 4), '#3a2420', { at: [0, dial - 170, 42] }),
    piece(ring(1, 0.05, 6, 4), BRASS, { at: [0, dial - 170, 45], size: [50, 86, 40], turn: [0, 0, Math.PI / 4] }),
  ]), CLOCK.x, CLOCK.z, { turn, y: 0, casts: false });

  const front = new THREE.Group();
  front.position.set(CLOCK.x, dial, CLOCK.z);
  front.rotation.y = turn;
  scene.add(front);
  const face = new THREE.Mesh(new THREE.CircleGeometry(68, 60), cloth({ color: '#fff0cc' }, { color: 'emissiveExtra += vec3(1.0, 0.80, 0.46) * mix(0.34, 1.1, uNight);' }));
  face.position.z = 48.5;
  front.add(face);
  const ink = cloth({ color: '#2a1628' });
  const mark = (w, h, z) => new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.4), ink).translateZ(z);
  for (let i = 0; i < 12; i += 1) {
    const tick = mark(i % 3 === 0 ? 7 : 4, i % 3 === 0 ? 15 : 9, 49.6);
    const a = (i / 12) * TAU;
    tick.position.x = Math.sin(a) * 56;
    tick.position.y = Math.cos(a) * 56;
    tick.rotation.z = -a;
    front.add(tick);
  }
  const hand = (w, h, z) => {
    const pivot = new THREE.Group();
    const arm = mark(w, h, z);
    arm.position.y = h / 2 - 6;
    pivot.add(arm);
    front.add(pivot);
    return pivot;
  };
  const hours = hand(9, 42, 51);
  const minutes = hand(6, 58, 53);
  const bob = new THREE.Group();
  const weight = new THREE.Mesh(ball(13, 2), cloth({ color: BRASS }, { color: 'emissiveExtra += vec3(0.5, 0.33, 0.12);' }));
  weight.scale.z = 0.3;
  weight.position.set(0, -98, 46);
  bob.position.y = -104;
  bob.add(weight);
  front.add(bob);
  // What sixty buttons buy it: a nightcap, pulled down over the bells.
  const cap = new THREE.Mesh(stitch([
    piece(ring(86, 13, 10, 44), CREAM, { at: [0, 92, 0], turn: [Math.PI / 2, 0, 0], size: [1, 0.56, 1] }),
    piece(bend(cone(82, 176, 30).translate(0, 88, 0), (v) => { const t = v.y / 176; v.x += t * t * 96; v.y -= t * t * 34; v.z *= 0.58; }), '#5a4fa0', { at: [0, 92, 0], shade: 0.25 }),
    piece(ball(17, 2), CREAM, { at: [98, 232, 0] }),
  ]), cloth({ vertexColors: true }));
  front.add(cap);
  let swing = 0;
  return (dt, night) => {
    cap.visible = night.capped;
    const m = minutesOf(night.seconds);
    hours.rotation.z = (-m / 720) * TAU;
    minutes.rotation.z = (-m / 60) * TAU;
    swing += dt;
    bob.rotation.z = Math.sin(swing * 1.6) * 0.16;
  };
}

/** Put them all out. `place(parts, x, z, options)` stands something on the land. Returns a step for the clock. */
export function createBedsideThings(scene, place) {
  const [w, b, s, t, p] = THINGS;
  place(wool(), w.x, w.z, { turn: 0 });
  place(book(), b.x, b.z, { turn: 0.5, y: heightAtRest(b.x, b.z) - 2 });
  place(spectacles(), s.x, s.z, { turn: 0.95, metal: true });
  place(blocks(), t.x, t.z, { turn: 0.4 });
  place(slippers(), p.x, p.z, { turn: Math.PI });
  // Glass, so thin that only the light on it shows.
  const glass = cloth({ color: '#dff0ff', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }, { color: 'emissiveExtra += mix(uFogSun, uFogColor, 0.4) * 0.35;' });
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(23, 44), glass);
    const [x, z] = [side * 29.5 * Math.cos(0.95), -side * 29.5 * Math.sin(0.95)];
    lens.position.set(s.x + x, heightAtRest(s.x, s.z) + 25, s.z + z);
    lens.rotation.set(-0.14, 0.95, 0, 'YXZ');
    scene.add(lens);
  }
  // What not to walk through.
  const wall = (at, turn, spots) => {
    for (const [x, z, r] of spots) addTrunk(at.x + Math.cos(turn) * x + Math.sin(turn) * z, at.z - Math.sin(turn) * x + Math.cos(turn) * z, r);
  };
  wall(w, 0, Array.from({ length: 11 }, (_, i) => [Math.cos((i / 11) * TAU) * 16, Math.sin((i / 11) * TAU) * 16, 8.5]));
  wall(b, 0.5, Array.from({ length: 24 }, (_, i) => [((i % 12) - 5.5) * 7.4, i < 12 ? 27 : -27, 4]));
  wall(s, 0.95, [[-29.5, 0, 9], [29.5, 0, 9], [48, -76, 2.4], [-48, -76, 2.4]]);
  wall(t, 0.4, [[-15, 4, 12], [13, -3, 12], [38, 22, 12], [-15, -8, 5], [-15, 16, 5]]);
  wall(p, 0, Array.from({ length: 12 }, (_, i) => [((i % 6) - 2.5) * 14, i < 6 ? 21 : -21, 10]));
  return hallClock(scene, place);
}

/** Where nothing should grow. */
export const UNDER_THINGS = THINGS.flatMap(({ x, z, id }) => (id === 'book' ? [-28, 0, 28].map((d) => ({ x: x + d * 0.88, z: z - d * 0.48, r: 34 })) : [{ x, z, r: id === 'wool' ? 34 : 46 }]));
