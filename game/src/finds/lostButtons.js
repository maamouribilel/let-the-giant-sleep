// Twenty-four buttons she has lost over the years, all over herself. Pip sews them onto the bed, and
// every few of them make it better: a bigger sheet, hushed wheels, springs, and goose-down to glide on.
import * as THREE from 'three';
import { cloth, shadowCloth } from '../render/dress.js';
import { bar, lathe, piece, stitch, tube } from '../render/shapes.js';
import { heightAt } from '../world/land.js';

export const BUTTONS = [
  [64, 372], [178, 394], [66, 327], [-150, 352], [-226, 336], [-316, 150], [-300, 60], [-404, 26], [-438, -4], [-520, 0], [-603, 44], [-556, -136],
  [-704, 94], [-690, -226], [-420, 300], [-86, -98], [-206, -300], [138, -418], [205, -424], [246, 96], [420, 8], [352, 262], [600, 66], [690, -40],
];

/** What the bed gets, and at how many buttons. */
export const GEAR = [
  { at: 4, id: 'sheet', name: 'A bigger sheet', line: 'More sail, more speed.' },
  { at: 9, id: 'tyres', name: 'Felt tyres', line: 'The wheels make half the noise on her skin.' },
  { at: 15, id: 'springs', name: 'Mattress springs', line: 'Press Shift on the bed to jump.' },
  { at: 22, id: 'down', name: 'Goose-down', line: 'Keep the sheet up in the air and the bed glides.' },
];

const COLORS = ['#f2c14e', '#e4572e', '#4fb0ae', '#f3e9d2', '#8e6bbf', '#7bb661'];

function buttonModel(color) {
  const holes = [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]].flatMap(([x, y]) => [0.09, -0.09].map((z) => piece(tube(0.1, 0.1, 0.03, 8), '#3a2a24', { at: [x, y, z], turn: [Math.PI / 2, 0, 0] })));
  const disc = lathe([[0, 0.08], [0.6, 0.08], [0.72, 0.16], [0.9, 0.16], [1, 0.06], [1, -0.06], [0.9, -0.16], [0.72, -0.16], [0.6, -0.08], [0, -0.08]], 28);
  return stitch([piece(disc, color, { turn: [Math.PI / 2, 0, 0] }), ...holes, bar([-0.2, -0.2, 0.1], [0.2, 0.2, 0.1], 0.035, '#fff7e6', 5), bar([-0.2, 0.2, 0.1], [0.2, -0.2, 0.1], 0.035, '#fff7e6', 5)]);
}

export function createLostButtons(game) {
  const material = cloth({ vertexColors: true }, { still: true, color: 'emissiveExtra += diffuseColor.rgb * mix(0.22, 0.75, uNight);' });
  const shadow = shadowCloth({ still: true });
  const items = BUTTONS.map(([x, z], i) => {
    const mesh = new THREE.Mesh(buttonModel(COLORS[i % COLORS.length]), material);
    mesh.castShadow = true;
    mesh.customDepthMaterial = shadow;
    mesh.scale.setScalar(1.05);
    game.world.scene.add(mesh);
    return { id: i, x, z, mesh, gone: 0 };
  });

  const fitGear = () => {
    const n = game.night.buttons.size;
    for (const g of GEAR) game.bed.gear[g.id] = n >= g.at;
    game.stir.hush = game.bed.gear.tyres ? 0.55 : 1;
    game.bed.trim();
  };

  return {
    items,
    /** Shown on the map once the lamp over that quarter is lit, or someone has told you of it. */
    known(item) {
      const lamp = `${item.z > 0 ? 'south' : 'north'}${item.x > 0 ? 'East' : 'West'}`;
      return !game.night.buttons.has(item.id) && (Boolean(game.night.lamps[lamp]) || game.night.tips.has(item.id));
    },
    step(dt, time) {
      const { at, night } = game;
      for (const item of items) {
        if (night.buttons.has(item.id) && item.gone === 0) {
          item.mesh.visible = false;
          continue;
        }
        const y = heightAt(item.x, item.z) + 1.7 + Math.sin(time * 1.7 + item.id) * 0.16;
        if (item.gone > 0) {
          item.gone += dt;
          item.mesh.position.set(at.x, at.y + 2.6 + item.gone * 1.6, at.z);
          item.mesh.rotation.y += dt * 14;
          item.mesh.scale.setScalar(Math.max(0.01, 1.05 * (1 - item.gone * 1.1)));
          if (item.gone > 0.85) {
            item.gone = 0;
            item.mesh.visible = false;
          }
          continue;
        }
        item.mesh.visible = Math.hypot(item.x - at.x, item.z - at.z) < 420;
        item.mesh.position.set(item.x, y, item.z);
        item.mesh.rotation.y = time * 1.5 + item.id;
        const reach = game.mode === 'foot' ? 2.4 : 3.8;
        if (Math.hypot(item.x - at.x, item.z - at.z) < reach && Math.abs(at.y + 1 - y) < 5) {
          night.buttons.add(item.id);
          item.gone = 0.001;
          game.sound.play('button', { step: night.buttons.size });
          game.motes.burst(item.x, y, item.z, '#ffe9a8', 18, 4);
          const before = { ...game.bed.gear };
          fitGear();
          const won = GEAR.find((g) => game.bed.gear[g.id] && !before[g.id]);
          if (won) game.hud.banner(won.name, won.line, 'gear');
          else game.hud.toast(`Lost button ${night.buttons.size} of ${items.length}`, 'button');
          game.autosave();
        }
      }
    },
    load: fitGear,
  };
}
