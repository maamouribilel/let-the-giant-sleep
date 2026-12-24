// Paper pinwheels along the felt roads, stuck in on pins as tall as a house. They face her mouth and
// turn with her breath, one way as it goes out and the other as it comes back, fastest when it blows
// hardest: the thing to look at when you are deciding whether to raise the sheet.
import * as THREE from 'three';
import { MOUTH } from '../giant/anatomy.js';
import { windAt } from '../giant/breath.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, piece, ring, stitch, tube } from '../render/shapes.js';
import { FELT, heightAtRest, kindAt, slopeAt } from './land.js';
import { ROADS } from './roads.js';

/** Metres of road from one pinwheel to the next, and how far off the felt each one stands. */
const APART = 104;
const ASIDE = 7.5;
const STALK = 7.4;
const PAPERS = [['#d4504a', '#fbeed6'], ['#2f8f95', '#fbeed6'], ['#e3a93c', '#c4553c'], ['#7d5a9c', '#f7ccc0']];

/** One folded blade: a flat half, and a half curled over to the middle. */
function blade(turn, light, dark) {
  const at = (angle, reach, z) => [Math.cos(turn + angle) * reach, Math.sin(turn + angle) * reach, z];
  const sheet = (corners, color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners.flat()), 3));
    g.computeVertexNormals();
    return piece(g, color);
  };
  const hub = [0, 0, 0.1];
  return [sheet([hub, at(0, 2.7, 0.1), at(0.78, 1.95, 0.02)], dark), sheet([hub, at(0.78, 1.95, 0.02), at(0.62, 0.98, 0.72)], light)];
}

function sites() {
  const found = [];
  for (const { curve } of ROADS) {
    let since = APART * 0.55;
    let side = 1;
    for (let i = 1; i < curve.length; i += 1) {
      const [ax, az] = curve[i - 1];
      const [bx, bz] = curve[i];
      const step = Math.hypot(bx - ax, bz - az);
      since += step;
      if (since < APART || step === 0) continue;
      const x = bx - ((bz - az) / step) * ASIDE * side;
      const z = bz + ((bx - ax) / step) * ASIDE * side;
      if (kindAt(x, z) === FELT || Math.hypot(...slopeAt(x, z)) > 0.6 || found.some((f) => Math.hypot(f.x - x, f.z - z) < APART * 0.6)) continue;
      found.push({ x, z, y: heightAtRest(x, z), face: Math.atan2(MOUTH.x - x, MOUTH.z - z), spin: i });
      since = 0;
      side = -side;
    }
  }
  return found;
}

export function createPinwheels(scene) {
  const wheels = sites();
  const paper = { vertexColors: true, side: THREE.DoubleSide };
  const stand = (geometry, look, count, options) => {
    const mesh = new THREE.InstancedMesh(geometry, cloth(look, options), count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = shadowCloth(options);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const place = new THREE.Matrix4();
  const stalks = stand(stitch([piece(tube(0.1, 0.15, STALK + 1, 7), '#c9ced6', { at: [0, STALK / 2 - 0.5, -0.12] }), piece(ring(0.3, 0.06, 6, 14), '#8a5a38', { at: [0, 0.1, -0.12], turn: [Math.PI / 2, 0, 0] })]), { vertexColors: true }, wheels.length, {});
  wheels.forEach((w, i) => stalks.setMatrixAt(i, place.makeRotationY(w.face).setPosition(w.x, w.y, w.z)));

  // One mesh for each choice of papers, so a road shows all of them in turn.
  const kinds = PAPERS.map(([dark, light], k) => {
    const mine = wheels.filter((_, i) => i % PAPERS.length === k);
    const head = stitch([...[0, 1, 2, 3].flatMap((q) => blade((q * Math.PI) / 2, light, dark)), piece(ball(0.26, 1), '#f2c14e', { at: [0, 0, 0.72] })]);
    return { mine, mesh: stand(head, paper, mine.length, { backlit: 0.9 }) };
  });

  const wind = { x: 0, z: 0 };
  const roll = new THREE.Matrix4();
  return {
    count: wheels.length,
    step(dt) {
      for (const { mine, mesh } of kinds) {
        mine.forEach((w, i) => {
          windAt(w.x, w.z, wind);
          const outward = wind.x * (w.x - MOUTH.x) + wind.z * (w.z - MOUTH.z) >= 0 ? 1 : -1;
          w.spin += outward * Math.hypot(wind.x, wind.z) * 7.5 * dt;
          place.makeRotationY(w.face).setPosition(w.x, w.y + STALK, w.z);
          mesh.setMatrixAt(i, place.multiply(roll.makeRotationZ(w.spin)));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
