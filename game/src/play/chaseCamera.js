// The camera: over Pim's shoulder on foot, further back and wider the faster the bed goes. The mouse
// looks around; leave it alone on the bed and it drifts back behind.
import * as THREE from 'three';
import { angleDelta, clamp, damp, lerp, smoothstep } from '../util/math.js';
import { trunksNear } from '../world/flora.js';
import { heightAt } from '../world/land.js';

/** Anything this wide is a building; thinner things are trees, and may pass between. */
const BUILDING = 2.2;
const ROOF = 11;

/** How much of the way from `from` to `to` is free of buildings, 0.04 to 1. */
function wayOut(from, to) {
  for (let i = 1; i <= 14; i += 1) {
    const t = i / 14;
    const x = lerp(from.x, to.x, t);
    const z = lerp(from.z, to.z, t);
    if (lerp(from.y, to.y, t) > heightAt(x, z) + ROOF) continue;
    for (const thing of trunksNear(x, z)) {
      if (thing.r > BUILDING && Math.hypot(x - thing.x, z - thing.z) < thing.r + 0.35) return Math.max(0.04, (i - 1) / 14);
    }
  }
  return 1;
}

export function createChaseCamera() {
  const eye = new THREE.PerspectiveCamera(58, 1, 0.3, 4200);
  const chase = {
    eye,
    yaw: 0,
    pitch: 0.24,
    zoom: 1,
    /** Shaking, 0 to 1, fades by itself: landings, quakes, sneezes. */
    shake: 0,
    idle: 9,
  };
  const target = new THREE.Vector3();
  const want = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let distance = 8;
  let clear = 1;
  let fresh = true;

  /** Forget where the camera was: the next frame starts in place instead of flying there. */
  chase.cut = (yaw = chase.yaw, pitch = 0.24) => {
    chase.yaw = yaw;
    chase.pitch = pitch;
    fresh = true;
  };

  chase.resize = (width, height) => {
    eye.aspect = width / height;
    eye.updateProjectionMatrix();
  };

  /** `who` is { x, y, z, heading, speed, mode } with mode one of foot, bed, air, fly, lift. */
  chase.step = (dt, who, look) => {
    chase.idle += dt;
    if (Math.abs(look.x) + Math.abs(look.y) > 0.5) {
      chase.yaw -= look.x * 0.0026;
      chase.pitch = clamp(chase.pitch + look.y * 0.0021, -0.35, 1.25);
      chase.idle = 0;
    }
    if (look.wheel) chase.zoom = clamp(chase.zoom * (1 + look.wheel * 0.09), 0.6, 2.2);

    const riding = who.mode === 'bed' || who.mode === 'fly';
    const pace = Math.abs(who.speed);
    if (riding && pace > 2.5) {
      const back = smoothstep(0.7, 2.2, chase.idle) * smoothstep(2, 9, pace);
      const behind = who.speed < -1 ? who.heading + Math.PI : who.heading;
      chase.yaw += angleDelta(chase.yaw, behind) * (1 - Math.exp(-3.1 * back * dt));
      chase.pitch = lerp(chase.pitch, who.mode === 'fly' ? 0.2 : 0.23, 1 - Math.exp(-1.4 * back * dt));
    } else if (who.mode === 'foot' && pace > 1 && chase.idle > 2.5) {
      chase.yaw += angleDelta(chase.yaw, who.heading) * (1 - Math.exp(-0.55 * dt)) * Math.abs(Math.cos(angleDelta(chase.yaw, who.heading) / 2));
    }

    const far = { foot: 7.4, lift: 11, air: 15, bed: 10.6 + pace * 0.13, fly: 17 }[who.mode] * chase.zoom;
    distance = fresh ? far : damp(distance, far, 2.6, dt);
    const lift = riding ? 2.7 : 1.7;
    want.set(who.x, who.y + lift, who.z);
    if (fresh) target.copy(want);
    else {
      target.x = damp(target.x, want.x, 16, dt);
      target.z = damp(target.z, want.z, 16, dt);
      target.y = damp(target.y, want.y, who.mode === 'air' ? 9 : 7, dt);
      if (target.distanceTo(want) > 30) target.copy(want);
    }

    const flat = Math.cos(chase.pitch) * distance;
    eye.position.set(target.x - Math.sin(chase.yaw) * flat, target.y + Math.sin(chase.pitch) * distance, target.z - Math.cos(chase.yaw) * flat);
    // Never under the hill: rise over whatever is between the camera and Pim.
    let raise = 0;
    for (const t of [1, 0.75, 0.5]) {
      const px = lerp(target.x, eye.position.x, t);
      const pz = lerp(target.z, eye.position.z, t);
      const py = lerp(target.y, eye.position.y, t);
      raise = Math.max(raise, (heightAt(px, pz) + 1.1 - py) / t);
    }
    eye.position.y += Math.max(0, raise);
    // Nor inside a house: come in closer until nothing is in the way, then ease back out.
    const open = wayOut(target, eye.position);
    clear = fresh || open < clear ? open : damp(clear, open, 2.2, dt);
    if (clear < 1) {
      eye.position.lerpVectors(target, eye.position, clear);
      eye.position.y += 3.6 * smoothstep(0.5, 0.1, clear); // back to a wall: look down from above instead
    }

    chase.shake = Math.max(0, chase.shake - dt * 1.1);
    const s = chase.shake * chase.shake * 0.7;
    const now = performance.now() / 1000;
    lookAt.set(target.x + Math.sin(now * 47) * s, target.y + Math.sin(now * 53 + 1) * s, target.z + Math.sin(now * 41 + 2) * s);
    eye.lookAt(lookAt);
    const fov = 58 + smoothstep(10, 34, pace) * 13;
    const next = fresh ? fov : damp(eye.fov, fov, 3, dt);
    if (Math.abs(next - eye.fov) > 0.01) {
      eye.fov = next;
      eye.updateProjectionMatrix();
    }
    fresh = false;
  };
  return chase;
}
