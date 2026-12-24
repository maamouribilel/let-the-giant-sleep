// The open world, whole: surveys the land, bakes the light, then puts up everything that stands on
// it. After that, one step() a frame keeps the sky, the breath and the plants together.
import * as THREE from 'three';
import breath from '../giant/breath.js';
import { air } from '../render/dress.js';
import land, { surveyLand } from './land.js';
import { createCotMobile } from './cotMobile.js';
import { createEvening } from './evening.js';
import { bakeFarShadows, followEvening } from './farShadows.js';
import { createFlora } from './flora.js';
import { createGrass } from './grass.js';
import { paintUniforms } from './groundPaint.js';
import { CLEARINGS, createLandmarks } from './landmarks.js';
import { createPinwheels } from './pinwheels.js';
import { createSky } from './sky.js';
import { createTerrain } from './terrain.js';

/** Build the world as it stands at `hour`. `onProgress` hears 0 to 1 while it does. */
export async function buildOpenWorld(hour, onProgress) {
  const scene = new THREE.Scene();
  await surveyLand((p) => onProgress(p * 0.5));
  await bakeFarShadows(hour, (p) => onProgress(0.5 + p * 0.4));
  const evening = createEvening(scene);
  evening.settle(hour, true);
  const paint = paintUniforms();
  const landmarks = createLandmarks(scene);
  const mobile = createCotMobile(scene);
  const pinwheels = createPinwheels(scene);
  const flora = createFlora(scene, CLEARINGS);
  const grass = createGrass(scene, paint);
  const terrain = createTerrain(scene, paint);
  const sky = createSky(scene, evening);
  onProgress(1);

  const world = {
    scene,
    evening,
    /** 0 to 1: the northern lights, for the end of the night. */
    aurora: 0,
    /** Pull the quilt over the cold foot: 0 is bare, 1 is covered. */
    coverFoot(amount) {
      paint.uCover.value = amount;
      land.footCovered = amount >= 0.97;
    },
    /** `night` is the saved night: which lamps are lit, which troubles are settled, and whether it is done. */
    step(dt, { focus, camera, night }) {
      air.uTime.value += dt;
      air.uFullness.value = breath.fullness;
      air.uFlow.value = breath.flow * (1 + breath.gust * 0.5);
      evening.step(dt, focus);
      followEvening(evening.position);
      terrain.step(camera);
      flora.step(camera);
      grass.step(focus);
      landmarks.step(dt, night.lamps);
      mobile.step(dt, night.settled, night.done);
      pinwheels.step(dt);
      sky.step(world.aurora);
    },
  };
  return world;
}
