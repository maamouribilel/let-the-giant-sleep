// Pim, the night warden: a yellow coat, a thimble for a hat and a long red scarf. Walks, tiptoes,
// jumps, hums. The scarf is a little chain of links dragged by the wind, so it shows the breath too.
import * as THREE from 'three';
import { windAt } from '../giant/breath.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, bend, box, lathe, piece, stitch, tube } from '../render/shapes.js';
import { clamp, damp, dampAngle, lerp } from '../util/math.js';
import { surfaceAt, heightAt } from '../world/land.js';
import { floorAt } from '../world/landmarks.js';
import { trunksNear } from '../world/flora.js';

const WALK = 7.4;
const TIPTOE = 2.7;
const JUMP = 8.2;
const GRAVITY = 21;
const LINKS = 9;
const COAT = '#f0b429';
const SKIN = '#e8b48c';

export function buildPim() {
  const material = cloth({ vertexColors: true }, { still: true, backlit: 0.12 });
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
  body.add(part([
    piece(lathe([[0.02, 0.45], [0.44, 0.46], [0.42, 0.6], [0.31, 1.08], [0.22, 1.24], [0, 1.27]], 14), COAT, { shade: 0.25 }),
    piece(box(0.05, 0.62, 0.02), '#a8751a', { at: [0, 0.82, 0.37], turn: [-0.2, 0, 0] }),
    piece(ball(0.035, 1), '#7a4a1c', { at: [0.07, 0.98, 0.33] }), piece(ball(0.035, 1), '#7a4a1c', { at: [0.07, 0.8, 0.38] }), piece(ball(0.035, 1), '#7a4a1c', { at: [0.07, 0.62, 0.42] }),
    piece(box(0.3, 0.28, 0.15), '#7c5334', { at: [0, 0.86, -0.36], turn: [0.2, 0, 0] }),
  ]));
  const head = new THREE.Group();
  head.position.y = 1.3;
  head.add(part([
    piece(ball(0.27, 2), SKIN, { at: [0, 0.18, 0], size: [1, 0.98, 0.96] }),
    piece(ball(0.036, 1), '#1c1512', { at: [-0.095, 0.2, 0.25] }), piece(ball(0.036, 1), '#1c1512', { at: [0.095, 0.2, 0.25] }),
    piece(ball(0.05, 1), '#dd8f70', { at: [0, 0.13, 0.275] }),
    piece(ball(0.05, 1), '#e39a80', { at: [-0.16, 0.12, 0.21], size: [1, 0.6, 0.5] }), piece(ball(0.05, 1), '#e39a80', { at: [0.16, 0.12, 0.21], size: [1, 0.6, 0.5] }),
    piece(bend(ball(0.28, 2), (v) => { if (v.z > 0.03) v.z = 0.03; }), '#6b3a1d', { at: [0, 0.18, -0.03] }),
  ]));
  const hat = new THREE.Mesh(stitch([
    piece(lathe([[0.36, 0], [0.37, 0.04], [0.31, 0.07], [0.285, 0.3], [0.22, 0.41], [0.1, 0.45], [0, 0.455]], 18), '#e2b457', { at: [0, 0.27, 0], shade: 0.2 }),
    ...Array.from({ length: 20 }, (_, i) => piece(ball(0.021, 0), '#a97c2c', { at: [Math.sin(i * 0.63) * 0.297, 0.41 + (i % 2) * 0.085, Math.cos(i * 0.63) * 0.297] })),
  ]), material);
  hat.castShadow = true;
  hat.customDepthMaterial = shadow;
  head.add(hat);
  body.add(head);

  const limbs = {};
  for (const side of [-1, 1]) {
    const arm = part([bar([0, 0, 0], [side * 0.1, -0.42, 0.03], 0.085, COAT), piece(ball(0.085, 1), SKIN, { at: [side * 0.11, -0.48, 0.04] })]);
    arm.position.set(side * 0.27, 1.13, 0);
    const leg = part([bar([0, 0, 0], [0, -0.36, 0], 0.095, '#3a4a6b'), piece(ball(0.14, 1), '#5b3a26', { at: [0, -0.42, 0.06], size: [0.85, 0.62, 1.35] })]);
    leg.position.set(side * 0.14, 0.5, 0);
    body.add(arm, leg);
    limbs[side === 1 ? 'right' : 'left'] = { arm, leg };
  }

  // Scarf: a wrap at the neck, then links that trail in the wind (placed in the world, not on the body).
  body.add(part([piece(tube(0.25, 0.28, 0.16, 12), '#d43b3b', { at: [0, 1.27, 0] })]));
  const scarf = new THREE.Group();
  const links = Array.from({ length: LINKS }, (_, i) => {
    const link = part([piece(box(0.22 - i * 0.008, 0.05, 0.3), i % 3 === 2 ? '#f1e2c4' : '#d43b3b')]);
    scarf.add(link);
    return { mesh: link, at: new THREE.Vector3() };
  });
  return { root, body, head, limbs, scarf, links };
}

const wind = { x: 0, z: 0 };
const neck = new THREE.Vector3();
const reach = new THREE.Vector3();

/** Drag the scarf's links after the neck. */
export function trailScarf(model, dt, time, motion) {
  model.body.updateWorldMatrix(true, false);
  neck.set(0, 1.26, -0.22).applyMatrix4(model.body.matrixWorld);
  windAt(neck.x, neck.z, wind);
  let lead = neck;
  model.links.forEach((link, i) => {
    if (link.at.distanceToSquared(neck) > 25) link.at.copy(neck);
    link.at.x += (wind.x * 3.4 - motion.x * 0.05) * dt;
    link.at.z += (wind.z * 3.4 - motion.z * 0.05) * dt;
    link.at.y += (Math.sin(time * 5 + i * 0.8) * 0.5 - 1.7 + Math.hypot(wind.x, wind.z) * 1.9 + Math.min(1.4, Math.hypot(motion.x, motion.z) * 0.12)) * dt;
    reach.subVectors(link.at, lead).setLength(0.27);
    link.at.copy(lead).add(reach);
    link.at.y = Math.max(link.at.y, heightAt(link.at.x, link.at.z) + 0.08);
    link.mesh.position.copy(link.at).lerp(lead, 0.5);
    link.mesh.lookAt(lead);
    lead = link.at;
  });
}

export function createWarden(scene) {
  const model = buildPim();
  scene.add(model.root, model.scarf);
  const pim = {
    model,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0,
    grounded: true, tiptoe: false, humming: false, stride: 0, airTime: 0, squash: 0,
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
      // Coat held open: down you come, slowly, and wherever you point.
      pim.gliding = glide && pim.airTime > 0.45 && pim.vy < -3;
      if (pim.gliding) {
        pim.vy = damp(pim.vy, -4.4, 8, dt);
        pim.vx = damp(pim.vx, move.x * 14, 1.6, dt);
        pim.vz = damp(pim.vz, move.z * 14, 1.6, dt);
      }
      pim.y += pim.vy * dt;
      if (pim.y <= floor) {
        pim.y = floor;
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
    } else {
      root.position.set(pim.x, pim.y, pim.z);
      root.rotation.set(0, pim.heading, 0);
      const swing = Math.sin(pim.stride) * clamp(speed / 4, 0, 1) * (pim.tiptoe ? 0.45 : 0.95);
      body.position.y = Math.abs(Math.cos(pim.stride)) * clamp(speed / 5, 0, 1) * (pim.tiptoe ? 0.03 : 0.1) - pim.squash * 0.3;
      body.rotation.set(clamp(speed * 0.02, 0, 0.18) + (pim.tiptoe ? 0.16 : 0) + (pim.humming ? -0.08 : 0), 0, Math.sin(pim.stride) * 0.04 + (pim.humming ? Math.sin(time * 2.4) * 0.09 : 0));
      if (pim.grounded) {
        limbs.left.leg.rotation.set(swing, 0, 0);
        limbs.right.leg.rotation.set(-swing, 0, 0);
        limbs.left.arm.rotation.set(-swing * 0.8 - (pim.tiptoe ? 0.7 : 0), 0, pim.tiptoe ? -0.6 : -0.08);
        limbs.right.arm.rotation.set(swing * 0.8 - (pim.tiptoe ? 0.7 : 0), 0, pim.tiptoe ? 0.6 : 0.08);
      } else {
        const flail = Math.sin(time * 14) * clamp(pim.airTime - 0.7, 0, 1);
        limbs.left.leg.rotation.set(0.5 + flail * 0.4, 0, 0);
        limbs.right.leg.rotation.set(-0.35 - flail * 0.4, 0, 0);
        limbs.left.arm.rotation.set(flail, 0, -1.6 - flail * 0.4);
        limbs.right.arm.rotation.set(-flail, 0, 1.6 + flail * 0.4);
      }
      head.rotation.set(pim.humming ? -0.22 : Math.sin(time * 0.9) * 0.03, Math.sin(time * 0.43) * 0.12, 0);
      body.scale.set(1 + pim.squash * 0.35, 1 - pim.squash * 0.5, 1 + pim.squash * 0.35);
    }
    trailScarf(model, dt, time, riding ? riding.motion : { x: pim.vx, z: pim.vz });
  };
  return pim;
}
