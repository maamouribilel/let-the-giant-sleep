// Shadows the size of a giant. The shadow map near the player only reaches a stone's throw, so the
// long shadow of her nose across her cheek is worked out here: for each hour of the evening, march
// from every point of the land toward the sun and see whether a hill is in the way.
import * as THREE from 'three';
import { air } from '../render/dress.js';
import { clamp } from '../util/math.js';
import land, { GRID, gridBox, heightAtRest } from './land.js';
import { HOURS } from './evening.js';

const STEP = 5;
const REACH = 620;
const { cols, rows, cell, minX, minZ } = GRID;

/** Red: the current hour's sunlight. Green: the next hour's. Blue: how much open sky a point sees. */
const texels = new Uint8Array(cols * rows * 4).fill(255);
const texture = new THREE.DataTexture(texels, cols, rows);
texture.minFilter = THREE.LinearFilter;
texture.magFilter = THREE.LinearFilter;

function sunlightAt(k, x, z, dir) {
  let y = land.heights[k] + 0.6;
  const flat = Math.hypot(dir.x, dir.z);
  const sx = (dir.x / flat) * STEP;
  const sz = (dir.z / flat) * STEP;
  const rise = (dir.y / flat) * STEP;
  let light = 1;
  let px = x;
  let pz = z;
  for (let d = STEP; d < REACH && y < summit; d += STEP) {
    px += sx;
    pz += sz;
    y += rise;
    if (px < minX || pz < minZ || px > -minX || pz > -minZ) break;
    const c = Math.round((px - minX) / cell);
    const r = Math.round((pz - minZ) / cell);
    const clear = (y - land.heights[r * cols + c]) / (d * 0.045 + 1.2);
    if (clear < light) {
      light = clear;
      if (light <= -1) return 0;
    }
  }
  return clamp(light * 0.5 + 0.5, 0, 1);
}

function openSkyAt(k, x, z) {
  const y = land.heights[k];
  let shut = 0;
  for (let i = 0; i < 8; i += 1) {
    const ax = Math.cos((i * Math.PI) / 4);
    const az = Math.sin((i * Math.PI) / 4);
    let steepest = 0;
    for (const d of [7, 18, 42]) steepest = Math.max(steepest, (heightAtRest(x + ax * d, z + az * d) - y) / d);
    shut += Math.min(1.2, steepest);
  }
  return clamp(1 - shut / 7, 0, 1);
}

function bakeRows(channel, dir, from, to, left = 0, right = cols) {
  for (let r = from; r < to; r += 1) {
    for (let c = left; c < right; c += 1) {
      const k = r * cols + c;
      texels[k * 4 + channel] = sunlightAt(k, minX + c * cell, minZ + r * cell, dir) * 255;
    }
  }
}

/** Patches of land that have changed and wait for new light: { c0, c1, r, r1 }, `r` the next row to do. */
const waiting = [];
/** How far a hill as high as her arm throws its shadow when the light is low. */
const THROW = 190;
/** Milliseconds a frame may spend on it. */
const ALLOWANCE = 5;

/** Part of the land has changed: its light, and the shadows round about, are worked out again over the next second or so. */
export function reshade(box) {
  const [c0, r0, c1, r1] = gridBox([box[0] - THROW, box[1] - THROW, box[2] + THROW, box[3] + THROW]);
  waiting.push({ c0, c1: c1 + 1, r: r0, r1: r1 + 1 });
}

function bakePatches(allowance) {
  const until = performance.now() + allowance;
  while (waiting.length > 0) {
    const patch = waiting[0];
    bakeRows(0, HOURS[state.hour].light, patch.r, patch.r + 1, patch.c0, patch.c1);
    bakeRows(1, HOURS[state.hour + 1].light, patch.r, patch.r + 1, patch.c0, patch.c1);
    for (let c = patch.c0; c < patch.c1; c += 1) texels[(patch.r * cols + c) * 4 + 2] = openSkyAt(patch.r * cols + c, minX + c * cell, minZ + patch.r * cell) * 255;
    patch.r += 1;
    if (patch.r >= patch.r1) waiting.shift();
    if (performance.now() > until) return waiting.length === 0;
  }
  return true;
}

/** Work out everything that waits, now: for a page that has only just opened. */
export function finishShading() {
  if (waiting.length === 0) return;
  bakePatches(1e9);
  texture.needsUpdate = true;
}

const state = { hour: 0, nextRow: rows };
/** The top of the land: a ray of light that has climbed past it is home free. */
let summit = 0;

/** Work out the light for one hour and the hour after it, before the first frame is shown. */
export async function bakeFarShadows(hour, onProgress) {
  state.hour = Math.min(hour, HOURS.length - 2);
  summit = land.heights.reduce((top, h) => Math.max(top, h), 0);
  for (let r = 0; r < rows; r += 20) {
    const end = Math.min(rows, r + 20);
    bakeRows(0, HOURS[state.hour].light, r, end);
    bakeRows(1, HOURS[state.hour + 1].light, r, end);
    for (let row = r; row < end; row += 1) for (let c = 0; c < cols; c += 1) texels[(row * cols + c) * 4 + 2] = openSkyAt(row * cols + c, minX + c * cell, minZ + row * cell) * 255;
    onProgress(end / rows);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  state.nextRow = rows;
  texture.needsUpdate = true;
  air.uSunMap.value = texture;
}

/** Follow the evening: when an hour has fully passed, its light is retired and the next is worked out a few rows a frame. */
export function followEvening(position) {
  const last = HOURS.length - 2;
  if (position >= state.hour + 1 && state.hour < last && state.nextRow >= rows) {
    for (let k = 0; k < cols * rows; k += 1) texels[k * 4] = texels[k * 4 + 1];
    state.hour += 1;
    state.nextRow = 0;
    texture.needsUpdate = true;
  }
  if (state.nextRow < rows) {
    bakeRows(1, HOURS[state.hour + 1].light, state.nextRow, Math.min(rows, state.nextRow + 5));
    state.nextRow += 5;
    if (state.nextRow >= rows) texture.needsUpdate = true;
    air.uSunBlend.value = 0;
    return;
  }
  if (waiting.length > 0 && bakePatches(ALLOWANCE)) texture.needsUpdate = true;
  air.uSunBlend.value = clamp(position - state.hour, 0, 1);
}
