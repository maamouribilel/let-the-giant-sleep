// The route planner. Any two points on her have two ways between them: a quiet way, which keeps to
// felt and soft ground, and a quick way, which does not care who it wakes. Both come from one A*
// search over a coarse grid of the land; only the price of a metre differs.
import { BED } from '../giant/anatomy.js';
import { clamp, roundedBoxDistance } from '../util/math.js';
import { heightAtRest, kindAt, SURFACES, FELT } from '../world/land.js';
import { solidThings, trunksNear } from '../world/flora.js';

const CELL = 8;
const COLS = 200;
const ROWS = 122;
const MIN_X = -800;
const MIN_Z = -488;
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].map(([c, r]) => ({ c, r, length: Math.hypot(c, r) * CELL }));

const levels = new Float32Array(COLS * ROWS);
const loudness = new Float32Array(COLS * ROWS);
const pace = new Float32Array(COLS * ROWS);
const felt = new Uint8Array(COLS * ROWS);
const crowded = new Uint8Array(COLS * ROWS);
/** Where her hand is about to come down: nobody should be sent that way. */
const falling = new Uint8Array(COLS * ROWS);
const UNDER_HER_HAND = 24;
const open = new Uint8Array(COLS * ROWS);
/** For each cell and step, the steepest short climb along that step. The grid is coarse; banks are not. */
const climbs = new Float32Array(COLS * ROWS * STEPS.length);
const TREAD = 2.7;
let solid = [];

/** The steepest short climb, rise over run, on the straight line from one point to another. */
export function steepestClimb(ax, az, bx, bz) {
  const length = Math.hypot(bx - ax, bz - az);
  if (length < 0.5) return 0;
  const pieces = Math.ceil(length / TREAD);
  const run = length / pieces;
  let worst = 0;
  let below = heightAtRest(ax, az);
  for (let i = 1; i <= pieces; i += 1) {
    const above = heightAtRest(ax + ((bx - ax) * i) / pieces, az + ((bz - az) * i) / pieces);
    worst = Math.max(worst, (above - below) / run);
    below = above;
  }
  return worst;
}

/** Things as solid as houses, from this size up, and how wide a berth a way gives them. */
const SOLID = 3;
const BERTH = 3;
/** As good as a cliff. */
const WALL = 9;
/** Whether the straight line from one point to another runs into one of `things`. */
function walled(things, ax, az, bx, bz) {
  const [dx, dz] = [bx - ax, bz - az];
  const long = dx * dx + dz * dz || 1;
  return things.some((t) => {
    const along = clamp(((t.x - ax) * dx + (t.z - az) * dz) / long, 0, 1);
    return Math.hypot(ax + dx * along - t.x, az + dz * along - t.z) < t.r + BERTH;
  });
}
const around = (things, x, z) => things.filter((t) => Math.abs(t.x - x) < 40 && Math.abs(t.z - z) < 40);

/** What a metre costs on top for being steep. Over 1.1 the bed is only just climbing: a last resort. */
const hill = (steep) => (steep > 0.55 ? (steep - 0.55) * 6 : 0) + (steep > 1.1 ? 12 + (steep - 1.1) * 40 : 0);

/** Read the land once it has been surveyed, and again when part of it, `box` on the plan, has changed. */
export function preparePlanner(box = [MIN_X, MIN_Z, -MIN_X, -MIN_Z]) {
  const [c0, r0, c1, r1] = box.map((v, i) => Math.round((v - (i % 2 ? MIN_Z : MIN_X)) / CELL) + (i < 2 ? -3 : 3));
  solid = solidThings(SOLID);
  for (let r = Math.max(0, r0); r < Math.min(ROWS, r1); r += 1) {
    for (let c = Math.max(0, c0); c < Math.min(COLS, c1); c += 1) {
      const k = r * COLS + c;
      const x = MIN_X + c * CELL;
      const z = MIN_Z + r * CELL;
      const surface = SURFACES[kindAt(x, z)];
      levels[k] = heightAtRest(x, z);
      loudness[k] = surface.loud;
      pace[k] = surface.pace;
      felt[k] = [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => kindAt(x + a, z + b) === FELT) ? 1 : 0;
      open[k] = roundedBoxDistance(x, z, BED.halfX, BED.halfZ, BED.corner) < -14 ? 1 : 0;
      crowded[k] = 0;
      for (const t of trunksNear(x, z)) if (Math.hypot(t.x - x, t.z - z) < t.r + 4) crowded[k] = 1;
      if (!open[k]) continue;
      const near = around(solid, x, z);
      for (let s = 0; s < STEPS.length; s += 1) {
        const [bx, bz] = [x + STEPS[s].c * CELL, z + STEPS[s].r * CELL];
        climbs[k * STEPS.length + s] = near.length > 0 && walled(near, x, z, bx, bz) ? WALL : steepestClimb(x, z, bx, bz);
      }
    }
  }
}

/** Her hand is on its way down, and `lies(x, z)` says how high it will be: keep every way out from under it. Null: it has landed. */
export function keepFromUnder(lies) {
  for (let k = 0; k < falling.length; k += 1) falling[k] = lies && open[k] && lies(MIN_X + (k % COLS) * CELL, MIN_Z + Math.floor(k / COLS) * CELL) > 0.5 ? 1 : 0;
}

/** Price of one metre for each way of going. */
function price(k, quick) {
  const under = falling[k] * UNDER_HER_HAND;
  if (felt[k]) return (quick ? 0.86 : 0.42) + under;
  const soft = 1 / pace[k] + (crowded[k] ? 1.6 : 0) + under;
  return quick ? soft : soft + loudness[k] * 7 + 0.25;
}

const cost = new Float32Array(COLS * ROWS);
const from = new Int32Array(COLS * ROWS);
const done = new Uint8Array(COLS * ROWS);

/** A small binary heap of [priority, cell]. */
function createHeap() {
  const keys = [];
  const cells = [];
  const swap = (a, b) => {
    [keys[a], keys[b]] = [keys[b], keys[a]];
    [cells[a], cells[b]] = [cells[b], cells[a]];
  };
  return {
    get size() { return keys.length; },
    push(key, cell) {
      keys.push(key);
      cells.push(cell);
      let i = keys.length - 1;
      while (i > 0 && keys[(i - 1) >> 1] > keys[i]) {
        swap(i, (i - 1) >> 1);
        i = (i - 1) >> 1;
      }
    },
    pop() {
      const top = cells[0];
      swap(0, keys.length - 1);
      keys.pop();
      cells.pop();
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        let best = i;
        if (l < keys.length && keys[l] < keys[best]) best = l;
        if (l + 1 < keys.length && keys[l + 1] < keys[best]) best = l + 1;
        if (best === i) return top;
        swap(i, best);
        i = best;
      }
    },
  };
}

/** How many cells off, each way, a route may join the grid. */
const REACH = 2;

const cellOf = (x, z) => [clamp(Math.round((x - MIN_X) / CELL), 2, COLS - 3), clamp(Math.round((z - MIN_Z) / CELL), 2, ROWS - 3)];

/** Two passes of corner-cutting, so the line reads as a path and not as a grid. */
function soften(points) {
  let line = points;
  for (let pass = 0; pass < 2; pass += 1) {
    const next = [line[0]];
    for (let i = 0; i + 1 < line.length; i += 1) {
      const [ax, az] = line[i];
      const [bx, bz] = line[i + 1];
      next.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

/** Walk a line at an even gap, returning points as { x, z, at } with `at` the metres from its start. */
export function evenly(line, gap) {
  const out = [{ x: line[0][0], z: line[0][1], at: 0 }];
  let at = 0;
  let next = gap;
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [ax, az] = line[i];
    const [bx, bz] = line[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    while (next <= at + length && length > 0) {
      const t = (next - at) / length;
      out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, at: next });
      next += gap;
    }
    at += length;
  }
  const [x, z] = line[line.length - 1];
  if (at - out[out.length - 1].at > 0.5) out.push({ x, z, at });
  return out;
}

/** The way from one point to another: { points: [{ x, z, at }], length, loud } or null. `loud` is metres of it she would feel. */
export function planRoute(ax, az, bx, bz, quick) {
  const [ac, ar] = cellOf(ax, az);
  const [bc, br] = cellOf(bx, bz);
  const start = ar * COLS + ac;
  const goal = br * COLS + bc;
  cost.fill(1e9);
  done.fill(0);
  const heap = createHeap();
  const least = quick ? 0.8 : 0.42;
  // Set out from the very spot, not from the nearest crossing of the grid: there may be a bank between.
  const height = heightAtRest(ax, az);
  // Right beside a wall there may be no room for a berth: then only what is truly in the way counts.
  const near = around(solid, ax, az).filter((t) => Math.hypot(t.x - ax, t.z - az) > t.r + BERTH);
  for (let dr = -REACH; dr <= REACH; dr += 1) {
    for (let dc = -REACH; dc <= REACH; dc += 1) {
      const n = start + dr * COLS + dc;
      if (n !== start && !open[n]) continue;
      const x = MIN_X + (ac + dc) * CELL;
      const z = MIN_Z + (ar + dr) * CELL;
      const away = Math.hypot(x - ax, z - az);
      const slope = away > 0.5 ? (levels[n] - height) / away : 0;
      const steep = walled(near, ax, az, x, z) ? WALL : Math.max(Math.abs(slope) * 0.8, steepestClimb(ax, az, x, z));
      cost[n] = away * (price(n, quick) + hill(steep) + Math.max(0, slope) * (quick ? 1.3 : 0.7));
      from[n] = -1;
      heap.push(cost[n] + Math.hypot(ac + dc - bc, ar + dr - br) * CELL * least, n);
    }
  }
  while (heap.size > 0) {
    const k = heap.pop();
    if (k === goal) break;
    if (done[k]) continue;
    done[k] = 1;
    const c = k % COLS;
    const r = (k - c) / COLS;
    for (let i = 0; i < STEPS.length; i += 1) {
      const s = STEPS[i];
      const nc = c + s.c;
      const nr = r + s.r;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      const n = nr * COLS + nc;
      if (done[n] || !open[n]) continue;
      const slope = (levels[n] - levels[k]) / s.length;
      const steep = Math.max(Math.abs(slope) * 0.8, climbs[k * STEPS.length + i]);
      const next = cost[k] + s.length * ((price(k, quick) + price(n, quick)) / 2 + hill(steep) + Math.max(0, slope) * (quick ? 1.3 : 0.7));
      if (next < cost[n]) {
        cost[n] = next;
        from[n] = k;
        heap.push(next + Math.hypot(nc - bc, nr - br) * CELL * least, n);
      }
    }
  }
  if (cost[goal] >= 1e9) return null;
  const cells = [];
  for (let k = goal; k !== -1; k = from[k]) cells.push([MIN_X + (k % COLS) * CELL, MIN_Z + Math.floor(k / COLS) * CELL]);
  cells.reverse();
  cells[cells.length - 1] = [bx, bz];
  cells.unshift([ax, az]);
  const points = evenly(soften(cells), 4);
  let loud = 0;
  for (const p of points) loud += SURFACES[kindAt(p.x, p.z)].loud * 4;
  return { points, length: points[points.length - 1].at, loud: Math.round(loud), quick };
}
