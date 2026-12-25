// Trouble four: a ringing in her ear. Three alarm clocks have fallen down the Earwell and will not
// stop. Creep up on each and wind it down; run at one and it takes fright, rings and hops away.
import * as THREE from 'three';
import { EAR } from '../giant/anatomy.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, piece, ring, stitch, tube } from '../render/shapes.js';
import { clamp, damp } from '../util/math.js';
import { heightAt } from '../world/land.js';

const SPOTS = [[-9, -9], [11, 3], [-4, 12], [2, -15], [14, -8], [-14, 3]];
const COLORS = ['#d4504a', '#2f8f95', '#e3a93c'];

function clockModel(color) {
  return stitch([
    piece(tube(1.15, 1.15, 0.8, 24), color, { at: [0, 1.5, 0], turn: [Math.PI / 2, 0, 0], shade: 0.2 }),
    piece(tube(0.98, 0.98, 0.1, 24), '#fff7e6', { at: [0, 1.5, 0.4], turn: [Math.PI / 2, 0, 0] }),
    piece(ring(1.08, 0.1, 6, 26), '#dba846', { at: [0, 1.5, 0.42] }),
    bar([0, 1.5, 0.5], [0, 2.15, 0.5], 0.05, '#2b2430'), bar([0, 1.5, 0.5], [0.42, 1.25, 0.5], 0.06, '#2b2430'),
    ...[-1, 1].map((s) => piece(ball(0.5, 2), '#dba846', { at: [s * 0.62, 2.66, 0], size: [1, 0.72, 1], turn: [0, 0, -s * 0.5] })),
    bar([0, 2.5, 0], [0, 3.05, 0], 0.05, '#7f8a9a'), piece(ball(0.16, 1), '#7f8a9a', { at: [0, 3.05, 0] }),
    ...[-1, 1].map((s) => bar([s * 0.6, 0.7, 0], [s * 0.85, 0, 0.1], 0.11, '#dba846')),
  ]);
}

export function createRinging(game) {
  const material = cloth({ vertexColors: true }, { still: true });
  const shadow = shadowCloth({ still: true });
  const clocks = COLORS.map((color, i) => {
    const mesh = new THREE.Mesh(clockModel(color), material);
    mesh.castShadow = true;
    mesh.customDepthMaterial = shadow;
    game.world.scene.add(mesh);
    const [x, z] = SPOTS[i];
    return { mesh, x: EAR.x + x, z: EAR.z + z, spot: i, fromX: 0, fromZ: 0, hop: 1, down: false, fright: 0, winding: 0 };
  });
  const settled = () => game.night.settled.has('ringing');
  const left = () => clocks.filter((c) => !c.down);

  const startle = (clock) => {
    const taken = clocks.map((c) => c.spot);
    const free = SPOTS.map((_, i) => i).filter((i) => !taken.includes(i));
    // The free spot furthest from whoever frightened it.
    const away = (i) => Math.hypot(EAR.x + SPOTS[i][0] - game.pim.x, EAR.z + SPOTS[i][1] - game.pim.z);
    clock.spot = free.sort((a, b) => away(b) - away(a))[0];
    clock.fromX = clock.x;
    clock.fromZ = clock.z;
    clock.hop = 0;
    clock.fright = 1;
    clock.winding = 0;
    game.sound.play('alarm', clock);
    game.stir.jolt(9);
    if (!game.night.told.startle) {
      game.night.told.startle = true;
      game.say('', 'It heard you. Hold Shift to tiptoe right up to it.');
    }
  };

  return {
    id: 'ringing',
    title: 'The Ringing',
    pitch: 'Three alarm clocks have fallen down her ear.',
    home: { x: EAR.x, z: EAR.z },
    icon: 'clock',

    task() {
      const near = left().sort((a, b) => Math.hypot(a.x - game.pim.x, a.z - game.pim.z) - Math.hypot(b.x - game.pim.x, b.z - game.pim.z))[0];
      const inside = Math.hypot(EAR.x - game.pim.x, EAR.z - game.pim.z) < 34;
      return { step: inside ? 'Tiptoe (Shift) up to each clock and wind it down' : 'Three alarm clocks are ringing in the Earwell', goal: near && inside ? { x: near.x, z: near.z, name: 'a clock' } : { x: EAR.x + 26, z: EAR.z + 12, name: 'The Earwell' }, count: { have: 3 - left().length, of: 3 } };
    },

    * offers() {
      for (const clock of left()) {
        if (clock.hop < 1) continue;
        yield { x: clock.x, z: clock.z, r: 3.6, from: 'foot', label: 'Wind it down', act: () => {
          clock.down = true;
          clock.winding = 1;
          game.sound.play('wind', clock);
          game.motes.burst(clock.x, heightAt(clock.x, clock.z) + 2, clock.z, '#ffd27a', 14, 2.5);
          if (left().length === 0) game.settle('ringing', 'Tick. Tock. Tick... and then nothing at all. You can hear the pillow.');
          else game.say('', left().length === 1 ? 'One still ringing.' : 'Two still ringing.');
        } };
      }
    },

    step(dt, time) {
      const { pim } = game;
      const speed = Math.hypot(pim.vx, pim.vz);
      for (const clock of clocks) {
        clock.hop = clamp(clock.hop + dt / 0.75, 0, 1);
        const tx = EAR.x + SPOTS[clock.spot][0];
        const tz = EAR.z + SPOTS[clock.spot][1];
        if (clock.fromX !== 0) {
          clock.x = clock.fromX + (tx - clock.fromX) * clock.hop;
          clock.z = clock.fromZ + (tz - clock.fromZ) * clock.hop;
        }
        clock.fright = damp(clock.fright, 0, 0.8, dt);
        clock.winding = damp(clock.winding, 0, 1.2, dt);
        const quiet = clock.down || settled();
        const far = Math.hypot(clock.x - pim.x, clock.z - pim.z);
        if (!quiet && clock.hop >= 1 && far < 10.5 && ((game.mode === 'foot' && speed > 3.6 && pim.grounded) || (game.mode === 'bed' && Math.abs(game.bed.speed) > 2))) startle(clock);
        // Ringing comes in bursts, each clock on its own time.
        const burst = !quiet && ((time * 0.5 + clock.spot * 0.37) % 1 < 0.45 || clock.fright > 0.25);
        if (burst && far < 120 && Math.floor(time * 11) !== Math.floor((time - dt) * 11)) game.sound.play('ring', clock);
        const rattle = burst ? Math.sin(time * 70) * 0.09 : 0;
        clock.mesh.position.set(clock.x, heightAt(clock.x, clock.z) + Math.sin(clock.hop * Math.PI) * 5 + (burst ? Math.abs(Math.sin(time * 24)) * 0.16 : 0), clock.z);
        clock.mesh.rotation.set(quiet ? -0.35 : 0, Math.atan2(pim.x - clock.x, pim.z - clock.z), rattle);
        clock.mesh.scale.setScalar(1.12);
      }
    },
    save: () => ({ down: clocks.map((c) => c.down) }),
    load(saved) { saved?.down?.forEach((d, i) => { clocks[i].down = d; }); },
  };
}
