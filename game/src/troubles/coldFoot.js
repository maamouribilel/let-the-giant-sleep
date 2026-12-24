// Trouble three: the quilt has slipped and one foot is out in the cold. Hook the hem to the bed and
// haul it east over the toes. Pedals alone hardly shift it; a full sail on a breath out does.
import * as THREE from 'three';
import { COLD_FOOT } from '../giant/anatomy.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, cone, piece, ring, stitch } from '../render/shapes.js';
import { clamp, damp, lerp } from '../util/math.js';
import { heightAt } from '../world/land.js';
import { preparePlanner } from '../route/planner.js';

const START_X = 512;
const END_X = 672;
const HEM_Z = 164;
const SLACK = 7;

export function createColdFoot(game) {
  const material = cloth({ vertexColors: true }, { still: true });
  const shadow = shadowCloth({ still: true });
  const hook = new THREE.Mesh(stitch([
    piece(ring(0.9, 0.14, 7, 18), '#dba846', { at: [0, 1.5, 0] }), bar([0, 0, 0], [0, 0.7, 0], 0.14, '#dba846'),
    piece(cone(0.5, 1.6, 8), '#d4504a', { at: [0, 0.2, -0.9], turn: [-1.2, 0, 0] }), piece(cone(0.5, 1.6, 8), '#d4504a', { at: [0, 0.2, 0.9], turn: [1.2, 0, 0] }), piece(ball(0.4, 1), '#efe6d6', { at: [0, 0.35, 0] }),
  ]), material);
  hook.scale.setScalar(1.5);
  hook.castShadow = true;
  hook.customDepthMaterial = shadow;
  const rope = new THREE.Mesh(stitch([bar([0, 0, 0], [0, 0, 1], 0.09, '#efe0bf', 6)]), material);
  rope.frustumCulled = false;
  game.world.scene.add(hook, rope);

  let pulled = 0;
  let hooked = false;
  let shown = 0;
  const settled = () => game.night.settled.has('foot');
  const hemX = () => lerp(START_X, END_X, pulled);

  return {
    id: 'foot',
    title: 'The Cold Foot',
    pitch: 'Her quilt has slipped, and there is a draught on her toes.',
    home: { x: COLD_FOOT.x, z: COLD_FOOT.z },
    icon: 'foot',
    get hooked() { return hooked; },

    task() {
      if (!hooked) return { step: 'Hook the slipped hem of the quilt to the sail-bed', goal: { x: hemX(), z: HEM_Z, name: 'the slipped hem' } };
      return { step: 'Haul the quilt east, over her toes. Use the sail!', goal: { x: END_X + 22, z: HEM_Z, name: 'past the toes', straight: true }, gauge: { label: 'Covered', value: pulled } };
    },

    * offers() {
      if (!hooked) {
        yield { x: hemX(), z: HEM_Z, r: 11, from: 'bed', label: 'Hook the quilt to the bed', act: () => {
          hooked = true;
          game.sound.play('clank');
          game.say('Mitten', 'She is heavy! Wait for the breath out, then sail for the foot of the bed.');
        } };
      }
    },

    step(dt, time) {
      const { bed } = game;
      if (hooked && !settled()) {
        const reach = bed.x - SLACK - START_X;
        const drag = clamp(reach / (END_X - START_X), 0, 1);
        bed.towing = 0.95;
        if (drag > pulled) {
          pulled = drag;
          if (Math.random() < dt * 6) game.motes.burst(hemX(), heightAt(hemX(), HEM_Z) + 1, HEM_Z + (Math.random() - 0.5) * 40, '#eaf4ff', 3, 2.2);
        }
        // Run on ahead or off to the side and the rope brings you up short.
        const dx = bed.x - hemX();
        const dz = bed.z - HEM_Z;
        const far = Math.hypot(dx, dz);
        if (far > 30 || game.mode === 'thrown') {
          hooked = false;
          game.say('', 'The hook has slipped off. Go back for the hem.');
        }
        if (pulled >= 0.995) {
          hooked = false;
          bed.towing = 0;
          game.settle('foot', 'All ten toes, tucked in. A shiver runs up the leg and is gone.');
          preparePlanner();
        }
      }
      if (!hooked) bed.towing = 0;
      shown = damp(shown, settled() ? 1.05 : pulled, 5, dt);
      game.world.coverFoot(Math.min(1, shown));

      const x = lerp(START_X, END_X, Math.min(1, shown));
      hook.visible = !settled();
      hook.position.set(x, heightAt(x, HEM_Z) + 0.4 + Math.sin(time * 2) * 0.12, HEM_Z);
      rope.visible = hooked;
      if (hooked) {
        rope.position.copy(hook.position);
        rope.position.y += 1.6;
        const s = Math.sin(bed.heading);
        const c = Math.cos(bed.heading);
        const tail = new THREE.Vector3(bed.x - s * 1.8, bed.y + 1.1, bed.z - c * 1.8);
        rope.lookAt(tail);
        rope.scale.set(1, 1, rope.position.distanceTo(tail));
      }
    },
    save: () => ({ pulled }),
    load(saved) {
      pulled = saved?.pulled ?? 0;
      shown = settled() ? 1.05 : pulled;
    },
  };
}
