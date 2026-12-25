// Things that have dropped into the bed over the years and never been missed. Each stands by itself in an
// empty stretch of meadow, with an outline of its own, so that there is always something to set out for.
import { ball, bar, box, lathe, piece, ring, tube } from '../render/shapes.js';
import { TAU } from '../util/math.js';
import { addTrunk } from './flora.js';
import { heightAtRest } from './land.js';

/** `r` is how close counts as finding it, `clear` how far nothing grows. */
export const DROPPED = [
  { id: 'reel', name: 'The Cotton Reel', x: 462, z: -408, r: 44, clear: 34, line: 'Enough red thread to sew her in, if anybody dared.' },
  { id: 'nightLight', name: 'The Night Light', x: 436, z: 432, r: 44, clear: 34, line: 'It has never once been switched off.' },
  { id: 'thimble', name: 'The Thimble', x: -62, z: -392, r: 38, clear: 26, line: 'Silver, dented, and dry inside when it rains.' },
  { id: 'comb', name: 'The Comb', x: -640, z: -398, r: 46, clear: 40, line: 'Nine teeth left. The others went into the braid and never came out.' },
  { id: 'top', name: 'The Spinning Top', x: 706, z: 66, r: 38, clear: 28, line: 'It stopped years ago. Nobody has told it to lie down.' },
  { id: 'cocoa', name: 'The Cocoa Cup', x: -734, z: 306, r: 42, clear: 32, line: 'Cold since Tuesday, with a skin you could walk on.' },
];

const PALE_WOOD = '#d9b98a';
const CREAM = '#fbf1da';
const RED = '#c23a3a';
const STEEL = '#c9d2da';

/** Something thin lying on the ground in lazy curls, from `from` metres out to `to`. */
function trail({ x, z }, from, to, aim, thick, color) {
  const laid = [];
  const ground = heightAtRest(x, z);
  let last = null;
  for (let i = 0; i <= 26; i += 1) {
    const t = i / 26;
    const [out, aside] = [from + (to - from) * t, Math.sin(t * 11) * 7 * t];
    const [px, pz] = [Math.sin(aim) * out + Math.cos(aim) * aside, Math.cos(aim) * out - Math.sin(aim) * aside];
    const here = [px, heightAtRest(x + px, z + pz) - ground + thick * 0.7, pz];
    if (last) laid.push(bar(last, here, thick, color, 6));
    last = here;
  }
  return laid;
}

/** A wooden reel of thread with the needle still through it. */
function reel(at) {
  const solid = [];
  for (const y of [0, 39]) solid.push(piece(tube(25, 25, 5, 30), PALE_WOOD, { at: [0, y, 0], shade: 0.2 }), piece(ring(25, 1.1, 6, 36), '#c49a62', { at: [0, y + 2.4, 0], turn: [Math.PI / 2, 0, 0] }));
  solid.push(piece(tube(7, 7, 1, 18), '#5a3a28', { at: [0, 41.8, 0] }), piece(tube(17, 17, 36, 28), RED, { at: [0, 19.5, 0], shade: 0.2 }));
  for (let i = 0; i < 10; i += 1) solid.push(piece(ring(17.2, 1.9, 6, 36), i % 2 ? '#d4504a' : RED, { at: [0, 4.4 + i * 3.4, 0], turn: [Math.PI / 2 + (i % 2 ? 0.03 : -0.03), 0, 0], shade: 0.35 }));
  solid.push(bar([-38, 6, 12], [30, 66, -8], 1.3, STEEL, 8), piece(ring(3, 0.8, 6, 16), STEEL, { at: [32, 68.2, -8.6], turn: [0, 0.3, 0.72], size: [0.6, 1.3, 1] }));
  return { solid: [...solid, ...trail(at, 16, 76, 2.2, 0.8, '#d4504a')], glow: [] };
}

/** A toadstool with a bulb in it, plugged into nothing. */
function nightLight(at) {
  const spots = [[0, 1.5], ...[0, 1, 2, 3, 4].map((i) => [i * 1.257 + 0.3, 0.95]), ...[0, 1, 2, 3, 4, 5, 6].map((i) => [i * 0.898, 0.42])];
  return {
    solid: [
      piece(lathe([[0, 0], [13, 0], [10.5, 5], [8.6, 14], [9.4, 24], [12, 28]], 24), CREAM, { shade: 0.3 }),
      piece(ring(12.4, 1.6, 7, 30), '#f3e2bf', { at: [0, 20, 0], turn: [Math.PI / 2, 0, 0] }),
      ...trail(at, 11, 66, 4.6, 0.9, '#efe2c8'),
    ],
    glow: [
      piece(tube(23.6, 11, 4, 30), '#ffcf94', { at: [0, 28, 0] }),
      piece(lathe([[24, 0], [25.6, 2], [24, 9], [18.5, 16], [10, 20.4], [0, 22]], 32), '#ff7a4d', { at: [0, 29, 0] }),
      ...spots.map(([a, up]) => piece(ball(up > 1.4 ? 5 : up > 0.6 ? 4 : 3.2, 2), '#fff3cf', { at: [Math.sin(a) * Math.cos(up) * 24.2, 30.5 + Math.sin(up) * 20.4, Math.cos(a) * Math.cos(up) * 24.2], size: [1, 0.55, 1], turn: [Math.cos(a) * (1.57 - up), 0, -Math.sin(a) * (1.57 - up)] })),
    ],
  };
}

/** A silver thimble, open end down, with a bite out of the rim to go in by. */
function thimble() {
  const solid = [
    piece(lathe([[19, 0], [18.4, 6], [16.2, 24], [13.4, 30], [8, 33.4], [0, 34.4]], 32), STEEL, { shade: 0.25 }),
    piece(ring(18.8, 1.5, 8, 40), '#e6c15a', { at: [0, 1.6, 0], turn: [Math.PI / 2, 0, 0] }),
    piece(ring(18, 0.9, 8, 40), '#e6c15a', { at: [0, 9.4, 0], turn: [Math.PI / 2, 0, 0] }),
    // The way in.
    piece(tube(6.2, 6.2, 3, 22).rotateX(Math.PI / 2), '#2a2434', { at: [0, 6.4, 17.6] }),
    piece(box(12.4, 7, 3), '#2a2434', { at: [0, 3, 17.8] }),
  ];
  for (let row = 0; row < 5; row += 1) for (let i = 0; i < 20; i += 1) {
    const a = ((i + (row % 2) * 0.5) / 20) * TAU;
    const [y, out] = [12.4 + row * 3.6, 18.05 - row * 0.44];
    solid.push(piece(ball(0.95, 1), '#8e99a6', { at: [Math.sin(a) * out, y, Math.cos(a) * out], size: [1, 1, 0.5], turn: [0, a, 0] }));
  }
  return { solid, glow: [] };
}

/** A comb standing on its teeth, like a gate with some of the bars out. */
const TEETH = [0, 1, 2, 4, 5, 7, 8, 10, 11];
function comb() {
  const solid = [piece(box(94, 11, 6), '#a8541f', { at: [0, 43, 0], shade: 0.2 }), piece(tube(4.4, 4.4, 94, 12).rotateZ(Math.PI / 2), '#c97a35', { at: [0, 49, 0] })];
  for (const side of [-1, 1]) solid.push(piece(tube(5.5, 5.5, 6, 18).rotateX(Math.PI / 2), '#a8541f', { at: [side * 47, 43, 0] }));
  for (const i of TEETH) solid.push(bar([-44 + i * 8, 39, 0], [-44 + i * 8, -12, 0], i % 11 === 0 ? 2.6 : 1.7, i % 2 ? '#c97a35' : '#b5622b', 8));
  // Two stumps where teeth have snapped.
  for (const i of [3, 9]) solid.push(bar([-44 + i * 8, 39, 0], [-43.4 + i * 8, 32, 0.6], 1.7, '#8a4218', 8));
  for (const [x, w] of [[-30, 9], [-6, 6], [16, 11], [34, 7]]) solid.push(piece(ball(1, 2), '#e0a35a', { at: [x, 43, 0], size: [w, 3.4, 3.3], shade: 0.2 }));
  return { solid, glow: [] };
}

/** A tin top, stopped but too proud to fall. */
function top() {
  const bands = [['#e6c15a', [[0, 0], [2, 2], [5, 7]]], [RED, [[5, 7], [16, 15], [21, 20]]], [CREAM, [[21, 20], [23, 23.5], [21, 27]]], ['#2f7f9c', [[21, 27], [15, 32], [8, 35]]], ['#e6c15a', [[8, 35], [4, 37.4], [2.4, 40]]]];
  const solid = bands.map(([color, profile]) => piece(lathe(profile, 32), color, { shade: 0.15 }));
  solid.push(bar([0, 39, 0], [0, 55, 0], 1.7, '#e6c15a', 10), piece(ball(4.4, 2), RED, { at: [0, 57, 0], size: [1, 0.8, 1] }));
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    solid.push(piece(ball(1.9, 1), i % 2 ? RED : '#2f7f9c', { at: [Math.sin(a) * 22.6, 23.5, Math.cos(a) * 22.6], size: [1, 1, 0.5], turn: [0, a, 0] }));
  }
  return { solid, glow: [] };
}

/** Yesterday's cocoa, with the spoon left in. */
function cocoa() {
  const solid = [
    piece(lathe([[0, 0], [15, 0], [17.4, 3], [19, 16], [19, 32], [17, 32], [17, 27]], 36), '#2f5a9c', { shade: 0.2 }),
    piece(ring(18, 1.3, 8, 40), CREAM, { at: [0, 32, 0], turn: [Math.PI / 2, 0, 0] }),
    piece(tube(19.5, 19.4, 5, 36), CREAM, { at: [0, 15, 0] }),
    piece(ring(10, 2.7, 9, 26, Math.PI), '#2f5a9c', { at: [18, 17, 0], turn: [0, 0, -Math.PI / 2] }),
    piece(tube(17.2, 17.2, 0.8, 32), '#6b3f27', { at: [0, 28, 0] }),
    piece(ball(1, 2), CREAM, { at: [-6, 29, 5], size: [4.6, 2.4, 4.2] }),
    piece(ball(1, 2), '#f6d5d5', { at: [2, 29, 9], size: [3.8, 2.2, 3.6] }),
    bar([4, 24, -4], [27, 58, -20], 1.2, STEEL, 9),
    piece(ball(1, 2), STEEL, { at: [28.4, 60, -21], size: [3, 5.4, 1.6], turn: [0.3, 0.6, -0.55] }),
  ];
  for (let i = 0; i < 9; i += 1) solid.push(piece(ball(1.7, 1), '#e6c15a', { at: [Math.sin(i * 0.698) * 19.6, 15, Math.cos(i * 0.698) * 19.6], size: [1, 1, 0.4], turn: [0, i * 0.698, 0] }));
  return { solid, glow: [] };
}

/** Put them all out. `place(parts, x, z, options)` stands something on the land. */
export function createDroppedThings(place) {
  const by = Object.fromEntries(DROPPED.map((thing) => [thing.id, thing]));
  const put = (thing, parts, options, walls) => {
    // Set down level, and sunk in as far as the lowest side of the ground under it.
    const turn = options.turn ?? 0;
    const under = Array.from({ length: 12 }, (_, i) => heightAtRest(thing.x + Math.cos((i / 12) * TAU) * walls.wide, thing.z + Math.sin((i / 12) * TAU) * walls.wide));
    place(parts, thing.x, thing.z, { ...options, y: Math.min(heightAtRest(thing.x, thing.z), ...under) - 0.4 });
    for (const [x, z, r] of walls.spots) addTrunk(thing.x + Math.cos(turn) * x + Math.sin(turn) * z, thing.z - Math.sin(turn) * x + Math.cos(turn) * z, r);
  };
  const round = (wide, out, n, r) => ({ wide, spots: Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * out, Math.sin((i / n) * TAU) * out, r]) });
  put(by.reel, reel(by.reel), {}, round(24, 15, 8, 11));
  put(by.nightLight, nightLight(by.nightLight), {}, { wide: 11, spots: [[0, 0, 12]] });
  put(by.thimble, thimble(), { turn: 0.5, metal: true }, round(18, 10, 6, 10));
  put(by.comb, comb(), { turn: 0.5 }, { wide: 0, spots: TEETH.map((i) => [-44 + i * 8, 0, 2.6]) });
  put(by.top, top(), {}, { wide: 0, spots: [[0, 0, 5]] });
  put(by.cocoa, cocoa(), { turn: -0.6 }, round(18, 9, 6, 11));
}
