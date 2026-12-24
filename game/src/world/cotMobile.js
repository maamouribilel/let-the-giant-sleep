// The mobile over her bed: an embroidery hoop on a brass arm from the headboard, with five felt
// charms and a moon turning under it. There is a charm for each trouble, and it lights when that
// trouble is settled, so how the night is going can be read off the sky from anywhere on her.
import * as THREE from 'three';
import { cloth } from '../render/dress.js';
import { ball, bar, box, cone, lathe, piece, ring, stitch, tube } from '../render/shapes.js';
import { damp, TAU } from '../util/math.js';
import { BRASS_GLSL } from './landmarks.js';

/** Where the hoop hangs: over the top of her chest, clear of any leap a bed can make. */
export const MOBILE = { x: -330, z: 0, y: 322, r: 84 };

/** What hangs there for each trouble. */
export const CHARM_NAMES = { milk: 'bottle', tickle: 'dandelion', foot: 'sock', sheep: 'sheep', ringing: 'bell' };

const THREAD = '#efe6d6';
const CREAM = '#fff3dc';
const RED = '#d4504a';
const GOLD = '#e8b23e';

/** A flat felt cut-out with a little thickness, from an outline drawn in the x-y plane. */
function cutOut(draw, color, thick = 0.12) {
  const outline = new THREE.Shape();
  draw(outline);
  const felt = new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 20 });
  return piece(felt.translate(0, 0, -thick / 2), color);
}

/** Each charm is drawn about one unit tall, hanging down from its thread at the origin. */
const CHARMS = {
  milk: () => [
    piece(lathe([[0, -1], [0.27, -1], [0.31, -0.95], [0.31, -0.46], [0.15, -0.26], [0.15, -0.08], [0, -0.08]], 18), CREAM),
    piece(tube(0.19, 0.19, 0.1, 16), RED, { at: [0, -0.05, 0] }),
    piece(tube(0.325, 0.325, 0.2, 18), RED, { at: [0, -0.68, 0] }),
  ],
  tickle: () => {
    const clock = [bar([0, -0.34, 0], [0.05, -1.05, 0], 0.035, '#6fa35a'), piece(ball(0.13, 2), '#c99a4a', { at: [0, -0.34, 0] })];
    for (let i = 0; i < 46; i += 1) {
      const up = 1 - (2 * (i + 0.5)) / 46;
      const flat = Math.sqrt(1 - up * up);
      const a = i * 2.39996;
      const way = [Math.cos(a) * flat, up, Math.sin(a) * flat];
      clock.push(
        bar([way[0] * 0.1, way[1] * 0.1 - 0.34, way[2] * 0.1], [way[0] * 0.32, way[1] * 0.32 - 0.34, way[2] * 0.32], 0.009, CREAM, 4),
        piece(ball(0.055, 1), '#ffffff', { at: [way[0] * 0.34, way[1] * 0.34 - 0.34, way[2] * 0.34] }),
      );
    }
    return clock;
  },
  foot: () => {
    const sock = (s) => {
      s.moveTo(-0.26, -0.1);
      s.lineTo(0.12, -0.1);
      s.lineTo(0.12, -0.52);
      s.bezierCurveTo(0.14, -0.62, 0.52, -0.6, 0.54, -0.8);
      s.bezierCurveTo(0.54, -1.02, 0.3, -1, 0.1, -1);
      s.bezierCurveTo(-0.18, -1, -0.32, -0.92, -0.28, -0.68);
      s.closePath();
    };
    const parts = [cutOut(sock, '#2f9a94', 0.2), piece(box(0.46, 0.16, 0.3), CREAM, { at: [-0.07, -0.08, 0] })];
    for (const y of [-0.28, -0.44]) parts.push(piece(box(0.4, 0.07, 0.275), GOLD, { at: [-0.07, y, 0] }));
    parts.push(piece(ball(0.17, 2), GOLD, { at: [0.42, -0.83, 0], size: [0.9, 1, 1] }));
    return parts;
  },
  sheep: () => {
    const parts = [piece(ball(0.24, 2), '#3c3038', { at: [0.5, -0.42, 0], size: [0.9, 1.05, 0.75] })];
    for (const [x, y, r] of [[-0.3, -0.45, 0.26], [0, -0.38, 0.31], [0.28, -0.46, 0.25], [-0.14, -0.58, 0.27], [0.16, -0.6, 0.25]]) parts.push(piece(ball(r, 2), '#fff8ea', { at: [x, y, 0] }));
    for (const x of [-0.26, -0.06, 0.12, 0.3]) parts.push(bar([x, -0.72, 0], [x, -1, 0], 0.05, '#3c3038'));
    for (const side of [-1, 1]) parts.push(piece(ball(0.1, 1), '#3c3038', { at: [0.44, -0.27, side * 0.16], size: [0.6, 0.5, 1.4] }));
    return parts;
  },
  ringing: () => [
    piece(lathe([[0, -0.08], [0.17, -0.12], [0.26, -0.3], [0.3, -0.62], [0.46, -0.84], [0.46, -0.9], [0, -0.86]], 22), GOLD),
    piece(ring(0.46, 0.035, 8, 26), '#c98a2c', { at: [0, -0.87, 0], turn: [Math.PI / 2, 0, 0] }),
    piece(ball(0.12, 2), '#8a5a38', { at: [0, -0.97, 0] }),
    piece(ring(0.08, 0.03, 6, 14), '#c98a2c', { at: [0, -0.03, 0] }),
  ],
  sigh: () => [
    cutOut((s) => {
      s.absarc(0, -0.5, 0.5, 0.95, TAU - 0.95, false);
      s.absarc(0.27, -0.5, 0.408, TAU - 1.62, 1.62, true);
      s.closePath();
    }, '#f6d77c', 0.14),
  ],
};

/** Turning in the hoop, evenly spaced; the moon hangs in the middle. */
const ORDER = ['milk', 'tickle', 'foot', 'sheep', 'ringing'];
const DROPS = [30, 16, 34, 20, 26];
const CHARM_SIZE = 52;
const MOON_SIZE = 74;
const MOON_DROP = 20;

/** The brass arm: up from the headboard and over, to the point the hoop hangs from. */
function armParts() {
  const parts = [];
  const from = [-784, 150, -200];
  const bendAt = [-790, 560, -190];
  const tip = [MOBILE.x, MOBILE.y + 86, 0];
  const at = (t) => from.map((v, i) => v * (1 - t) ** 2 + 2 * bendAt[i] * t * (1 - t) + tip[i] * t * t);
  for (let i = 0; i < 26; i += 1) parts.push(bar(at(i / 26), at((i + 1) / 26), 5.4 - (i / 26) * 2.6, '#d8a344', 9));
  parts.push(piece(ball(6, 2), '#d8a344', { at: tip }), piece(cone(5, 12, 12), '#d8a344', { at: [tip[0], tip[1] - 8, 0], turn: [Math.PI, 0, 0] }));
  return parts;
}

/** The hoop and all the threads, about its own middle. */
function hoopParts() {
  const { r } = MOBILE;
  const parts = [
    piece(ring(r, 2.6, 8, 60), '#d9b98a', { turn: [Math.PI / 2, 0, 0] }),
    piece(ring(r + 4.4, 1.6, 8, 60), '#b98a5a', { turn: [Math.PI / 2, 0, 0] }),
    bar([0, 80, 0], [0, -MOON_DROP, 0], 0.6, THREAD, 5),
  ];
  ORDER.forEach((id, i) => {
    const a = (i / ORDER.length) * TAU;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    parts.push(bar([0, 78, 0], [x, 0, z], 0.5, THREAD, 5), bar([x, 0, z], [x, -DROPS[i], z], 0.6, THREAD, 5));
    // Felt beads along the hoop between the charms.
    for (let k = 1; k < 4; k += 1) {
      const b = a + (k / 4) * (TAU / ORDER.length);
      parts.push(piece(ball(k === 2 ? 5 : 3.4, 2), [RED, GOLD, '#2f8f95'][(i + k) % 3], { at: [Math.cos(b) * r, -4.5, Math.sin(b) * r] }));
    }
  });
  return parts;
}

export function createCotMobile(scene) {
  const still = { still: true };
  const arm = new THREE.Mesh(stitch(armParts()), cloth({ vertexColors: true }, { ...still, color: BRASS_GLSL }));
  scene.add(arm);

  const hoop = new THREE.Group();
  hoop.position.set(MOBILE.x, MOBILE.y, MOBILE.z);
  hoop.add(new THREE.Mesh(stitch(hoopParts()), cloth({ vertexColors: true }, { ...still, color: 'emissiveExtra += diffuseColor.rgb * 0.12;' })));
  scene.add(hoop);

  const hang = (id, x, z, drop, size) => {
    const lit = { value: 0 };
    const mesh = new THREE.Mesh(stitch(CHARMS[id]()), cloth({ vertexColors: true, side: THREE.DoubleSide }, {
      ...still,
      uniforms: { uLit: lit },
      header: 'uniform float uLit;',
      // Felt by itself, a paper lantern once its trouble is settled.
      color: 'emissiveExtra += diffuseColor.rgb * mix(0.14, mix(0.75, 0.95, uNight), uLit) * mix(vec3(1.0), vec3(1.15, 0.95, 0.7), uLit);',
    }));
    mesh.position.set(x, -drop, z);
    mesh.scale.setScalar(size);
    hoop.add(mesh);
    return { id, mesh, lit };
  };
  const charms = ORDER.map((id, i) => {
    const a = (i / ORDER.length) * TAU;
    return hang(id, Math.cos(a) * MOBILE.r, Math.sin(a) * MOBILE.r, DROPS[i], CHARM_SIZE);
  });
  charms.push(hang('sigh', 0, 0, MOON_DROP, MOON_SIZE));

  let time = 0;
  let fresh = true;
  return {
    /** Turn it a little, and light the charm of every trouble in `settled`, and the moon when the night is `done`. */
    step(dt, settled, done) {
      time += dt;
      hoop.rotation.y = 1.35 + time * 0.035;
      charms.forEach(({ id, mesh, lit }, i) => {
        // Threads twist: each charm swings either side of facing down the quilt.
        mesh.rotation.y = Math.PI / 2 - 0.25 - hoop.rotation.y + Math.sin(time * 0.31 + i * 1.7) * 0.55;
        mesh.rotation.z = Math.sin(time * 0.7 + i * 2.1) * 0.035;
        const on = (id === 'sigh' ? done : settled.has(id)) ? 1 : 0;
        // Lit before you arrived, or lighting as you watch.
        lit.value = fresh ? on : damp(lit.value, on, 1.1, dt);
      });
      fresh = false;
    },
  };
}
