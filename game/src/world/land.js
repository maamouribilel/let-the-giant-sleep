// The land as the rest of the game asks about it: how high, how steep, what is underfoot. The body
// from giant/anatomy.js is sampled once onto a grid at start-up; everything after that is a lookup.
// Her free arm is a layer of its own: lay it somewhere else, and that much of the land is new.
import { shapeLand, NAVEL } from '../giant/anatomy.js';
import { chestLift } from '../giant/herBreath.js';
import { armAsLand } from '../giant/armAsLand.js';
import { clamp, smoothMax, smoothstep } from '../util/math.js';
import { layRoads } from './roads.js';

export const GRID = { cell: 2.5, cols: 721, rows: 481, minX: -900, minZ: -600 };

/**
 * What is underfoot. `loud` is how much she feels it (0 none, 1 bare skin), `pace` how fast it lets a
 * wheel run, `grip` how well one holds, `bounce` how much of a landing it gives back.
 */
export const SURFACES = [
  { name: 'meadow', label: 'Meadow', loud: 0, pace: 0.84, grip: 1, bounce: 0 },
  { name: 'quilt', label: 'Quilt', loud: 0, pace: 0.96, grip: 1, bounce: 0.15 },
  { name: 'skin', label: 'Bare skin', loud: 1, pace: 1.14, grip: 0.95, bounce: 0.05 },
  { name: 'hair', label: 'Hair', loud: 0.12, pace: 0.62, grip: 1, bounce: 0.1 },
  { name: 'pillow', label: 'Pillow', loud: 0, pace: 0.74, grip: 0.9, bounce: 0.55 },
  { name: 'felt', label: 'Felt road', loud: 0, pace: 1.1, grip: 1.1, bounce: 0 },
  { name: 'cold', label: 'Cold skin', loud: 0.7, pace: 1.05, grip: 0.38, bounce: 0 },
  { name: 'shirt', label: 'Nightshirt', loud: 0.4, pace: 1.04, grip: 1, bounce: 0.1 },
  { name: 'plush', label: 'Plush', loud: 0, pace: 0.7, grip: 1, bounce: 0.7 },
];
export const [MEADOW, QUILT, SKIN, HAIR, PILLOW, FELT, COLD, SHIRT, PLUSH] = SURFACES.keys();

const count = GRID.cols * GRID.rows;
const heights = new Float32Array(count);
const kinds = new Uint8Array(count);
/** Surface shares for the shaders, four to a texel: quilt, skin, hair, pillow / felt, sheet, slipped, blush / shirt, lash. */
const sharesA = new Uint8Array(count * 4);
const sharesB = new Uint8Array(count * 4);
const sharesC = new Uint8Array(count * 4);

const land = { heights, kinds, sharesA, sharesB, sharesC, tarnLevel: 0, footCovered: false };
export default land;

/** The same, with her free arm in the air: what lies under it. */
const bare = {};

function classify(p) {
  if (p.plush > 0.5) return PLUSH;
  if (p.slipped > 0.5) return COLD;
  if (p.hair > 0.5) return HAIR;
  if (p.quilt > 0.5) return QUILT;
  if (p.shirt > 0.5) return SHIRT;
  if (p.skin > 0.5) return SKIN;
  return p.pillow > 0.5 ? PILLOW : MEADOW;
}

/** Sample the whole body onto the grid, a few rows at a time so the page can show it happening. */
export async function surveyLand(onProgress) {
  const { cell, cols, rows, minX, minZ } = GRID;
  const p = {};
  const felt = new Float32Array(count);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = r * cols + c;
      shapeLand(minX + c * cell, minZ + r * cell, p);
      heights[k] = p.height;
      const a = k * 4;
      sharesA[a] = p.quilt * 255;
      sharesA[a + 1] = p.skin * 255;
      sharesA[a + 2] = p.hair * 255;
      sharesA[a + 3] = p.pillow * 255;
      sharesB[a + 1] = p.sheet * 255;
      sharesB[a + 2] = p.slipped * 255;
      sharesB[a + 3] = p.blush * 255;
      sharesC[a] = p.shirt * 255;
      sharesC[a + 1] = p.lash * 255;
      sharesC[a + 2] = p.plush * 255;
      kinds[k] = classify(p);
    }
    if (r % 24 === 23) {
      onProgress(r / rows);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  layRoads(GRID, heights, felt);
  for (let k = 0; k < count; k += 1) {
    sharesB[k * 4] = felt[k] * 255;
    if (felt[k] > 0.5) kinds[k] = FELT;
  }
  land.tarnLevel = heightAtRest(NAVEL.x, NAVEL.z) + 8.5;
  Object.assign(bare, { heights: heights.slice(), kinds: kinds.slice(), sharesA: sharesA.slice(), sharesB: sharesB.slice(), sharesC: sharesC.slice() });
}

let laid = null;

/** Rows and columns of the grid a box on the plan covers: [c0, r0, c1, r1], the last ones included. */
export function gridBox([x0, z0, x1, z1]) {
  const { cell, cols, rows, minX, minZ } = GRID;
  return [Math.max(0, Math.floor((x0 - minX) / cell)), Math.max(0, Math.floor((z0 - minZ) / cell)), Math.min(cols - 1, Math.ceil((x1 - minX) / cell)), Math.min(rows - 1, Math.ceil((z1 - minZ) / cell))];
}

/**
 * Lay her free arm at one of its rests, or lift it off the land altogether (null). Whatever it was lying
 * on comes back into the light. Returns the boxes that changed, as [x0, z0, x1, z1] on the plan.
 */
export function layArm(rest) {
  const { cell, cols, minX, minZ } = GRID;
  const changed = [];
  if (laid) {
    const [c0, r0, c1, r1] = gridBox(laid);
    for (let r = r0; r <= r1; r += 1) {
      const from = r * cols + c0;
      const to = r * cols + c1 + 1;
      heights.set(bare.heights.subarray(from, to), from);
      kinds.set(bare.kinds.subarray(from, to), from);
      for (const key of ['sharesA', 'sharesB', 'sharesC']) land[key].set(bare[key].subarray(from * 4, to * 4), from * 4);
    }
    changed.push(laid);
    laid = null;
  }
  if (!rest) return changed;
  const arm = armAsLand(rest, bareHeightAt);
  const [c0, r0, c1, r1] = gridBox(arm.box);
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      const k = r * cols + c;
      const [height, sleeve] = arm.at(minX + c * cell, minZ + r * cell);
      const shown = smoothstep(-1.5, 1.5, height - heights[k]);
      const sleeved = sleeve * shown;
      heights[k] = smoothMax(heights[k], height + sleeved * 2, 6);
      if (shown === 0) continue;
      const a = k * 4;
      for (const i of [a, a + 2, a + 3]) sharesA[i] *= 1 - shown;
      sharesA[a + 1] = Math.max(sharesA[a + 1], shown * 255);
      for (let i = a; i < a + 4; i += 1) sharesB[i] *= 1 - shown;
      sharesC[a] = Math.max(sharesC[a], sleeved * 255);
      sharesC[a + 1] *= 1 - shown;
      if (shown > 0.5) kinds[k] = sleeved > 0.5 ? SHIRT : SKIN;
    }
  }
  laid = arm.box;
  changed.push(laid);
  return changed;
}

const bareHeightAt = (x, z) => heightIn(bare.heights, x, z);
/** How much of her free arm is between your feet and what it lies on, in metres. */
export const armUnderfoot = (x, z) => heightAtRest(x, z) - bareHeightAt(x, z);

/** Height with her lungs empty: the shape the meshes and the map are built from. */
export const heightAtRest = (x, z) => heightIn(heights, x, z);

function heightIn(heights, x, z) {
  const gx = clamp((x - GRID.minX) / GRID.cell, 0, GRID.cols - 1.001);
  const gz = clamp((z - GRID.minZ) / GRID.cell, 0, GRID.rows - 1.001);
  const c = Math.floor(gx);
  const r = Math.floor(gz);
  const fx = gx - c;
  const fz = gz - r;
  const k = r * GRID.cols + c;
  const near = heights[k] + (heights[k + 1] - heights[k]) * fx;
  const far = heights[k + GRID.cols] + (heights[k + GRID.cols + 1] - heights[k + GRID.cols]) * fx;
  return near + (far - near) * fz;
}

/** Height right now, breath included. */
export const heightAt = (x, z) => heightAtRest(x, z) + chestLift(x, z);

/** Downhill slope at a point, as [d height / dx, d height / dz], measured across `reach` metres. */
export function slopeAt(x, z, reach = 2.5) {
  return [
    (heightAtRest(x + reach, z) - heightAtRest(x - reach, z)) / (2 * reach),
    (heightAtRest(x, z + reach) - heightAtRest(x, z - reach)) / (2 * reach),
  ];
}

/** Whether her face rises close behind a point: signs put up there should keep low, and not be drawn across it. */
export const underHerFace = (x, z) => x < -430 && heightAtRest(x - 50, z) - heightAtRest(x, z) > 30;

/** The index into SURFACES of what is underfoot. The cold foot is quilt once it has been covered. */
export function kindAt(x, z) {
  const c = clamp(Math.round((x - GRID.minX) / GRID.cell), 0, GRID.cols - 1);
  const r = clamp(Math.round((z - GRID.minZ) / GRID.cell), 0, GRID.rows - 1);
  const kind = kinds[r * GRID.cols + c];
  return kind === COLD && land.footCovered ? QUILT : kind;
}

export const surfaceAt = (x, z) => SURFACES[kindAt(x, z)];
