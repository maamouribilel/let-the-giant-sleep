// Trouble two: a dandelion has gone to seed under her nose. Shake it three times, but only while she
// breathes out, so the seeds blow clear. Shake it on the way in and she sneezes, with you aboard.
import * as THREE from 'three';
import breath, { sigh } from '../giant/breath.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, box, piece, stitch } from '../render/shapes.js';
import { damp } from '../util/math.js';
import { heightAt } from '../world/land.js';

const STEM = { x: -487, z: 8 };
const HEIGHT = 7.2;
const PUFF = 2.3;
/** Where a sneeze puts you down: soft quilt, short of the cold foot. */
const FAR_AWAY = { x: 452, z: 150 };

function seedHead() {
  const pieces = [];
  for (let i = 0; i < 90; i += 1) {
    const h = 1 - (i / 89) * 2;
    const r = Math.sqrt(1 - h * h);
    const a = i * 2.39996;
    const d = [Math.cos(a) * r, h, Math.sin(a) * r];
    pieces.push(bar([d[0] * 0.3, d[1] * 0.3, d[2] * 0.3], [d[0] * PUFF, d[1] * PUFF, d[2] * PUFF], 0.018, '#d9cbb0', 3), piece(ball(0.2, 0), '#ffffff', { at: [d[0] * PUFF, d[1] * PUFF, d[2] * PUFF], size: [1, 0.55, 1] }));
  }
  pieces.push(piece(ball(0.36, 1), '#8d7a4a'));
  return stitch(pieces);
}

export function createTickle(game) {
  const material = cloth({ vertexColors: true }, { still: true, backlit: 1.2 });
  const shadow = shadowCloth({ still: true });
  const root = new THREE.Group();
  const stalk = new THREE.Group();
  const stem = new THREE.Mesh(stitch([bar([0, -1, 0], [0, HEIGHT, 0], 0.13, '#7fa04a'), piece(box(0.5, 0.06, 2.6), '#5f8a3a', { at: [0, 0.5, 1.2], turn: [-0.5, 0, 0] }), piece(box(0.5, 0.06, 2.2), '#5f8a3a', { at: [0.5, 0.4, -1], turn: [0.5, 0.4, 0] }), piece(box(0.4, 0.06, 2), '#6b9440', { at: [-1, 0.4, 0], turn: [0, Math.PI / 2, -0.4] })]), material);
  const puff = new THREE.Mesh(seedHead(), material);
  puff.position.y = HEIGHT + 0.4;
  for (const mesh of [stem, puff]) {
    mesh.castShadow = true;
    mesh.customDepthMaterial = shadow;
    stalk.add(mesh);
  }
  root.add(stalk);
  game.world.scene.add(root);

  let shakes = 0;
  let wobble = 0;
  let sneezing = 0;
  let wake = false;
  const settled = () => game.night.settled.has('tickle');

  return {
    id: 'tickle',
    title: 'The Tickle',
    pitch: 'A dandelion has gone to seed, right under her nose.',
    home: { x: STEM.x, z: STEM.z },
    icon: 'dandelion',

    task() {
      return { step: 'Shake the dandelion while she breathes OUT', goal: { x: STEM.x, z: STEM.z, name: 'the dandelion', onFoot: true }, count: { have: shakes, of: 3 } };
    },

    * offers() {
      if (sneezing > 0) return;
      const out = breath.phase === 'out' && breath.untilTurn > 0.25;
      yield { x: STEM.x, z: STEM.z, r: 6, from: 'foot', label: out ? 'Shake it now, she is breathing out' : 'Wait... she is breathing in', act: () => {
        wobble = 1;
        game.sound.play('rustle');
        const y = heightAt(STEM.x, STEM.z) + HEIGHT;
        if (!out) {
          game.say('', 'The seeds go straight up her nose. Uh oh.');
          sneezing = 0.01;
          wake = true;
          return;
        }
        shakes += 1;
        game.motes.burst(STEM.x, y, STEM.z, '#ffffff', 46, 5, 1);
        if (shakes >= 3) {
          sneezing = 0.01;
          wake = false;
          game.say('', 'The last seed goes the wrong way. Hold on to your hat.');
        }
      } };
    },

    step(dt, time) {
      root.position.set(STEM.x, heightAt(STEM.x, STEM.z), STEM.z);
      wobble = damp(wobble, 0, 2.4, dt);
      stalk.rotation.set(Math.sin(time * 1.3) * 0.04 + Math.sin(time * 19) * 0.22 * wobble, 0, -breath.flow * 0.2 + Math.cos(time * 17) * 0.22 * wobble);
      const size = settled() ? 0.001 : 1 - shakes * 0.26;
      puff.scale.setScalar(damp(puff.scale.x, size, 6, dt));
      if (sneezing === 0) return;
      const before = sneezing;
      sneezing += dt;
      if (before < 0.6 && sneezing >= 0.6) game.sound.play('gasp');
      if (before < 2 && sneezing >= 2) {
        game.sound.play('sneeze');
        sigh(1.6);
        game.chase.shake = 1.3;
        game.motes.burst(STEM.x + 4, heightAt(STEM.x, STEM.z) + 4, STEM.z, '#ffffff', 90, 16, 1);
        const landing = wake ? { x: 60, z: 230 } : FAR_AWAY;
        game.throwTo(landing.x, landing.z, wake ? 5 : 7.2, wake ? 95 : 150);
        if (wake) game.stir.jolt(26);
        else game.settle('tickle', 'A-CHOO! That was the last of it. She rubs her nose, and sinks a little deeper.');
        sneezing = 0;
        if (wake) game.say('', 'She sneezed. Only shake it while she breathes OUT.');
      }
    },
    save: () => ({ shakes: Math.min(shakes, 2) }),
    load(saved) { shakes = saved?.shakes ?? 0; },
  };
}
