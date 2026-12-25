// The camera. It walks over Pim's shoulder, falls back behind the bed as it gathers speed, and opens its lens the
// faster you go. Stand still, and it does the opposite: it steps back and puts in a long lens, so that whatever is
// far off comes up large behind you. When she lifts her hand it opens wide, to take in the whole of her arm. The mouse
// always has the last word.
import * as THREE from 'three';
import { angleDelta, clamp, damp, lerp, smoothstep } from '../util/math.js';
import { trunksNear } from '../world/flora.js';
import { heightAt } from '../world/land.js';

/**
 * For each way of getting about: metres back through a plain lens, how high over the feet it looks, the lens (in
 * degrees), and the one it puts in at rest. `out` is how far over your head it looks, when what is underfoot is not
 * what there is to see. `low` is how far down in the picture your feet may come: 1 is its lower edge.
 */
const FRAMES = {
  foot: { back: 7.4, over: 1.7, lens: 54, rest: 44 },
  bed: { back: 10.6, over: 2.7, lens: 56, rest: 46 },
  fly: { back: 17, over: 2.7, lens: 58 },
  glide: { back: 12, over: 2.5, lens: 56 },
  lift: { back: 11, over: 1.7, lens: 56 },
  air: { back: 15, over: 1.7, lens: 60 },
  carried: { back: 16.5, over: 2.6, lens: 56, out: 4.2, low: 0.72 },
};
const LOW = 0.9;
/** Through the plain lens a frame is as wide as it always was; a longer one stands further back, and Pim stays as big as they are. */
const PLAIN = 58;
const half = (degrees) => Math.tan((degrees * Math.PI) / 360);
const stepBack = (lens) => half(PLAIN) / half(lens);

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
  const eye = new THREE.PerspectiveCamera(PLAIN, 1, 0.3, 4200);
  const chase = {
    eye,
    yaw: 0,
    pitch: 0.24,
    zoom: 1,
    /** Shaking, 0 to 1, fades by itself: landings, quakes, sneezes. */
    shake: 0,
    /** Seconds since the mouse last moved it. */
    idle: 9,
  };
  const target = new THREE.Vector3();
  const want = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let distance = 8;
  let lens = PLAIN;
  let clear = 1;
  let aside = 0;
  /** Seconds of standing still, and how far the long lens is in, 0 to 1. */
  let still = 0;
  let rest = 0;
  let gaze = 0;
  /** Seconds on her hand so far. */
  let carried = 0;
  let fresh = true;
  let glance = null;
  let swoop = null;

  /** Forget where the camera was: the next frame starts in place instead of flying there. */
  chase.cut = (yaw = chase.yaw, pitch = 0.24) => {
    chase.yaw = yaw;
    chase.pitch = pitch;
    fresh = true;
    glance = null;
    still = 0;
    rest = 0;
  };

  chase.resize = (width, height) => {
    eye.aspect = width / height;
    eye.updateProjectionMatrix();
  };

  /** Turn to look at something for a while: a point { x, y, z }. Whoever is walking, or looking round, keeps their own view. */
  chase.glance = (point, seconds) => { glance = { point, left: seconds }; };

  /** Fly here from wherever the camera is hanging now. */
  chase.swoop = (seconds) => {
    swoop = { t: 0, seconds, at: eye.position.clone(), turn: eye.quaternion.clone(), lens: eye.fov };
    fresh = true;
  };
  Object.defineProperty(chase, 'swooping', { get: () => swoop !== null });

  const ease = (key, to, rate, dt) => {
    const by = 1 - Math.exp(-rate * dt);
    chase[key] = key === 'yaw' ? chase.yaw + angleDelta(chase.yaw, to) * by : lerp(chase[key], to, by);
  };

  /** Where it turns by itself, once the mouse has been left alone for a while. */
  function turn(dt, who, pace) {
    const { mode, heading, speed } = who;
    if (glance) {
      glance.left -= dt;
      const { x, y, z } = glance.point;
      if (glance.left > 0 && chase.idle > 0.6 && !(mode === 'foot' && pace > 1)) {
        ease('yaw', Math.atan2(x - who.x, z - who.z), 2.4, dt);
        ease('pitch', clamp(-Math.atan2(y - who.y, Math.hypot(x - who.x, z - who.z)) * 0.5, -0.2, 0.2), 2, dt);
        return;
      }
      if (glance.left <= 0) glance = null;
    }
    if (mode === 'carried') {
      // Up on her hand, look where its fingers point, from high enough to see over the knuckles: first climb over
      // her arm, then swing round behind it.
      const back = smoothstep(0.6, 1.6, chase.idle);
      ease('pitch', 0.48, 5 * back, dt);
      ease('yaw', heading, lerp(0.5, 3.4, smoothstep(0.3, 1.2, carried)) * back, dt);
    } else if ((mode === 'bed' || mode === 'fly') && pace > 2.5) {
      const back = smoothstep(0.7, 2.2, chase.idle) * smoothstep(2, 9, pace);
      ease('yaw', speed < -1 ? heading + Math.PI : heading, 3.1 * back, dt);
      ease('pitch', mode === 'fly' ? 0.2 : 0.19, 1.4 * back, dt);
    } else if (mode === 'glide') {
      // Under the seed, look down over what lies ahead.
      const back = smoothstep(0.8, 2.4, chase.idle);
      ease('yaw', heading, 0.9 * back, dt);
      ease('pitch', 0.3, 1.1 * back, dt);
    } else if (mode === 'foot' && pace > 1 && chase.idle > 2.5) {
      ease('yaw', heading, 0.55 * Math.abs(Math.cos(angleDelta(chase.yaw, heading) / 2)), dt);
    } else if (rest > 0.02 && chase.idle > 2.5) {
      // At rest, the horizon comes down into the picture. Which way to look is yours to say.
      ease('pitch', 0.075, 1.1 * rest, dt);
    }
  }

  /** Never under the hill: how far the camera has to rise over whatever is between it and Pim. */
  function overTheHill() {
    let raise = 0;
    for (const t of [1, 0.75, 0.5]) {
      const [x, y, z] = ['x', 'y', 'z'].map((axis) => lerp(target[axis], eye.position[axis], t));
      raise = Math.max(raise, (heightAt(x, z) + 1.1 - y) / t);
    }
    return raise;
  }

  /** The highest point over your head it may look at from where it hangs, if your feet are to stay in the picture. */
  function highestLook(feet, low) {
    const away = Math.hypot(eye.position.x - target.x, eye.position.z - target.z);
    const down = Math.atan2(eye.position.y - feet, away);
    return eye.position.y - away * Math.tan(down - Math.atan(low * half(lens)));
  }

  /** `who` is { x, y, z, heading, speed, mode, awe }: `mode` is one of the FRAMES, `awe` is set while her hand is in the air. */
  chase.step = (dt, who, look) => {
    chase.idle += dt;
    if (Math.abs(look.x) + Math.abs(look.y) > 0.5) {
      chase.yaw -= look.x * 0.0026;
      chase.pitch = clamp(chase.pitch + look.y * 0.0021, -0.35, 1.25);
      chase.idle = 0;
    }
    if (look.wheel) chase.zoom = clamp(chase.zoom * (1 + look.wheel * 0.09), 0.6, 2.2);

    const frame = FRAMES[who.mode];
    const pace = Math.abs(who.speed);
    carried = who.mode === 'carried' ? carried + dt : 0;
    still =pace < 0.4 && frame.rest && !who.awe ? still + dt : 0;
    rest = damp(rest, smoothstep(0.6, 2.4, still) * smoothstep(0.55, 1, clear), still > 0 ? 1.5 : 3.4, dt);
    if (!fresh) turn(dt, who, pace);

    const open = frame.lens + smoothstep(10, 34, pace) * 14 + (who.awe ? 3 : 0);
    const wantLens = lerp(open, frame.rest ?? open, rest);
    lens = fresh ? wantLens : damp(lens, wantLens, who.mode === 'carried' ? 1.6 : 3, dt);
    const far = (frame.back + (who.mode === 'bed' ? pace * 0.13 : 0)) * chase.zoom;
    distance = fresh ? far : damp(distance, far, who.mode === 'carried' ? 1.5 : 2.6, dt);
    const back = distance * stepBack(lens);

    want.set(who.x, who.y + frame.over, who.z);
    // Her hand is faster than any camera: up there it is tied to it.
    if (fresh || carried > 0.5 || target.distanceTo(want) > 30) target.copy(want);
    else {
      const tied = lerp(16, 60, carried / 0.5);
      target.x = damp(target.x, want.x, tied, dt);
      target.z = damp(target.z, want.z, tied, dt);
      target.y = damp(target.y, want.y, carried ? tied : who.mode === 'air' ? 9 : 7, dt);
    }

    // On foot Pim walks a little left of the middle, to leave the view to the view.
    const wantAside = (who.mode === 'foot' ? 0.6 * (1 - rest) : who.mode === 'glide' ? 2.4 : 0) * chase.zoom;
    aside = fresh ? wantAside : damp(aside, wantAside, 2.4, dt);
    const flat = Math.cos(chase.pitch) * back;
    const sideX = -Math.cos(chase.yaw) * aside;
    const sideZ = Math.sin(chase.yaw) * aside;
    eye.position.set(target.x + sideX - Math.sin(chase.yaw) * flat, target.y + Math.sin(chase.pitch) * back, target.z + sideZ - Math.cos(chase.yaw) * flat);
    const raise = overTheHill();
    eye.position.y += Math.max(0, raise);
    // And look out over the slope, not down at it: the whole of her lies ahead.
    const out = raise * 0.7 + (frame.out ?? 0) * chase.zoom;
    gaze = fresh ? out : damp(gaze, out, frame.out ? 2 : 4, dt);
    // Nor inside a house: come in closer until nothing is in the way, then ease back out.
    const room = wayOut(target, eye.position);
    clear = fresh || room < clear ? room : damp(clear, room, 2.2, dt);
    if (clear < 1) {
      eye.position.lerpVectors(target, eye.position, clear);
      eye.position.y += 3.6 * smoothstep(0.5, 0.1, clear); // back to a wall: look down from above instead
    }

    chase.shake = Math.max(0, chase.shake - dt * 1.1);
    const s = chase.shake * chase.shake * 0.7;
    const now = performance.now() / 1000;
    const lookY = Math.min(target.y + gaze, highestLook(target.y - frame.over, frame.low ?? LOW));
    lookAt.set(target.x + sideX + Math.sin(now * 47) * s, lookY + Math.sin(now * 53 + 1) * s, target.z + sideZ + Math.sin(now * 41 + 2) * s);
    eye.lookAt(lookAt);
    let shown = lens;
    if (swoop) {
      swoop.t = Math.min(1, swoop.t + dt / swoop.seconds);
      const k = smoothstep(0, 1, smoothstep(0, 1, swoop.t));
      eye.position.lerpVectors(swoop.at, eye.position, k);
      eye.position.y = Math.max(eye.position.y, heightAt(eye.position.x, eye.position.z) + lerp(9, 1.1, k));
      eye.quaternion.slerpQuaternions(swoop.turn, eye.quaternion, k);
      shown = lerp(swoop.lens, lens, k);
      if (swoop.t >= 1) swoop = null;
    }
    if (Math.abs(shown - eye.fov) > 0.01) {
      eye.fov = shown;
      eye.updateProjectionMatrix();
    }
    fresh = false;
  };
  return chase;
}
