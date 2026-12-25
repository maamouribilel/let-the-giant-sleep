// Trouble one: she has not had her warm milk. Load a churn at Elbow Dairy and bring it up to her
// lips without slopping it out: corners, bumps and hard stops all cost you some.
import * as THREE from 'three';
import breath from '../giant/herBreath.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { lathe, piece, ring, stitch, tube } from '../render/shapes.js';
import { clamp, damp } from '../util/math.js';
import { heightAt } from '../world/land.js';

const LOADING = { x: -250, z: 393 };
const LIPS = { x: -465, z: 37 };
const ENOUGH = 35;

export function createWarmMilk(game) {
  const churn = new THREE.Group();
  const can = new THREE.Mesh(stitch([
    piece(lathe([[0.42, 0], [0.46, 0.1], [0.46, 0.78], [0.28, 1.08], [0.28, 1.3], [0.36, 1.34], [0.36, 1.44], [0.3, 1.44]], 16), '#cdd6de', { shade: 0.3 }),
    piece(ring(0.47, 0.03, 5, 20), '#3f74ad', { at: [0, 0.66, 0], turn: [Math.PI / 2, 0, 0] }),
    piece(ring(0.12, 0.025, 5, 12), '#8f9aa6', { at: [0.42, 1.0, 0] }), piece(ring(0.12, 0.025, 5, 12), '#8f9aa6', { at: [-0.42, 1.0, 0] }),
  ]), cloth({ vertexColors: true, side: THREE.DoubleSide }, { still: true }));
  can.castShadow = true;
  can.customDepthMaterial = shadowCloth({ still: true });
  const top = new THREE.Mesh(stitch([piece(tube(0.29, 0.29, 0.04, 16), '#fffaf0')]), cloth({ vertexColors: true }, { still: true, color: 'emissiveExtra += vec3(0.1);' }));
  churn.add(can, top);
  churn.scale.setScalar(1.15);
  churn.visible = false;
  game.world.scene.add(churn);

  let level = 0;
  let slosh = 0;
  let pouring = 0;
  let lastAcross = 0;

  const spill = (amount) => {
    if (level <= 0 || pouring > 0) return;
    const before = level;
    level = Math.max(0, level - amount);
    slosh = Math.min(1, slosh + amount * 0.12);
    if (amount > 2.5) {
      game.sound.play('slosh');
      game.motes.burst(game.bed.x, game.bed.y + 1.8, game.bed.z, '#fffaf0', 10 + amount * 2, 3.4);
    }
    if (before >= ENOUGH && level < ENOUGH) game.say('', 'Too little left to be worth drinking. Back to the dairy for another churn.');
  };

  return {
    id: 'milk',
    title: 'Warm Milk',
    pitch: 'She went to bed without her cup of milk.',
    home: { x: -258, z: 404 },
    icon: 'milk',
    get carrying() { return level > 0; },

    task() {
      if (level >= ENOUGH) return { step: 'Carry the churn up to her lips. Gently!', goal: { ...LIPS, name: 'Lip Landing' }, gauge: { label: 'Milk', value: level / 100, warn: 0.5 } };
      return { step: 'Drive the sail-bed to Elbow Dairy for a churn', goal: { ...LOADING, name: 'Elbow Dairy' } };
    },

    * offers() {
      if (level < ENOUGH) {
        yield { ...LOADING, r: 10, from: 'bed', label: 'Load a churn of warm milk', act: () => {
          level = 100;
          game.sound.play('clank');
          game.say('Curd the Dairyman', 'There. Full to the brim, so mind the corners.');
        } };
      } else {
        yield { ...LIPS, r: 11, from: 'bed', label: 'Pour the milk', act: () => {
          pouring = 0.01;
          game.sound.play('pour');
        } };
      }
    },

    step(dt, time) {
      const { bed } = game;
      if (level > 0 && game.mode === 'bed' && pouring === 0) {
        const across = bed.steer * Math.abs(bed.speed);
        const swerve = Math.abs(across - lastAcross) / Math.max(dt, 0.001);
        lastAcross = damp(lastAcross, across, 5, dt);
        const hard = Math.max(0, Math.abs(across) - 13) * 0.12 + Math.max(0, swerve - 260) * 0.008;
        if (hard > 0) spill(hard * dt * 6);
        slosh = damp(slosh, clamp(Math.abs(across) / 22, 0, 1), 2, dt);
      }
      if (pouring > 0) {
        pouring += dt;
        if (Math.floor(pouring * 14) !== Math.floor((pouring - dt) * 14)) game.motes.burst(-474, heightAt(-474, 8) + 1.5, 6, '#fffaf0', 2, 1.4);
        if (pouring > 2.4) {
          pouring = 0;
          level = 0;
          game.settle('milk', 'A little sip, a little swallow. She smiles without waking.');
        }
      }
      churn.visible = level > 0;
      if (churn.visible) {
        bed.model.hull.updateWorldMatrix(true, false);
        churn.position.set(0, 0.98, 0.62).applyMatrix4(bed.model.hull.matrixWorld);
        bed.model.hull.getWorldQuaternion(churn.quaternion);
        churn.rotateX(Math.sin(time * 9) * 0.05 * slosh + (pouring > 0 ? Math.min(1, pouring) * 1.2 : 0));
        churn.rotateZ(Math.sin(time * 11) * 0.05 * slosh);
        top.position.y = 0.45 + 0.92 * (level / 100);
      }
    },

    bump(events) {
      if (events.landed > 3) spill((events.landed - 3) * 2.6);
      if (events.crashed) spill(8 + events.crashed * 0.9);
      if (events.jolt > 0.16) spill((events.jolt - 0.16) * 9);
    },
    /** `much` is 1 for a good jolt: her hand coming down close by. */
    shaken(much) { spill(30 * much); },
    get breathing() { return breath.phase; },
    save: () => ({ level }),
    load(saved) { level = saved?.level ?? 0; },
  };
}
