// Her free arm, for when it is in the air: a sleeve, a forearm and a hand, jointed at the shoulder, the
// elbow and the wrist. While it lies still it is part of the land; this is the arm on its way.
import * as THREE from 'three';
import { air, cloth } from '../render/dress.js';
import { clamp, layeredNoise, smoothstep } from '../util/math.js';
import { sculpt } from './sculpt.js';

const SHOULDER = { x: -325, y: 44, z: -160 };
const UPPER = 160;
const FOREARM = 198;

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const SKIN = [0.80, 0.47, 0.31];
const PALE = [0.90, 0.60, 0.44];
const ROSE = [0.74, 0.27, 0.20];

/** Skin as the land has it: warm, mottled and freckled. `rosy` is how flushed a point is, 0 to 1. */
function skin(x, y, z, rosy) {
  const m = layeredNoise(x * 0.045 + 9, z * 0.045 + y * 0.03);
  let c = mix(SKIN, PALE, clamp(m * 0.8 + 0.4, 0, 1));
  const cell = [Math.floor(x / 17), Math.floor(z / 17)];
  const jitter = Math.abs(Math.sin(cell[0] * 127.1 + cell[1] * 311.7) * 43758.5) % 1;
  const freckle = Math.hypot(x / 17 - cell[0] - 0.25 - jitter * 0.5, z / 17 - cell[1] - 0.5);
  c = mix(c, [0.42, 0.18, 0.10], smoothstep(0.11, 0.06, freckle) * 0.6 * (y > 0 ? 1 : 0));
  return mix(c, ROSE, rosy);
}

/** Fingers: where each one is rooted across the hand, its three lengths, how thick, and how far it spreads. */
const FINGERS = [
  { z: 23, x: 60, long: [25, 19, 15], r: 10.2, spread: 0.2 },
  { z: 8, x: 64, long: [28, 21, 16], r: 10.8, spread: 0.05 },
  { z: -8, x: 62, long: [26, 20, 15], r: 10.2, spread: -0.1 },
  { z: -22, x: 55, long: [20, 15, 12], r: 8.8, spread: -0.27 },
];
const CURL = [0.16, 0.42, 0.44];

/** The hand, from the wrist (at the origin) along +x, its back upward and its thumb toward +z. */
function handForm() {
  const bones = [
    [-14, 0, 0, 16, 1, 0, 28, 27, 1.18],
    [20, 2, 11, 58, 3, 17, 19, 16, 1.25], [20, 2, -8, 56, 3, -15, 19, 14, 1.25], [22, 2, 0, 60, 4, 2, 20, 16, 1.3],
    [16, -3, 20, 38, -6, 42, 16, 12.5], [38, -6, 42, 56, -9, 56, 12.5, 10.5], [56, -9, 56, 70, -14, 62, 10.5, 9],
  ];
  const tips = [];
  for (const f of FINGERS) {
    let [x, y, z] = [f.x, 3, f.z];
    let down = 0;
    f.long.forEach((length, i) => {
      down += CURL[i];
      const a = f.spread;
      const to = [x + Math.cos(down) * Math.cos(a) * length, y - Math.sin(down) * length, z + Math.cos(down) * Math.sin(a) * length];
      bones.push([x, y, z, ...to, f.r - i * 0.9, f.r - (i + 1) * 0.9]);
      if (i === 2) tips.push({ at: to, down, spread: a, r: f.r - 2.4 });
      [x, y, z] = to;
    });
  }
  tips.push({ at: [70, -14, 62], down: 0.34, spread: 0.4, r: 9.4 });
  return { bones, tips };
}

function nails(tips) {
  return tips.map(({ at, down, spread, r }) => {
    const nail = new THREE.SphereGeometry(1, 14, 10).scale(r * 0.92, r * 0.3, r * 0.68).translate(-r * 0.12, r * 0.8, 0);
    nail.rotateZ(-down).rotateY(-spread).translate(...at);
    return nail;
  });
}

export function createFreeHand(scene) {
  // It is in the open air: the baked shadows of the ground beneath must not darken it.
  const material = cloth({ vertexColors: true }, { still: true, skyborne: true, backlit: 0.1 });
  const { bones, tips } = handForm();
  const knuckle = (x, z) => FINGERS.reduce((most, f) => Math.max(most, smoothstep(13, 3, Math.hypot(x - f.x + 2, z - f.z))), 0);
  const tipness = (x, y, z) => tips.reduce((most, t) => Math.max(most, smoothstep(17, 5, Math.hypot(x - t.at[0], y - t.at[1], z - t.at[2]))), 0);
  const hand = new THREE.Group();
  hand.add(new THREE.Mesh(sculpt(bones, { cell: 2.6, soft: 9, dye: (x, y, z) => skin(x, y, z, Math.max(knuckle(x, z) * 0.4, tipness(x, y, z) * 0.5) + (y < -4 ? 0.12 : 0)) }), material));
  const horn = cloth({ color: '#ffd9c9' }, { still: true, skyborne: true });
  for (const nail of nails(tips)) hand.add(new THREE.Mesh(nail, horn));

  const forearm = new THREE.Mesh(sculpt([[0, 0, 0, FOREARM * 0.42, 0, 0, 40, 42], [FOREARM * 0.42, 0, 0, FOREARM, 0, 0, 42, 27]], { cell: 5, soft: 12, dye: (x, y, z) => skin(x + 40, y, z, x < 14 ? 0.25 : 0) }), material);
  const dots = (x, y, z) => {
    const a = Math.atan2(z, y) * 7;
    const u = [x / 9, a / 1.15];
    const spot = Math.hypot(u[0] - Math.round(u[0]), u[1] - Math.round(u[1]));
    return x > UPPER - 5 ? [0.88, 0.84, 0.74] : spot < 0.2 ? [0.88, 0.88, 0.84] : [0.34, 0.49, 0.66];
  };
  const sleeve = new THREE.Mesh(sculpt([[0, 0, 0, UPPER - 24, 0, 0, 55, 50], [UPPER - 24, 0, 0, UPPER + 2, 0, 0, 50, 53]], { cell: 3.4, soft: 6, dye: dots }), material);
  const arm = new THREE.Group();
  arm.add(sleeve, forearm, hand);
  arm.visible = false;
  for (const mesh of [sleeve, forearm, ...hand.children]) mesh.frustumCulled = false;
  scene.add(arm);

  const from = new THREE.Vector3(SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const wrist = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const along = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const east = new THREE.Vector3(1, 0, 0);

  const bent = new THREE.Vector3();
  const free = {
    arm,
    hand,
    elbow,
    /** The part of the arm a point is standing on: sleeve, forearm or hand. */
    nearestPart(x, y, z) {
      let best = hand;
      let least = 1e9;
      for (const [part, long] of [[sleeve, UPPER], [forearm, FOREARM], [hand, 120]]) {
        part.updateWorldMatrix(true, false);
        part.worldToLocal(bent.set(x, y, z));
        const off = Math.hypot(bent.x - clamp(bent.x, 0, long), bent.z);
        if (off < least) {
          least = off;
          best = part;
        }
      }
      return best;
    },
    /** Which way a part points on the plan, as the actors measure headings. */
    headingOf(part) {
      bent.set(1, 0, 0).applyQuaternion(part.quaternion);
      return Math.atan2(bent.x, bent.z);
    },
    /** Where the wrist is, and the hand's turn: heading of the fingers (0 is +x, toward +z), tilt down, and roll. */
    pose(x, y, z, heading, tilt, roll, bend = [0.2, 0.9, -0.5]) {
      wrist.set(x, y, z);
      along.subVectors(wrist, from);
      const reach = Math.min(along.length(), UPPER + FOREARM - 1);
      along.normalize();
      // Two bones and a pole: the elbow lies on a circle about the line from shoulder to wrist.
      const near = (reach * reach + UPPER * UPPER - FOREARM * FOREARM) / (2 * reach);
      const off = Math.sqrt(Math.max(0, UPPER * UPPER - near * near));
      pole.set(...bend).addScaledVector(along, -along.dot(pole.set(...bend))).normalize();
      elbow.copy(from).addScaledVector(along, near).addScaledVector(pole, off);
      sleeve.position.copy(from);
      sleeve.quaternion.setFromUnitVectors(east, pole.copy(elbow).sub(from).normalize());
      forearm.position.copy(elbow);
      forearm.quaternion.setFromUnitVectors(east, pole.copy(wrist).sub(elbow).normalize());
      hand.position.copy(wrist);
      hand.rotation.set(0, 0, 0, 'YZX');
      hand.rotation.set(roll, -heading, -tilt, 'YZX');
    },
    /** Throw the arm's shadow on the land, `dark` 0 to 1. */
    shade(dark) {
      const { x: sx, y: sy, z: sz } = air.uSunDir.value;
      const drop = (p, out) => {
        const k = Math.max(0, p.y - 45) / Math.max(sy, 0.2);
        out.set(p.x - sx * k, p.z - sz * k);
      };
      drop(elbow, air.uArmFrom.value);
      drop(hand.localToWorld(pole.set(70, 0, 0)), air.uArmTo.value);
      air.uArmDark.value = dark;
    },
  };
  return free;
}
