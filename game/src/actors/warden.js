// Pim, the night warden: a yellow coat with a cape, a thimble for a hat, a long red scarf, and a darning
// needle for a staff with a lantern hung from its eye. Walks, tiptoes, jumps, hums. The scarf is a
// ribbon dragged by the wind, so it shows her breath too.
import * as THREE from 'three';
import { windAt } from '../giant/herBreath.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, bend, box, cone, lathe, piece, ring, stitch, tube } from '../render/shapes.js';
import { clamp, damp, dampAngle, lerp } from '../util/math.js';
import { surfaceAt, heightAt } from '../world/land.js';
import { floorAt } from '../world/landmarks.js';
import { trunksNear } from '../world/flora.js';
import { buildSeed, holdSeed } from './dandelionSeed.js';

const WALK = 7.4;
const TIPTOE = 2.7;
const JUMP = 8.2;
const GRAVITY = 21;
/** Under the seed: how fast Pim comes down, how much her breath holds up, and how far it carries. */
const SINK = 6.2;
const GUST = 1.4;
const DRIFT = 3;
const LINKS = 11;
const LINK = 0.25;
const COAT = '#f5ae1b';
const TRIM = '#c9541c';
const SKIN = '#e8b48c';
const RED = '#d8322f';
const LEATHER = '#7c4526';
const STEEL = '#dfe6ee';

/** A warm edge all round, so that Pim stands out from any patch of quilt. */
const EDGE_GLSL = 'vec3 pimNormal = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); float pimEdge = pow(1.0 - abs(dot(normalize(vWorld - cameraPosition), pimNormal)), 2.6); emissiveExtra += (diffuseColor.rgb * 0.9 + vec3(0.10, 0.075, 0.04)) * pimEdge * mix(0.75, 0.45, uNight);';

function coatPieces() {
  const seams = [-0.62, 0, 0.62].map((a) => bar([Math.sin(a) * -0.45, 0.45, Math.cos(a) * -0.45], [Math.sin(a) * -0.33, 1.02, Math.cos(a) * -0.33], 0.012, TRIM, 4));
  const stitches = Array.from({ length: 22 }, (_, i) => piece(box(0.075, 0.03, 0.02), '#fff1cf', { at: [Math.sin(i * 0.2856) * 0.485, 0.5, Math.cos(i * 0.2856) * 0.485], turn: [0, i * 0.2856, 0] }));
  return [
    piece(lathe([[0.02, 0.4], [0.48, 0.41], [0.49, 0.47], [0.44, 0.62], [0.35, 0.9], [0.29, 1.1], [0.2, 1.24], [0, 1.27]], 20), COAT, { shade: 0.22 }),
    piece(ring(0.485, 0.028, 6, 26), TRIM, { at: [0, 0.42, 0], turn: [Math.PI / 2, 0, 0] }),
    ...stitches, ...seams,
    // The cape: short, and cut to flare.
    piece(lathe([[0.45, 0.86], [0.455, 0.89], [0.36, 1.08], [0.24, 1.25], [0, 1.29]], 20), '#ffc23d', { shade: 0.16 }),
    piece(ring(0.448, 0.024, 6, 26), TRIM, { at: [0, 0.875, 0], turn: [Math.PI / 2, 0, 0] }),
    // Buttons down the front.
    ...[0.98, 0.8, 0.62].map((y, i) => piece(ball(0.036, 1), '#7a3a16', { at: [0.05, y, 0.33 + i * 0.055] })),
    // The night post: a satchel on the hip with letters sticking out, and its strap across the back.
    piece(box(0.17, 0.32, 0.42), LEATHER, { at: [0.47, 0.72, -0.1], turn: [0, 0, 0.08], shade: 0.2 }),
    piece(box(0.19, 0.16, 0.44), '#96572f', { at: [0.475, 0.83, -0.1], turn: [0, 0, 0.08] }),
    piece(ball(0.035, 1), '#e2b457', { at: [0.585, 0.77, -0.1] }),
    piece(box(0.03, 0.2, 0.26), '#fff8e6', { at: [0.44, 0.96, -0.02], turn: [0.22, 0, 0.08] }), piece(box(0.03, 0.18, 0.24), '#f3d9b0', { at: [0.48, 0.95, -0.17], turn: [-0.16, 0, 0.06] }),
    bar([0.44, 0.86, -0.22], [-0.2, 1.24, -0.2], 0.035, LEATHER, 5),
  ];
}

function headPieces() {
  const tufts = [-1.1, -0.65, -0.2, 0.25, 0.7, 1.15].map((a, i) => piece(cone(0.075, 0.2, 6), i % 2 ? '#7a3d1a' : '#8d4a20', { at: [Math.sin(a) * -0.26, 0.09 + (i % 2) * 0.02, Math.cos(a) * -0.24], turn: [Math.PI + 0.35, a, 0] }));
  return [
    piece(ball(0.28, 3), SKIN, { at: [0, 0.19, 0], size: [1, 0.98, 0.96] }),
    piece(ball(0.038, 1), '#1c1512', { at: [-0.1, 0.21, 0.255] }), piece(ball(0.038, 1), '#1c1512', { at: [0.1, 0.21, 0.255] }),
    piece(ball(0.055, 1), '#dd8f70', { at: [0, 0.135, 0.285] }),
    piece(ball(0.055, 1), '#e39a80', { at: [-0.17, 0.12, 0.215], size: [1, 0.6, 0.5] }), piece(ball(0.055, 1), '#e39a80', { at: [0.17, 0.12, 0.215], size: [1, 0.6, 0.5] }),
    piece(ball(0.07, 1), SKIN, { at: [0.275, 0.17, -0.01], size: [0.5, 1, 0.8] }), piece(ball(0.07, 1), SKIN, { at: [-0.275, 0.17, -0.01], size: [0.5, 1, 0.8] }),
    piece(bend(ball(0.295, 2), (v) => { if (v.z > 0.03) v.z = 0.03; }), '#7a3d1a', { at: [0, 0.19, -0.03] }), ...tufts,
    // The thimble.
    piece(lathe([[0.37, 0], [0.4, 0.02], [0.4, 0.065], [0.34, 0.09], [0.315, 0.32], [0.25, 0.45], [0.12, 0.5], [0, 0.505]], 22), '#e8b84e', { at: [0, 0.28, 0], shade: 0.22 }),
    piece(ring(0.332, 0.022, 6, 24), RED, { at: [0, 0.4, 0], turn: [Math.PI / 2, 0, 0] }),
    ...Array.from({ length: 24 }, (_, i) => piece(ball(0.022, 0), '#a4752a', { at: [Math.sin(i * 0.5236) * (0.326 - (i % 2) * 0.008), 0.485 + (i % 2) * 0.075, Math.cos(i * 0.5236) * (0.326 - (i % 2) * 0.008)] })),
  ];
}

/** The darning needle, point down, and the lantern that swings from its eye. */
function buildStaff(part) {
  const staff = new THREE.Group();
  staff.add(part([
    piece(tube(0.036, 0.012, 2.15, 8), STEEL, { at: [0, 1.075, 0] }), piece(ring(0.085, 0.024, 7, 16), STEEL, { at: [0, 2.26, 0], size: [0.72, 1.5, 1] }),
    piece(ring(0.052, 0.022, 6, 12), RED, { at: [0, 1.32, 0], turn: [Math.PI / 2, 0, 0] }), piece(ring(0.052, 0.022, 6, 12), RED, { at: [0, 1.27, 0], turn: [Math.PI / 2, 0, 0] }), piece(ring(0.05, 0.022, 6, 12), RED, { at: [0, 1.22, 0], turn: [Math.PI / 2, 0, 0] }),
  ]));
  const lantern = new THREE.Group();
  lantern.position.set(0, 2.24, 0);
  lantern.add(part([bar([0, 0, 0], [0, -0.16, 0], 0.012, '#4d3a2a', 4), piece(cone(0.17, 0.13, 8), '#4d3a2a', { at: [0, -0.2, 0] }), piece(tube(0.15, 0.17, 0.05, 8), '#4d3a2a', { at: [0, -0.55, 0] }), ...[0, 1, 2, 3].map((i) => bar([Math.sin(i * 1.571 + 0.78) * 0.145, -0.26, Math.cos(i * 1.571 + 0.78) * 0.145], [Math.sin(i * 1.571 + 0.78) * 0.15, -0.53, Math.cos(i * 1.571 + 0.78) * 0.15], 0.012, '#4d3a2a', 4))]));
  const flame = new THREE.Mesh(ball(0.125, 2), cloth({ color: '#ffd27a' }, { still: true, color: 'emissiveExtra += vec3(1.0, 0.62, 0.22) * mix(1.5, 2.8, uNight);' }));
  flame.position.y = -0.4;
  flame.scale.set(1, 1.1, 1);
  lantern.add(flame);
  staff.add(lantern);
  return { staff, lantern, flame };
}

/** A striped ribbon, two corners to a link, moved into place each frame. */
function buildScarf() {
  const geometry = new THREE.BufferGeometry();
  const colors = [];
  const index = [];
  const shades = [new THREE.Color(RED), new THREE.Color('#fff0d2'), new THREE.Color('#a81f26')];
  for (let i = 0; i < LINKS; i += 1) {
    const shade = i % 3 === 2 ? shades[1] : shades[i === LINKS - 1 ? 2 : 0];
    for (let k = 0; k < 4; k += 1) colors.push(shade.r, shade.g, shade.b);
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINKS * 12), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(LINKS * 12), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, cloth({ vertexColors: true, side: THREE.DoubleSide }, { still: true, backlit: 0.7, color: EDGE_GLSL }));
  mesh.castShadow = true;
  mesh.customDepthMaterial = shadowCloth({ still: true });
  mesh.frustumCulled = false;
  return mesh;
}

export function buildPim() {
  const material = cloth({ vertexColors: true }, { still: true, backlit: 0.12, color: EDGE_GLSL });
  const shadow = shadowCloth({ still: true });
  const part = (pieces) => {
    const mesh = new THREE.Mesh(stitch(pieces), material);
    mesh.castShadow = true;
    mesh.customDepthMaterial = shadow;
    return mesh;
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(part(coatPieces()));
  const head = new THREE.Group();
  head.position.y = 1.29;
  head.add(part(headPieces()));
  body.add(head);

  const limbs = {};
  for (const side of [-1, 1]) {
    const arm = part([bar([0, 0, 0], [side * 0.1, -0.4, 0.03], 0.1, COAT, 9), piece(ball(0.1, 1), COAT), piece(ring(0.1, 0.03, 6, 12), TRIM, { at: [side * 0.1, -0.39, 0.03], turn: [Math.PI / 2, 0, 0] }), piece(ball(0.1, 2), RED, { at: [side * 0.115, -0.48, 0.04] })]);
    arm.position.set(side * 0.3, 1.12, 0);
    const leg = part([bar([0, 0, 0], [0, -0.3, 0], 0.11, '#39507d', 9), piece(tube(0.135, 0.12, 0.16, 10), LEATHER, { at: [0, -0.33, 0] }), piece(ring(0.13, 0.03, 6, 12), '#fff1cf', { at: [0, -0.25, 0], turn: [Math.PI / 2, 0, 0] }), piece(ball(0.155, 2), LEATHER, { at: [0, -0.43, 0.07], size: [0.9, 0.62, 1.4] })]);
    leg.position.set(side * 0.16, 0.51, 0);
    body.add(arm, leg);
    limbs[side === 1 ? 'right' : 'left'] = { arm, leg };
  }
  const { staff, lantern, flame } = buildStaff(part);
  const seed = buildSeed(part);
  seed.material = cloth({ vertexColors: true, side: THREE.DoubleSide }, { still: true, backlit: 1, color: 'emissiveExtra += vec3(0.32, 0.3, 0.27);' });
  root.add(staff, seed);

  // Scarf: a wrap at the neck, then the ribbon that trails in the wind (placed in the world, not on the body).
  body.add(part([piece(tube(0.25, 0.31, 0.12, 14), RED, { at: [0, 1.25, 0] }), piece(tube(0.29, 0.27, 0.09, 14), '#fff0d2', { at: [0.02, 1.33, 0], turn: [0.08, 0, 0.06] }), piece(ball(0.1, 1), RED, { at: [-0.12, 1.24, -0.27] })]));
  const scarf = buildScarf();
  const links = Array.from({ length: LINKS }, () => ({ at: new THREE.Vector3() }));
  return { root, body, head, limbs, staff, lantern, flame, seed, scarf, links };
}

const wind = { x: 0, z: 0 };
const neck = new THREE.Vector3();
const reach = new THREE.Vector3();
const flat = new THREE.Vector3();
const face = new THREE.Vector3();
const edge = new THREE.Vector3();

/** Drag the scarf's links after the neck, and lay the ribbon over them. */
export function trailScarf(model, dt, time, motion) {
  model.body.updateWorldMatrix(true, false);
  neck.set(-0.12, 1.25, -0.27).applyMatrix4(model.body.matrixWorld);
  windAt(neck.x, neck.z, wind);
  const { position, normal } = model.scarf.geometry.attributes;
  let lead = neck;
  model.links.forEach((link, i) => {
    if (link.at.distanceToSquared(neck) > 25) link.at.copy(neck);
    const flutter = Math.sin(time * 6.5 - i * 0.9) * (0.35 + i * 0.09);
    link.at.x += (wind.x * 3.4 - motion.x * 0.05 + wind.z * flutter) * dt;
    link.at.z += (wind.z * 3.4 - motion.z * 0.05 - wind.x * flutter) * dt;
    link.at.y += (Math.sin(time * 5 + i * 0.8) * 0.6 - 1.5 + Math.hypot(wind.x, wind.z) * 2.1 + Math.min(1.7, Math.hypot(motion.x, motion.z) * 0.2)) * dt;
    reach.subVectors(link.at, lead).setLength(LINK);
    link.at.copy(lead).add(reach);
    link.at.y = Math.max(link.at.y, heightAt(link.at.x, link.at.z) + 0.1);
    // A ribbon's width stands across its run, and turns over a little as it flies.
    flat.set(-reach.z, 0.35 * Math.sin(time * 3 + i * 0.6) * LINK, reach.x).normalize();
    if (Math.abs(reach.y) > LINK * 0.8) flat.y = 0;
    face.crossVectors(flat, reach).normalize();
    const wide = lerp(0.17, 0.125, i / LINKS);
    [[lead, -1], [lead, 1], [link.at, -1], [link.at, 1]].forEach(([p, side], k) => {
      edge.copy(p).addScaledVector(flat, side * wide);
      position.setXYZ(i * 4 + k, edge.x, edge.y, edge.z);
      normal.setXYZ(i * 4 + k, face.x, face.y, face.z);
    });
    lead = link.at;
  });
  position.needsUpdate = true;
  normal.needsUpdate = true;
}

export function createWarden(scene) {
  const model = buildPim();
  scene.add(model.root, model.scarf);
  const pim = {
    model,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0,
    grounded: true, tiptoe: false, humming: false, stride: 0, airTime: 0, squash: 0, gliding: false, spread: 0,
    /** How fast the seed lets you down: less with a bigger one. */
    seedLift: 1,
    /** Set while something else moves Pim: riding, thrown by a sneeze, on a lift. */
    carried: false,
  };

  pim.placeAt = (x, z, heading = 0, y = null) => {
    Object.assign(pim, { x, z, y: y ?? floorAt(x, z, heightAt(x, z) + 1), vx: 0, vy: 0, vz: 0, heading, grounded: y === null });
  };

  /** One step on foot. `move` is the wished direction in the world, up to length 1. Returns events for sound and noise. */
  pim.walk = (dt, move, { tiptoe, jump, hum, glide }) => {
    const events = { landed: 0, step: false, jumped: false, bounced: false };
    pim.tiptoe = tiptoe;
    pim.humming = hum && pim.grounded;
    const surface = surfaceAt(pim.x, pim.z);
    const top = (tiptoe ? TIPTOE : WALK * lerp(1, surface.pace, 0.45)) * (pim.humming ? 0 : 1);
    const answer = pim.grounded ? 11 * lerp(0.35, 1, surface.grip) : 2.2;
    pim.vx = damp(pim.vx, move.x * top, answer, dt);
    pim.vz = damp(pim.vz, move.z * top, answer, dt);
    const speed = Math.hypot(pim.vx, pim.vz);
    if (speed > 0.4 && pim.grounded) pim.heading = dampAngle(pim.heading, Math.atan2(pim.vx, pim.vz), 12, dt);

    if (jump && pim.grounded) {
      pim.vy = JUMP * (1 + surface.bounce * 0.35);
      pim.grounded = false;
      events.jumped = true;
    }

    let nx = pim.x + pim.vx * dt;
    let nz = pim.z + pim.vz * dt;
    for (const t of trunksNear(nx, nz)) {
      const d = Math.hypot(nx - t.x, nz - t.z);
      const gap = t.r + 0.4;
      if (d < gap && d > 0.001) {
        nx = t.x + ((nx - t.x) / d) * gap;
        nz = t.z + ((nz - t.z) / d) * gap;
      }
    }
    // Too steep to climb: slide along the wall instead of up it.
    const here = floorAt(pim.x, pim.z, pim.y);
    const ahead = floorAt(nx, nz, pim.y);
    const run = Math.hypot(nx - pim.x, nz - pim.z);
    if (pim.grounded && run > 0.0001 && (ahead - here) / run > 1.75) {
      nx = lerp(pim.x, nx, 0.15);
      nz = lerp(pim.z, nz, 0.15);
    }
    pim.x = nx;
    pim.z = nz;

    const floor = floorAt(pim.x, pim.z, pim.y);
    if (pim.grounded) {
      if (floor < pim.y - 0.9) pim.grounded = false;
      else pim.y = floor;
    }
    if (!pim.grounded) {
      pim.airTime += dt;
      pim.vy -= GRAVITY * dt;
      // The seed held up: down you come, slowly, wherever you point, and her breath bears you along.
      // It opens once the fall is quick enough, and stays open for as long as it is held.
      pim.gliding = glide && pim.airTime > 0.45 && (pim.gliding || pim.vy < -3);
      if (pim.gliding) {
        windAt(pim.x, pim.z, wind);
        pim.vy = damp(pim.vy + GRAVITY * dt, -SINK * pim.seedLift + Math.min(1.6 * pim.seedLift, Math.hypot(wind.x, wind.z) * GUST), 8, dt);
        pim.vx = damp(pim.vx, move.x * 14 + wind.x * DRIFT, 1.6, dt);
        pim.vz = damp(pim.vz, move.z * 14 + wind.z * DRIFT, 1.6, dt);
      }
      pim.y += pim.vy * dt;
      if (pim.y <= floor) {
        pim.y = floor;
        pim.gliding = false;
        const hit = -pim.vy;
        const spring = surfaceAt(pim.x, pim.z).bounce;
        if (hit * spring > 3.2) {
          pim.vy = hit * spring;
          events.bounced = true;
        } else {
          pim.grounded = true;
          pim.vy = 0;
          events.landed = hit;
          pim.squash = clamp(hit / 22, 0, 0.45);
        }
        pim.airTime = 0;
      }
    } else pim.vy = 0;

    const before = Math.floor(pim.stride / Math.PI);
    if (pim.grounded) pim.stride += dt * (tiptoe ? speed * 2.7 : 3.2 + speed * 1.35) * (speed > 0.4 ? 1 : 0);
    events.step = pim.grounded && Math.floor(pim.stride / Math.PI) !== before;
    return events;
  };

  /** The staff goes along: planted when standing, swung with the step, carried level on tiptoe, held out in a fall. */
  function holdStaff(time, speed, swing) {
    const { staff, lantern, body } = model;
    const going = clamp(speed / 5, 0, 1);
    staff.visible = true;
    staff.position.set(0.52, (pim.tiptoe ? 0.34 : 0.02 + going * (0.1 + 0.1 * Math.max(0, swing))) + body.position.y * 0.6 + (pim.grounded ? 0 : 0.25), 0.36 + swing * 0.1);
    staff.rotation.set(pim.tiptoe ? 0.5 : swing * 0.16 + going * 0.1, 0, pim.grounded ? -0.07 : -0.5);
    lantern.rotation.set(Math.sin(time * 2.1) * 0.07 - swing * 0.24, 0, Math.sin(time * 1.7 + 1) * 0.08 + 0.07);
  }

  /** Pose the model for how Pim is moving now. */
  pim.pose = (dt, time, riding = null) => {
    const { root, body, head, limbs } = model;
    pim.squash = damp(pim.squash, 0, 9, dt);
    const speed = Math.hypot(pim.vx, pim.vz);
    if (riding) {
      // Sitting up at the head of the bed, one hand on the sheet.
      root.position.copy(riding.position);
      root.quaternion.copy(riding.quaternion);
      body.position.set(0, -0.08, 0);
      body.rotation.set(-0.12 - riding.lean * 0.1, 0, -riding.roll * 0.4);
      limbs.left.leg.rotation.set(-1.45, 0, -0.1);
      limbs.right.leg.rotation.set(-1.45, 0, 0.1);
      limbs.left.arm.rotation.set(-1.15 - riding.sail * 0.9, 0, 0.2);
      limbs.right.arm.rotation.set(-1.2 - riding.sail * 1.1, 0, -0.2);
      head.rotation.set(0.08, riding.look * 0.7, 0);
      model.staff.visible = false;
      model.seed.visible = false;
    } else {
      root.position.set(pim.x, pim.y, pim.z);
      root.rotation.set(0, pim.heading, 0);
      const swing = Math.sin(pim.stride) * clamp(speed / 4, 0, 1) * (pim.tiptoe ? 0.45 : 0.95);
      body.position.y = Math.abs(Math.cos(pim.stride)) * clamp(speed / 5, 0, 1) * (pim.tiptoe ? 0.03 : 0.1) - pim.squash * 0.3;
      body.rotation.set(clamp(speed * 0.02, 0, 0.18) + (pim.tiptoe ? 0.16 : 0) + (pim.humming ? -0.08 : 0), 0, Math.sin(pim.stride) * 0.04 + (pim.humming ? Math.sin(time * 2.4) * 0.09 : 0));
      if (pim.grounded) {
        limbs.left.leg.rotation.set(swing, 0, 0);
        limbs.right.leg.rotation.set(-swing, 0, 0);
        limbs.left.arm.rotation.set(-swing * 0.8 - (pim.tiptoe ? 0.7 : 0), 0, pim.tiptoe ? -0.6 : -0.12);
        // The hand on the staff: forward and out, following it as it is planted and drawn back.
        limbs.right.arm.rotation.set(-1.15 - swing * 0.22, 0, pim.tiptoe ? 0.5 : 0.42);
      } else if (pim.gliding) {
        // One hand up on the stem, the staff held out, legs trailing.
        const sway = Math.sin(time * 2.2) * 0.12;
        body.rotation.x = 0.1 + clamp(speed / 14, 0, 1) * 0.22;
        limbs.left.leg.rotation.set(0.62 + sway, 0, -0.06);
        limbs.right.leg.rotation.set(0.3 - sway, 0, 0.06);
        limbs.left.arm.rotation.set(-2.95, 0, 0.22);
        limbs.right.arm.rotation.set(-0.7, 0, 0.9);
      } else {
        const flail = Math.sin(time * 14) * clamp(pim.airTime - 0.7, 0, 1);
        limbs.left.leg.rotation.set(0.5 + flail * 0.4, 0, 0);
        limbs.right.leg.rotation.set(-0.35 - flail * 0.4, 0, 0);
        limbs.left.arm.rotation.set(flail, 0, -1.6 - flail * 0.4);
        limbs.right.arm.rotation.set(-flail, 0, 1.6 + flail * 0.4);
      }
      head.rotation.set(pim.humming ? -0.22 : Math.sin(time * 0.9) * 0.03, Math.sin(time * 0.43) * 0.12, 0);
      holdStaff(time, speed, swing);
      pim.spread = damp(pim.spread, pim.gliding && !pim.grounded ? 1 : 0, pim.gliding ? 9 : 16, dt);
      holdSeed(model.seed, pim.spread, { time, ahead: clamp(speed / 14, 0, 1) });
      body.scale.set(1 + pim.squash * 0.35, 1 - pim.squash * 0.5, 1 + pim.squash * 0.35);
    }
    trailScarf(model, dt, time, riding ? riding.motion : { x: pim.vx, z: pim.vz });
  };
  return pim;
}
