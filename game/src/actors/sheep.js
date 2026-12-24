// The sheep she counts to fall asleep. A lost one stands and grazes; hum near it and it trots after
// you, hops onto the bed, and rides there in a heap until you reach the Counting Fence.
import * as THREE from 'three';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, piece, stitch } from '../render/shapes.js';
import { clamp, damp, dampAngle, seededRandom, smoothstep } from '../util/math.js';
import { heightAt } from '../world/land.js';

const WOOL = '#fbf4e6';
const FACE = '#2b2430';

function woolly() {
  const random = seededRandom(77);
  const pieces = [piece(ball(0.62, 2), WOOL, { at: [0, 0.98, -0.05], size: [1, 0.86, 1.28], shade: 0.35 })];
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.4;
    const h = 1 - (i / 25) * 1.7;
    const r = Math.sqrt(Math.max(0, 1 - h * h));
    pieces.push(piece(ball(0.25 + random() * 0.09, 1), WOOL, { at: [Math.cos(a) * r * 0.55, 0.98 + h * 0.47, -0.05 + Math.sin(a) * r * 0.74], shade: 0.22 }));
  }
  pieces.push(piece(ball(0.16, 1), WOOL, { at: [0, 1.08, -0.95] }));
  return pieces;
}

let shared = null;
function parts() {
  if (shared) return shared;
  shared = {
    body: stitch(woolly()),
    head: stitch([
      piece(ball(0.27, 2), FACE, { at: [0, 0, 0.14], size: [0.8, 0.92, 1.2] }), piece(ball(0.22, 1), WOOL, { at: [0, 0.24, 0.0], size: [1.1, 0.8, 1] }),
      piece(ball(0.12, 1), FACE, { at: [0.3, 0.1, 0.0], size: [1.5, 0.45, 0.8], turn: [0, 0, -0.4] }), piece(ball(0.12, 1), FACE, { at: [-0.3, 0.1, 0.0], size: [1.5, 0.45, 0.8], turn: [0, 0, 0.4] }),
      piece(ball(0.052, 1), '#ffffff', { at: [0.12, 0.09, 0.4] }), piece(ball(0.052, 1), '#ffffff', { at: [-0.12, 0.09, 0.4] }),
      piece(ball(0.026, 1), '#000000', { at: [0.125, 0.085, 0.446] }), piece(ball(0.026, 1), '#000000', { at: [-0.125, 0.085, 0.446] }),
    ]),
    leg: stitch([bar([0, 0, 0], [0, -0.55, 0], 0.075, FACE, 6)]),
    bell: stitch([piece(ball(0.1, 1), '#e0a93f', { at: [0, -0.26, 0.2] })]),
    material: cloth({ vertexColors: true }, { still: true, backlit: 0.25 }),
    shadow: shadowCloth({ still: true }),
  };
  return shared;
}

export function createSheep(scene, x, z, heading = 0) {
  const p = parts();
  const mesh = (geometry) => {
    const m = new THREE.Mesh(geometry, p.material);
    m.castShadow = true;
    m.customDepthMaterial = p.shadow;
    return m;
  };
  const root = new THREE.Group();
  const body = mesh(p.body);
  const head = mesh(p.head);
  head.position.set(0, 1.18, 0.86);
  head.add(mesh(p.bell));
  const legs = [[-0.28, 0.42], [0.28, 0.42], [-0.28, -0.5], [0.28, -0.5]].map(([lx, lz]) => {
    const leg = mesh(p.leg);
    leg.position.set(lx, 0.6, lz);
    root.add(leg);
    return leg;
  });
  root.add(body, head);
  scene.add(root);

  const sheep = { root, x, z, y: heightAt(x, z), heading, state: 'lost', seat: 0, hop: 0, hopFrom: new THREE.Vector3(), stride: 0, speed: 0, mood: 0, blink: x % 5 };

  const legsAt = (swing) => legs.forEach((leg, i) => { leg.rotation.x = Math.sin(sheep.stride + (i === 0 || i === 3 ? 0 : Math.PI)) * swing; });

  /** Graze where it stands; look up when someone hums. */
  sheep.graze = (dt, time, listening) => {
    sheep.mood = damp(sheep.mood, listening ? 1 : 0, 4, dt);
    sheep.y = heightAt(sheep.x, sheep.z);
    root.position.set(sheep.x, sheep.y + Math.abs(Math.sin(time * 5)) * 0.12 * sheep.mood, sheep.z);
    root.rotation.set(0, sheep.heading + Math.sin(time * 0.3 + sheep.blink) * 0.3, 0);
    head.rotation.x = 0.75 * (1 - sheep.mood) * smoothstep(-0.3, 0.3, Math.sin(time * 0.5 + sheep.blink)) + Math.sin(time * 6) * 0.04;
    legsAt(0);
  };

  /** Trot toward a point. Returns the distance left. */
  sheep.trot = (dt, tx, tz, pace = 8) => {
    const dx = tx - sheep.x;
    const dz = tz - sheep.z;
    const far = Math.hypot(dx, dz);
    sheep.speed = damp(sheep.speed, far > 0.6 ? pace : 0, 6, dt);
    if (far > 0.05) {
      sheep.heading = dampAngle(sheep.heading, Math.atan2(dx, dz), 9, dt);
      const go = Math.min(far, sheep.speed * dt);
      sheep.x += (dx / far) * go;
      sheep.z += (dz / far) * go;
    }
    sheep.stride += sheep.speed * dt * 2.6;
    sheep.y = heightAt(sheep.x, sheep.z);
    root.position.set(sheep.x, sheep.y + Math.abs(Math.sin(sheep.stride)) * 0.22, sheep.z);
    root.rotation.set(Math.sin(sheep.stride) * 0.09, sheep.heading, 0);
    head.rotation.x = -0.1;
    legsAt(0.8);
    return far;
  };

  /** Begin a hop to somewhere else; `along` then carries it there in an arc. */
  sheep.leap = () => {
    sheep.hop = 0;
    sheep.hopFrom.copy(root.position);
  };
  sheep.arc = (dt, tx, ty, tz, seconds, height) => {
    sheep.hop = clamp(sheep.hop + dt / seconds, 0, 1);
    const t = sheep.hop;
    root.position.set(sheep.hopFrom.x + (tx - sheep.hopFrom.x) * t, sheep.hopFrom.y + (ty - sheep.hopFrom.y) * t + Math.sin(t * Math.PI) * height, sheep.hopFrom.z + (tz - sheep.hopFrom.z) * t);
    sheep.x = root.position.x;
    sheep.z = root.position.z;
    root.rotation.x = Math.sin(t * Math.PI * 2) * -0.5;
    legs.forEach((leg, i) => { leg.rotation.x = i < 2 ? -0.9 : 0.9; });
    return t >= 1;
  };

  /** Ride in the heap on the bed, at a seat given in the bed's own space. */
  sheep.ride = (time, position, quaternion) => {
    root.position.copy(position);
    root.quaternion.copy(quaternion);
    root.rotateY(sheep.seat * 2.1);
    root.translateY(-0.42 + Math.sin(time * 3 + sheep.seat) * 0.03);
    legs.forEach((leg) => { leg.rotation.x = -1.4; });
    head.rotation.x = Math.sin(time * 1.3 + sheep.seat * 2) * 0.12;
    sheep.x = position.x;
    sheep.z = position.z;
  };
  return sheep;
}
