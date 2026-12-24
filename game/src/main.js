// First light: survey the land and look at it.
import * as THREE from 'three';
import breath, { stepBreath } from './giant/breath.js';
import { heightAt, surveyLand } from './world/land.js';
import { paintUniforms } from './world/groundPaint.js';
import { createTerrain } from './world/terrain.js';
import { createEvening } from './world/evening.js';
import { bakeFarShadows } from './world/farShadows.js';
import { createSky } from './world/sky.js';
import { CLEARINGS, createLandmarks } from './world/landmarks.js';
import { createFlora } from './world/flora.js';
import { createGrass } from './world/grass.js';
import { createLens } from './render/lens.js';
import { air } from './render/dress.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
const lens = createLens(renderer);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 4200);

function resize() {
  const ratio = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  lens.resize(Math.round(window.innerWidth * ratio), Math.round(window.innerHeight * ratio));
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

const t0 = performance.now();
await surveyLand(() => {});
const t1 = performance.now();
const evening = createEvening(scene);
const hour = Number(params.get('hour') ?? 0);
evening.settle(hour, true);
await bakeFarShadows(hour, () => {});
console.log(`survey ${Math.round(t1 - t0)} ms, light ${Math.round(performance.now() - t1)} ms`);
const paint = paintUniforms();
const landmarks = createLandmarks(scene);
const flora = createFlora(scene, CLEARINGS);
console.log(JSON.stringify(flora.count));
const grass = createGrass(scene, paint);
const terrain = createTerrain(scene, paint);
const sky = createSky(scene, evening);
resize();
window.addEventListener('resize', resize);

const [ex, ey, ez, tx, ty, tz] = (params.get('eye') ?? '100,60,440,-520,60,0').split(',').map(Number);
camera.position.set(ex, params.has('abs') ? ey : heightAt(ex, ez) + ey, ez);
camera.lookAt(tx, ty, tz);
window.__look = (x, y, z, lx, ly, lz, fov = 55) => {
  camera.position.set(x, y, z);
  camera.up.set(0, lx === x && lz === z ? 0 : 1, lx === x && lz === z ? -1 : 0);
  camera.lookAt(lx, ly, lz);
  camera.fov = fov;
  camera.updateProjectionMatrix();
};
let frames = 0;
function frame() {
  requestAnimationFrame(frame);
  stepBreath(1 / 60);
  air.uTime.value += 1 / 60;
  air.uFullness.value = breath.fullness;
  air.uFlow.value = breath.flow;
  evening.step(1 / 60, camera.position);
  terrain.step(camera);
  flora.step(camera);
  grass.step(camera.position);
  landmarks.step(1 / 60, {});
  sky.step(hour >= 5 ? 1 : 0);
  lens.render(scene, camera);
  frames += 1;
  if (frames === 3) window.__shotReady = true;
}
frame();
