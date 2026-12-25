// How a lost button looks: a big round one with four holes and a cross of thread, glowing a little at dusk.
import * as THREE from 'three';
import { cloth, shadowCloth } from '../render/dress.js';
import { bar, lathe, piece, stitch, tube } from '../render/shapes.js';

const COLORS = ['#f2c14e', '#e4572e', '#4fb0ae', '#f3e9d2', '#8e6bbf', '#7bb661'];

function buttonModel(color) {
  const holes = [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]].flatMap(([x, y]) => [0.09, -0.09].map((z) => piece(tube(0.1, 0.1, 0.03, 8), '#3a2a24', { at: [x, y, z], turn: [Math.PI / 2, 0, 0] })));
  const disc = lathe([[0, 0.08], [0.6, 0.08], [0.72, 0.16], [0.9, 0.16], [1, 0.06], [1, -0.06], [0.9, -0.16], [0.72, -0.16], [0.6, -0.08], [0, -0.08]], 28);
  return stitch([piece(disc, color, { turn: [Math.PI / 2, 0, 0] }), ...holes, bar([-0.2, -0.2, 0.1], [0.2, 0.2, 0.1], 0.035, '#fff7e6', 5), bar([-0.2, 0.2, 0.1], [0.2, -0.2, 0.1], 0.035, '#fff7e6', 5)]);
}

/** Something that makes buttons for a scene: call it with a number for the next color. */
export function buttonMaker(scene) {
  const material = cloth({ vertexColors: true }, { still: true, color: 'emissiveExtra += diffuseColor.rgb * mix(0.22, 0.75, uNight);' });
  const shadow = shadowCloth({ still: true });
  return (i) => {
    const mesh = new THREE.Mesh(buttonModel(COLORS[i % COLORS.length]), material);
    mesh.castShadow = true;
    mesh.customDepthMaterial = shadow;
    mesh.scale.setScalar(1.05);
    scene.add(mesh);
    return mesh;
  };
}
