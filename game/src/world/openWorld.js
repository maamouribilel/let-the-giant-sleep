// The open world, whole: surveys the land, bakes the light, then puts up everything that stands on
// it. After that, one step() a frame keeps the sky, the breath and the plants together.
import * as THREE from 'three';
import breath from '../giant/herBreath.js';
import { air } from '../render/dress.js';
import land, { armUnderfoot, heightAt, heightAtRest, layArm, surveyLand } from './land.js';
import { HAND_RESTS } from '../giant/sevenHandRests.js';
import { createCotMobile } from './cotMobile.js';
import { createEvening } from './evening.js';
import { bakeFarShadows, finishShading, followEvening, reshade } from './farShadows.js';
import { createFlora } from './flora.js';
import { createGrass } from './grass.js';
import { paintUniforms, repaintGround } from './groundPaint.js';
import { BEDPOSTS, CLEARINGS, createLandmarks, POST_BALCONY } from './landmarks.js';
import { createPinwheels } from './pinwheels.js';
import { createSky } from './sky.js';
import { createTerrain } from './terrain.js';

/** Build the world as it stands at `hour`. `onProgress` hears 0 to 1 while it does. */
export async function buildOpenWorld(hour, onProgress) {
  const scene = new THREE.Scene();
  await surveyLand((p) => onProgress(p * 0.5));
  layArm(HAND_RESTS[0]);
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
    heightAt,
    heightAtRest,
    armUnderfoot,
    /** The four corners of the bed, with the height of the ground there and of the balcony round the lamp. */
    bedposts: BEDPOSTS.map((post) => ({ ...post, ground: heightAtRest(post.x, post.z), balcony: POST_BALCONY })),
    /** 0 to 1: the northern lights, for the end of the night. */
    aurora: 0,
    /** Lay her free arm somewhere else, or lift it off the land (null). Ground, plants, paint and light all follow. Returns the boxes that changed. */
    layArm(rest, atOnce = false) {
      const changed = layArm(rest);
      for (const box of changed) {
        terrain.reshape(box);
        flora.replant(box);
        reshade(box);
      }
      repaintGround(paint);
      grass.regrow();
      if (atOnce) finishShading();
      return changed;
    },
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
