// The route planner. Any two points on her have two ways between them: a quiet way, which keeps to
// felt and soft ground, and a quick way, which does not care who it wakes. Both come from one A*
// search over a coarse grid of the land; only the price of a metre differs.
import { BED } from '../giant/anatomy.js';
import { clamp, roundedBoxDistance } from '../util/math.js';
import { heightAtRest, kindAt, SURFACES, FELT } from '../world/land.js';
import { trunksNear } from '../world/flora.js';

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
const open = new Uint8Array(COLS * ROWS);
/** For each cell and step, the steepest short climb along that step. The grid is coarse; banks are not. */
const climbs = new Float32Array(COLS * ROWS * STEPS.length);
const TREAD = 2.7;

function steepestClimb(x, z, step) {
  const pieces = Math.ceil(step.length / TREAD);
  const dx = (step.c * CELL) / pieces;
  const dz = (step.r * CELL) / pieces;
  const run = step.length / pieces;
  let worst = 0;
  let below = heightAtRest(x, z);
  for (let i = 1; i <= pieces; i += 1) {
    const above = heightAtRest(x + dx * i, z + dz * i);
    worst = Math.max(worst, (above - below) / run);
    below = above;
  }
  return worst;
}

/** Read the land once it has been surveyed (and again when the cold foot has been covered). */
export function preparePlanner() {
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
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
      if (open[k]) for (let s = 0; s < STEPS.length; s += 1) climbs[k * STEPS.length + s] = steepestClimb(x, z, STEPS[s]);
    }
  }
}

/** Price of one metre for each way of going. */
function price(k, quick) {
  if (felt[k]) return quick ? 0.86 : 0.42;
  const soft = 1 / pace[k] + (crowded[k] ? 1.6 : 0);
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

/** Pim can climb what the bed cannot: the last stretch to somewhere you must walk to may be this long, and steep. */
const SCRAMBLE = 80;

/** The way from one point to another: { points: [{ x, z, at }], length, loud } or null. `loud` is metres of it she would feel. */
export function planRoute(ax, az, bx, bz, quick, onFoot = false) {
  const [ac, ar] = cellOf(ax, az);
  const [bc, br] = cellOf(bx, bz);
  const start = ar * COLS + ac;
  const goal = br * COLS + bc;
  cost.fill(1e9);
  done.fill(0);
  cost[start] = 0;
  from[start] = -1;
  const heap = createHeap();
  heap.push(0, start);
  const least = quick ? 0.8 : 0.42;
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
      // Over 1.1 the bed is only just climbing, so a step like that is a last resort.
      const steep = Math.max(Math.abs(slope) * 0.8, climbs[k * STEPS.length + i]);
      const most = onFoot && Math.hypot(nc - bc, nr - br) * CELL < SCRAMBLE ? 1.6 : 1.1;
      const hill = (steep > 0.55 ? (steep - 0.55) * 6 : 0) + (steep > most ? 12 + (steep - most) * 40 : 0);
      const next = cost[k] + s.length * ((price(k, quick) + price(n, quick)) / 2 + hill + Math.max(0, slope) * (quick ? 1.3 : 0.7));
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
  cells[0] = [ax, az];
  cells[cells.length - 1] = [bx, bz];
  const points = evenly(soften(cells), 4);
  let loud = 0;
  for (const p of points) loud += SURFACES[kindAt(p.x, p.z)].loud * 4;
  return { points, length: points[points.length - 1].at, loud: Math.round(loud), quick };
}
