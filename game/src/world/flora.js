// What grows on her. Cotton trees in the meadow, dressmaker's pins stuck in the quilt, copper reeds
// in her hair, dark pines along her lashes, and freckle-stones on bare skin. Each kind is one mesh
// drawn many times, sorted into plots so that only the plots in view are drawn.
import * as THREE from 'three';
import { BRAID, CROWN, NAVEL, PATCH, lashAmount } from '../giant/anatomy.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bend, cone, facet, piece, stitch, tube } from '../render/shapes.js';
import { seededRandom, valueNoise } from '../util/math.js';
import { GRID, HAIR, heightAtRest, kindAt, MEADOW, PILLOW, QUILT, SKIN, slopeAt } from './land.js';
import { ROADS, smoothCurve } from './roads.js';

function lumpy(radius, detail, amount, seed) {
  return bend(ball(radius, detail), (v) => {
    const n = valueNoise(v.x * 1.4 / radius + seed, v.y * 1.4 / radius + v.z * 1.7 / radius + seed);
    v.multiplyScalar(1 - amount / 2 + amount * n);
  });
}

function cottonTree() {
  const trunk = bend(tube(0.16, 0.42, 4.6, 7), (v) => { v.x += Math.sin(v.y * 0.7) * 0.25; });
  const puffs = [[0, 5.6, 0, 2.1], [1.5, 4.7, 0.5, 1.45], [-1.4, 4.9, -0.5, 1.5], [0.2, 4.5, -1.5, 1.25], [-0.3, 4.6, 1.5, 1.3], [0.4, 7.0, 0.2, 1.25]];
  return stitch([
    piece(trunk, '#6b4a35', { at: [0, 2.2, 0] }),
    ...puffs.map(([x, y, z, r], i) => piece(lumpy(r, 2, 0.5, i * 7), i % 3 === 2 ? '#f7d9d2' : '#fff4e6', { at: [x, y, z], shade: 0.42 })),
  ]);
}

function broadTree() {
  const puffs = [[0, 5.2, 0, 2.3], [1.6, 4.1, 0.4, 1.7], [-1.5, 4.3, 0.6, 1.8], [0.1, 3.9, -1.6, 1.6]];
  return stitch([
    piece(tube(0.2, 0.5, 4, 7), '#5a3d2c', { at: [0, 1.9, 0] }),
    ...puffs.map(([x, y, z, r], i) => piece(lumpy(r, 2, 0.45, i * 5 + 2), ['#7d9a3c', '#96a945', '#6d8c3a', '#b0a84a'][i], { at: [x, y, z], shade: 0.5 })),
  ]);
}

/** A dressmaker's pin as tall as a house. White, so each can be dyed as it is planted. */
function pin() {
  return stitch([
    piece(tube(0.12, 0.2, 13, 8), '#c9ced6', { at: [0, 6, 0] }),
    piece(ball(1.25, 3), '#ffffff', { at: [0, 13.2, 0], shade: 0.25 }),
  ]);
}

function hairReed() {
  const lock = (h, r, lean, turn) => piece(bend(cone(r, h, 6).translate(0, h / 2, 0), (v) => { v.x += (v.y / h) ** 2 * lean; }), '#c05a22', { turn: [0, turn, 0], shade: 0.55 });
  return stitch([lock(6.2, 0.85, 1.9, 0), lock(4.8, 0.7, 2.3, 2.1), lock(4.2, 0.65, 2.1, 4.2), lock(5.3, 0.6, 1.5, 5.4)]);
}

/** One lash of a closed eye: out from the lid, down over the cheek, and up again at the tip. */
function lashPine() {
  const spike = bend(new THREE.CylinderGeometry(0.14, 1.25, 27, 8, 10).translate(0, 13.5, 0), (v) => {
    const t = v.y / 27;
    const across = -v.x;
    v.x = t * 23 + across * 0.45;
    v.y = 5.5 * Math.sin(Math.min(1, t * 1.5) * Math.PI) * (1 - t) - 12.5 * t ** 1.15 + 5 * t ** 4 + across * 0.9 + 1.2;
  });
  return stitch([piece(spike, '#22120f', { shade: 0.2 })]);
}

/** Three locks of eyebrow, combed flat the way they lie. */
function browLock() {
  const lock = (length, r, aside, lean, color) => piece(bend(new THREE.ConeGeometry(r, length, 6, 6).translate(0, length / 2, 0), (v) => {
    const t = v.y / length;
    v.set(t * length, 0.5 - v.x * 0.8 + 1.7 * Math.sin(Math.min(1, t * 1.1) * Math.PI) * (1 - t * 0.45), aside + v.z + lean * t * t);
  }), color, { shade: 0.35 });
  return stitch([lock(12, 1.35, 0, 0.9, '#8a3a16'), lock(9.5, 1.1, 1.5, 1.6, '#a5481c'), lock(10.5, 1.15, -1.4, -0.7, '#6f2c10')]);
}

function freckleStone() {
  return stitch([piece(facet(lumpy(1, 1, 0.55, 4)), '#8a4a30', { size: [1.3, 0.8, 1.1], shade: 0.4 })]);
}

function tuft() {
  const leaf = (turn, lean, h, color) => piece(bend(cone(0.16, h, 4).translate(0, h / 2, 0), (v) => { v.x += (v.y / h) ** 2 * lean; }), color, { turn: [0, turn, 0], shade: 0.4 });
  return stitch([leaf(0, 0.5, 1.3, '#8da04a'), leaf(1.6, 0.6, 1.0, '#a9b355'), leaf(3.1, 0.5, 1.2, '#7f9242'), leaf(4.6, 0.7, 0.9, '#bcae58'), piece(ball(0.2, 1), '#f2c75b', { at: [0.4, 1.3, 0.1] }), piece(ball(0.17, 1), '#f3f0e4', { at: [-0.3, 1.1, 0.35] })]);
}

const KINDS = {
  cotton: { build: cottonTree, sway: 0.28, backlit: 0.55, reach: 1500, shadow: true },
  broad: { build: broadTree, sway: 0.26, backlit: 0.5, reach: 1500, shadow: true },
  pin: { build: pin, sway: 0.03, backlit: 0, reach: 1700, shadow: true },
  reed: { build: hairReed, sway: 0.4, backlit: 0.7, reach: 900, shadow: true },
  lash: { build: lashPine, sway: 0.09, backlit: 0, reach: 1800, shadow: true },
  brow: { build: browLock, sway: 0.06, backlit: 0.3, reach: 1800, shadow: true },
  stone: { build: freckleStone, sway: 0, backlit: 0, reach: 500, shadow: true },
  tuft: { build: tuft, sway: 0.9, backlit: 0.5, reach: 260, shadow: false },
};

const PIN_HEADS = ['#e5484d', '#f2b233', '#2a9d9a', '#f4efe2', '#8a5aa5', '#3f6fb5', '#ef8fa3'];
const PLOT = 150;

/** Trunks an actor should not walk or roll through: { x, z, r }, in a coarse lookup grid. */
const trunks = new Map();
const trunkKey = (x, z) => `${Math.floor(x / 12)},${Math.floor(z / 12)}`;
export function addTrunk(x, z, r) {
  const key = trunkKey(x, z);
  if (!trunks.has(key)) trunks.set(key, []);
  const trunk = { x, z, r, gone: false };
  trunks.get(key).push(trunk);
  return trunk;
}
/** The big solid things that stand on her, `r` or more metres from the middle to the edge: a way has to go round them. */
export const solidThings = (r) => [...trunks.values()].flat().filter((trunk) => !trunk.gone && trunk.r >= r);
export function* trunksNear(x, z) {
  for (let dx = -12; dx <= 12; dx += 12) for (let dz = -12; dz <= 12; dz += 12) for (const trunk of trunks.get(trunkKey(x + dx, z + dz)) ?? []) if (!trunk.gone) yield trunk;
}

export function createFlora(scene, clearings) {
  const random = seededRandom(4711);
  const planted = Object.fromEntries(Object.keys(KINDS).map((k) => [k, []]));

  const roadCells = new Set();
  for (const road of ROADS) for (const [x, z] of road.curve) for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) roadCells.add(`${Math.round(x / 5) + dx},${Math.round(z / 5) + dz}`);
  const isClear = (x, z, r = 0) => !roadCells.has(`${Math.round(x / 5)},${Math.round(z / 5)}`) && !clearings.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r);

  /** `turn` is which way it faces, `tilt` how far it leans up the hill that way. */
  const plant = (kind, x, z, size, { turn = random() * Math.PI * 2, tilt = 0, color = null, sink = 0.15, trunk = 0 } = {}) => {
    planted[kind].push({ x, z, sink, size, turn, tilt, color, soil: kindAt(x, z), trunk: trunk > 0 ? addTrunk(x, z, trunk * size) : null });
  };
  const steep = (x, z) => Math.hypot(...slopeAt(x, z));

  for (let i = 0; i < 64000; i += 1) {
    const x = GRID.minX + random() * -2 * GRID.minX;
    const z = GRID.minZ + random() * -2 * GRID.minZ;
    if (Math.abs(x) > 772 || Math.abs(z) > 462) continue;
    const kind = kindAt(x, z);
    const grove = valueNoise(x * 0.011 + 9, z * 0.011 - 4);
    if (!isClear(x, z, 2)) continue;
    const slope = steep(x, z);
    if (kind === MEADOW && slope < 0.55) {
      if (grove > 0.56 && random() < 0.34) plant(random() < 0.62 ? 'cotton' : 'broad', x, z, 0.8 + random() * 0.75, { trunk: 0.55 });
      else if (random() < 0.3) plant('tuft', x, z, 0.8 + random() * 0.9);
    } else if (kind === HAIR && heightAtRest(x, z) < 130 && random() < 0.62) {
      const flow = Math.atan2(-(z - CROWN.z), x - CROWN.x);
      plant('reed', x, z, 0.7 + random() * 0.75, { turn: flow });
    } else if (kind === SKIN && slope < 0.7) {
      if (random() < 0.055) plant('stone', x, z, 0.5 + random() * 1.1, { trunk: 0.9, sink: 0.3 });
      else if (valueNoise(x * 0.028 + 3, z * 0.028 + 3) > 0.62 && random() < 0.3) plant('tuft', x, z, 0.8 + random() * 0.6);
    } else if (kind === PILLOW && random() < 0.05) plant('tuft', x, z, 0.7 + random() * 0.5);
    else if (kind === QUILT && random() < 0.035 && slope < 0.7) plant('tuft', x, z, 0.8 + random() * 0.5);
  }

  // Pins stand where patches meet, thickest in the Pinwood south of her knees.
  for (let c = -4; c <= 14; c += 1) {
    for (let r = -7; r <= 7; r += 1) {
      const x = c * PATCH;
      const z = r * PATCH;
      if (kindAt(x, z) !== QUILT || !isClear(x, z, 4) || Math.hypot(x - NAVEL.x, z - NAVEL.z) < 45) continue;
      const wood = Math.exp(-(((x - 350) / 90) ** 2) - ((z - 265) / 55) ** 2);
      const stand = wood > 0.25 ? 7 : random() < 0.34 ? 1 : 0;
      for (let i = 0; i < stand; i += 1) {
        const px = x + (i === 0 ? 0 : (random() - 0.5) * PATCH);
        const pz = z + (i === 0 ? 0 : (random() - 0.5) * PATCH);
        if (!isClear(px, pz, 3)) continue;
        plant('pin', px, pz, 0.65 + random() * 0.75, { color: PIN_HEADS[Math.floor(random() * PIN_HEADS.length)], sink: 1, trunk: 0.4 });
      }
    }
  }

  // Lashes fan out from the closed lids. The brows are combed outward: up from the bridge of her nose, and down past the corner of the eye.
  for (const side of [1, -1]) {
    for (let i = 0; i <= 15; i += 1) {
      const across = (i / 15) * 2 - 1;
      const z = side * (43 + across * 22);
      const x = -548 - 11 * across * across;
      if (lashAmount(x, z) >= 0) plant('lash', x, z, 0.72 + 0.4 * (1 - across * across), { turn: side * across * -0.75, sink: 1.4, trunk: 1 });
    }
    for (let i = 0; i < 74; i += 1) {
      const t = random();
      const z = side * (16 + t * 47);
      const x = -598 - 8 * Math.sin(t * Math.PI) + (random() - 0.5) * 10 * (1 - t * 0.65);
      const along = Math.atan2(side, -0.85 + t * 1.25);
      const [dx, dz] = [Math.cos(along) * 9, Math.sin(along) * 9];
      plant('brow', x, z, 0.8 + random() * 0.45, { turn: -along, tilt: Math.atan2(heightAtRest(x + dx, z + dz) - heightAtRest(x, z), 9), sink: 0.5 });
    }
  }

  // Loose ends along the braid.
  for (const [x, z] of smoothCurve(BRAID, 7)) {
    for (let i = 0; i < 2; i += 1) {
      const px = x + (random() - 0.5) * 40;
      const pz = z + (random() - 0.5) * 40;
      if (kindAt(px, pz) === HAIR && isClear(px, pz, 1)) plant('reed', px, pz, 0.5 + random() * 0.5);
    }
  }

  const plots = [];
  const matrix = new THREE.Matrix4();
  const pose = new THREE.Euler(0, 0, 0, 'YXZ');
  const tint = new THREE.Color();
  const [spot, turned, grown] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  /** Stand a plant on the ground, or put it away while something else lies on its soil. */
  const stand = (mesh, i, p, there) => {
    const size = there ? p.size : 0;
    matrix.compose(spot.set(p.x, heightAtRest(p.x, p.z) - p.sink, p.z), turned.setFromEuler(pose.set(0, p.turn, p.tilt)), grown.set(size, size * (0.92 + 0.16 * valueNoise(p.x, p.z)), size));
    mesh.setMatrixAt(i, matrix);
    if (p.trunk) p.trunk.gone = !there;
  };
  for (const [name, spec] of Object.entries(KINDS)) {
    const geometry = spec.build();
    const look = { vertexColors: true, side: THREE.FrontSide };
    const options = { sway: spec.sway || undefined, backlit: spec.backlit };
    const material = cloth(look, options);
    const shadow = shadowCloth(options);
    const beds = new Map();
    for (const p of planted[name]) {
      const key = `${Math.floor(p.x / PLOT)},${Math.floor(p.z / PLOT)}`;
      if (!beds.has(key)) beds.set(key, []);
      beds.get(key).push(p);
    }
    for (const plants of beds.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, plants.length);
      plants.forEach((p, i) => {
        stand(mesh, i, p, true);
        const v = 0.86 + 0.28 * valueNoise(p.x * 0.6, p.z * 0.6);
        mesh.setColorAt(i, tint.set(p.color ?? '#ffffff').multiplyScalar(p.color ? 1 : v));
      });
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 6;
      mesh.castShadow = spec.shadow;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = shadow;
      scene.add(mesh);
      plots.push({ mesh, plants, reach: spec.reach });
    }
  }

  return {
    count: Object.fromEntries(Object.entries(planted).map(([k, v]) => [k, v.length])),
    /** Part of the land has changed: plants there stand up again, or go under. */
    replant([x0, z0, x1, z1]) {
      for (const { mesh, plants } of plots) {
        let touched = false;
        plants.forEach((p, i) => {
          if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) return;
          touched = true;
          stand(mesh, i, p, kindAt(p.x, p.z) === p.soil);
        });
        if (touched) mesh.instanceMatrix.needsUpdate = true;
      }
    },
    step(camera) {
      for (const { mesh, reach } of plots) {
        const d = mesh.boundingSphere.center.distanceTo(camera.position) - mesh.boundingSphere.radius;
        mesh.visible = d < reach;
        mesh.castShadow = d < 130;
      }
    },
  };
}
