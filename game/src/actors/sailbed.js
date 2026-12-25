// The sail-bed: a small brass bed on four wheels, with pedals under the quilt and a sheet for a
// sail. Pedals will take it anywhere, slowly. The sheet, raised while the giant's breath runs the
// way you are pointing, will take it as fast as you dare.
import * as THREE from 'three';
import { windAt } from '../giant/herBreath.js';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bar, bend, box, piece, ring, stitch, tube } from '../render/shapes.js';
import { clamp, damp, lerp, smoothstep } from '../util/math.js';
import { surfaceAt, slopeAt } from '../world/land.js';
import { BRASS_GLSL, floorAt } from '../world/landmarks.js';
import { trunksNear } from '../world/flora.js';
import { createTrimmings } from './bedTrimmings.js';

const GRAVITY = 19;
const PEDAL_SPEED = 13.5;
const SAIL_SPEED = 33;
/** Rise over run: past this the wheels give up. */
const STEEPEST_CLIMB = 1.9;
const WHEEL = { across: 0.98, along: 1.2, radius: 0.46 };
const SAIL = { width: 3.3, height: 3.1, foot: 1.75, columns: 14, rows: 9 };
const BRASS = '#dba846';

function buildBed() {
  const plain = cloth({ vertexColors: true, side: THREE.DoubleSide }, { still: true });
  const brassy = cloth({ vertexColors: true }, { still: true, color: BRASS_GLSL });
  const shadow = shadowCloth({ still: true });
  const part = (pieces, material = plain) => {
    const mesh = new THREE.Mesh(stitch(pieces), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = shadow;
    return mesh;
  };
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);

  const railEnd = (z, height) => {
    const pieces = [];
    for (const s of [-1, 1]) pieces.push(bar([s * 0.92, 0.42, z], [s * 0.92, height, z], 0.055, BRASS), piece(ball(0.1, 2), BRASS, { at: [s * 0.92, height + 0.05, z] }));
    pieces.push(piece(ring(0.92, 0.05, 7, 18, Math.PI), BRASS, { at: [0, height - 0.06, z], size: [1, 0.42, 1] }), bar([-0.92, height - 0.06, z], [0.92, height - 0.06, z], 0.036, BRASS));
    for (const x of [-0.55, -0.18, 0.18, 0.55]) pieces.push(bar([x, 0.6, z], [x, height - 0.06 + 0.36 * Math.sqrt(1 - (x / 0.92) ** 2), z], 0.028, BRASS));
    return pieces;
  };
  hull.add(part([...railEnd(-1.72, 1.65), ...railEnd(1.66, 1.12), bar([-0.92, 0.55, -1.7], [-0.92, 0.55, 1.66], 0.05, BRASS), bar([0.92, 0.55, -1.7], [0.92, 0.55, 1.66], 0.05, BRASS)], brassy));

  // Bedding: a mattress, a patched cover that hangs over the sides, a pillow, a folded sheet.
  const bedding = [piece(box(1.72, 0.3, 3.3), '#efe6d4', { at: [0, 0.72, 0], shade: 0.25 }), piece(bend(box(1.2, 0.26, 0.62), (v) => { v.y *= 1 - 0.45 * (v.x / 0.62) ** 2; }), '#fffaf0', { at: [0, 0.98, -1.3], turn: [0.16, 0, 0], shade: 0.12 }), piece(box(1.84, 0.07, 0.34), '#fbf3e4', { at: [0, 0.9, -0.72] })];
  const patches = ['#c4553c', '#e0a63a', '#2f8088', '#8db072', '#7d4b7c', '#e39090', '#2f4d74', '#efe0bf'];
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const color = patches[(r * 3 + c * 5 + (r % 2)) % patches.length];
      const z = -0.36 + r * 0.44;
      bedding.push(piece(box(0.44, 0.07, 0.42), color, { at: [-0.66 + c * 0.44, 0.905 + ((r + c) % 2) * 0.008, z] }));
      if (c === 0 || c === 3) bedding.push(piece(box(0.05, 0.36, 0.42), color, { at: [(c === 0 ? -1 : 1) * 0.9, 0.74, z], shade: 0.35 }));
    }
  }
  bedding.push(piece(tube(0.05, 0.065, 5.1, 8), '#8a5a38', { at: [0, 3.2, 1.0] }), piece(ball(0.1, 1), BRASS, { at: [0, 5.8, 1.0] }));
  hull.add(part(bedding));

  // Lantern on a crook at the back.
  hull.add(part([bar([0.92, 1.7, -1.72], [1.0, 2.7, -1.78], 0.03, '#4d4a55'), bar([1.0, 2.7, -1.78], [1.22, 2.76, -1.86], 0.03, '#4d4a55'), piece(tube(0.09, 0.15, 0.1, 8), '#4d4a55', { at: [1.22, 2.66, -1.86] })]));
  const lantern = new THREE.Mesh(ball(0.15, 2), cloth({ color: '#ffd27a' }, { still: true, color: 'emissiveExtra += vec3(1.0, 0.62, 0.24) * mix(0.9, 2.6, uNight);' }));
  lantern.position.set(1.22, 2.5, -1.86);
  hull.add(lantern);
  const light = new THREE.PointLight('#ffc07a', 0, 30, 1.25);
  light.position.set(1.5, 2.9, -2.6);
  hull.add(light);

  const wheels = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const pieces = [piece(ring(WHEEL.radius - 0.05, 0.055, 7, 22), '#5b3a26', { turn: [0, Math.PI / 2, 0] }), piece(ring(WHEEL.radius - 0.1, 0.03, 5, 22), BRASS, { turn: [0, Math.PI / 2, 0] }), piece(tube(0.08, 0.08, 0.2, 8), BRASS, { turn: [0, 0, Math.PI / 2] })];
    for (let s = 0; s < 4; s += 1) {
      const a = (s / 4) * Math.PI;
      const y = Math.cos(a) * (WHEEL.radius - 0.08);
      const w = Math.sin(a) * (WHEEL.radius - 0.08);
      pieces.push(bar([0, y, w], [0, -y, -w], 0.022, BRASS, 5));
    }
    const steer = new THREE.Group();
    steer.position.set(x * WHEEL.across, WHEEL.radius, z * WHEEL.along);
    const wheel = part(pieces, brassy);
    steer.add(wheel);
    root.add(steer);
    wheels.push({ steer, wheel, front: z > 0, x, z });
  }

  // The sheet. Its points are moved here each frame, so it can fill either way and be hauled down.
  const geometry = new THREE.PlaneGeometry(SAIL.width, SAIL.height, SAIL.columns, SAIL.rows);
  const sheet = new THREE.Mesh(geometry, cloth({ side: THREE.DoubleSide }, {
    still: true,
    backlit: 1.5,
    vertexHeader: 'varying vec2 vSheet;',
    vertex: 'vSheet = uv;',
    header: 'varying vec2 vSheet;',
    color: /* glsl */ `
      float stripe = step(0.5, fract(vSheet.x * 4.5 + 0.25));
      diffuseColor.rgb = mix(vec3(0.93, 0.86, 0.73), vec3(0.70, 0.07, 0.06), stripe);
      vec2 d = (vSheet - vec2(0.5, 0.56)) * vec2(1.0, 0.94);
      float moon = smoothstep(0.175, 0.17, length(d)) * smoothstep(0.135, 0.14, length(d - vec2(0.062, 0.034)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.17, 0.34), smoothstep(0.25, 0.245, length(d)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.86, 0.45), moon);
      float hem = min(min(vSheet.x, 1.0 - vSheet.x), min(vSheet.y, 1.0 - vSheet.y));
      diffuseColor.rgb *= mix(0.75, 1.0, smoothstep(0.012, 0.03, hem));`,
  }));
  sheet.castShadow = true;
  sheet.customDepthMaterial = shadow;
  sheet.frustumCulled = false;
  const yard = part([bar([-SAIL.width / 2 - 0.1, 0, 0], [SAIL.width / 2 + 0.1, 0, 0], 0.045, '#8a5a38')]);
  hull.add(sheet, yard);
  const trimmings = createTrimmings({ hull, wheels }, part);
  return { root, hull, wheels, sheet, yard, light, trimmings, rest: Float32Array.from(geometry.attributes.position.array) };
}

/** How much larger the bigger sheet is than the first one. */
const BIGGER = 1.18;

/** Haul the sheet up or down and let it belly out. `fill` runs from -1 (aback) to 1 (full). */
function shapeSail(model, raised, fill, time, size) {
  const p = model.sheet.geometry.attributes.position;
  const height = lerp(0.16, SAIL.height * size, raised);
  const top = SAIL.foot + lerp(0.5, SAIL.height * (1 + (size - 1) * 0.7), raised);
  const slack = 1 - Math.min(1, Math.abs(fill) * 1.4);
  for (let i = 0; i < p.count; i += 1) {
    const u = model.rest[i * 3] / SAIL.width + 0.5;
    const v = model.rest[i * 3 + 1] / SAIL.height + 0.5;
    const belly = Math.sin(u * Math.PI) * Math.sin(Math.min(1, (1 - v) * 0.86 + 0.12) * Math.PI);
    const flap = Math.sin(time * 13 + u * 5 + v * 6) * 0.13 * slack * (1 - v) * raised;
    const furl = (1 - raised) * 0.09 * Math.sin(v * 40);
    p.setXYZ(i, model.rest[i * 3] * size * (1 - 0.09 * Math.abs(fill) * belly), top - (1 - v) * height, 1.08 + belly * fill * 1.15 * raised + flap + furl);
  }
  p.needsUpdate = true;
  model.sheet.geometry.computeVertexNormals();
  model.yard.position.set(0, top, 1.05);
  model.yard.scale.x = size;
}

const wind = { x: 0, z: 0 };
const forward = new THREE.Vector3();
const upward = new THREE.Vector3();
const sideways = new THREE.Vector3();
const basis = new THREE.Matrix4();
const aim = new THREE.Quaternion();

export function createSailbed(scene) {
  const model = buildBed();
  scene.add(model.root);
  const bed = {
    model,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0,
    grounded: true, steer: 0, speed: 0, sail: 0, fill: 0, lean: 0, spin: 0, airTime: 0, pull: 0,
    /** What the lost buttons have bought: a bigger sheet, felt tyres, springs, goose-down. */
    /** What the lost buttons have bought so far, by name. */
    gear: {},
    /** Extra weight on the rope behind, as a share of the bed's own drive. */
    towing: 0,
    flying: false,
  };

  bed.placeAt = (x, z, heading) => {
    Object.assign(bed, { x, z, y: floorAt(x, z, 1e4), heading, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, sail: 0 });
    bed.y = floorAt(x, z, -1e4);
    settle(1);
  };

  function settle(blend) {
    // Tilt to the ground under the four wheels.
    const s = Math.sin(bed.heading);
    const c = Math.cos(bed.heading);
    if (bed.grounded) {
      const at = (across, along) => floorAt(bed.x + c * across + s * along, bed.z - s * across + c * along, bed.y + 1);
      const fl = at(WHEEL.across, WHEEL.along);
      const fr = at(-WHEEL.across, WHEEL.along);
      const bl = at(WHEEL.across, -WHEEL.along);
      const br = at(-WHEEL.across, -WHEEL.along);
      const rise = clamp((fl + fr - bl - br) / (4 * WHEEL.along), -1.3, 1.3);
      const tilt = clamp((fl + bl - fr - br) / (4 * WHEEL.across), -1, 1);
      forward.set(s, rise, c).normalize();
      sideways.set(c, tilt, -s).normalize();
    } else {
      const flat = Math.hypot(bed.vx, bed.vz);
      forward.set(s, clamp(bed.vy / Math.max(flat, 8), -0.6, 0.6) * 0.7, c).normalize();
      sideways.set(c, bed.flying ? -bed.steer * 0.45 : 0, -s).normalize();
    }
    upward.crossVectors(forward, sideways).normalize();
    sideways.crossVectors(upward, forward);
    basis.makeBasis(sideways, upward, forward);
    aim.setFromRotationMatrix(basis);
    model.root.quaternion.slerp(aim, blend);
    model.root.position.set(bed.x, bed.y, bed.z);
  }

  /** One step of riding. `controls`: throttle -1..1, steer -1..1, sail held, hop pressed. */
  bed.roll = (dt, controls) => {
    const events = { landed: 0, crashed: 0, hopped: false, caught: false, jolt: 0 };
    const surface = surfaceAt(bed.x, bed.z);
    const s = Math.sin(bed.heading);
    const c = Math.cos(bed.heading);
    let along = bed.vx * s + bed.vz * c;
    let across = bed.vx * c - bed.vz * s;

    bed.steer = damp(bed.steer, controls.steer, 7, dt);
    bed.sail = damp(bed.sail, controls.sail ? 1 : 0, controls.sail ? 7 : 9, dt);
    windAt(bed.x, bed.z, wind);
    const tail = wind.x * s + wind.z * c;
    const side = Math.abs(wind.x * c - wind.z * s);
    const power = (bed.gear.sheet ? 19 : 15.5) * bed.sail;
    const topSail = (bed.gear.sheet ? SAIL_SPEED * 1.14 : SAIL_SPEED) * lerp(1, surface.pace, 0.7);
    bed.pull = tail * bed.sail;
    bed.fill = damp(bed.fill, clamp(tail * 1.2 + side * 0.25, -0.7, 1.15) * bed.sail, 6, dt);

    if (bed.grounded) {
      const [gx, gz] = slopeAt(bed.x, bed.z, 2);
      const climb = gx * s + gz * c;
      const tip = gx * c - gz * s;
      const topPedal = PEDAL_SPEED * surface.pace * (bed.gear.butter ? 1.45 : 1);
      const load = 1 / (1 + bed.towing);
      if (controls.throttle > 0) along += 12.5 * controls.throttle * Math.max(0, 1 - along / topPedal) * load * dt;
      else if (controls.throttle < 0) along += (along > 0.6 ? -17 : -6 * Math.max(0, 1 + along / 5)) * dt;
      if (tail > 0) along += power * (tail + side * 0.2) * Math.max(0, 1 - along / topSail) * load * dt;
      else along += (power * 0.32 * tail * clamp(along / 6, 0, 1) + power * side * 0.16 * Math.max(0, 1 - along / 18)) * dt;
      // Low gears: hills cost less going up than they give back coming down.
      along -= ((climb * GRAVITY * (climb * along > 0 ? 0.5 : 0.8)) / Math.hypot(1, climb)) * dt;
      across -= (tip * GRAVITY * 0.3) / Math.hypot(1, tip) * dt;
      along -= along * (0.16 + (controls.throttle === 0 && bed.sail < 0.3 ? 0.42 : 0) + bed.towing * 0.5) * dt;
      if (controls.throttle === 0 && bed.sail < 0.1 && Math.abs(along) < 1.2 && Math.abs(climb) < 0.35) along = damp(along, 0, 6, dt);
      const hold = 7.5 * surface.grip * (1 - 0.45 * smoothstep(14, 32, Math.abs(along)) * Math.abs(bed.steer));
      across = damp(across, 0, hold, dt);
      const turn = lerp(2.15, 0.95, smoothstep(4, 32, Math.abs(along))) * clamp(along / 3.2, -1, 1);
      // Pedalling and getting nowhere: put a foot down and walk her round.
      const foot = controls.throttle > 0 && bed.towing === 0 ? 0.9 * smoothstep(1.4, 0.2, Math.abs(along)) : 0;
      bed.heading -= bed.steer * (turn + foot) * dt;
    } else {
      along += power * Math.max(0, tail) * 0.45 * Math.max(0, 1 - along / topSail) * dt;
      bed.heading -= bed.steer * 0.8 * dt;
    }
    bed.speed = along;
    const s2 = Math.sin(bed.heading);
    const c2 = Math.cos(bed.heading);
    bed.vx = s2 * along + c2 * across;
    bed.vz = c2 * along - s2 * across;

    if (controls.hop && bed.grounded && bed.gear.springs) {
      bed.vy = 9.5;
      bed.grounded = false;
      events.hopped = true;
    }

    let nx = bed.x + bed.vx * dt;
    let nz = bed.z + bed.vz * dt;
    for (const t of trunksNear(nx, nz)) {
      const d = Math.hypot(nx - t.x, nz - t.z);
      const gap = t.r + 1.15;
      if (d < gap && d > 0.001) {
        const ux = (nx - t.x) / d;
        const uz = (nz - t.z) / d;
        const into = bed.vx * ux + bed.vz * uz;
        nx = t.x + ux * gap;
        nz = t.z + uz * gap;
        if (into < 0) {
          bed.vx -= ux * into * 1.35;
          bed.vz -= uz * into * 1.35;
          if (into < -5) events.crashed = Math.max(events.crashed, -into);
        }
      }
    }
    const here = floorAt(bed.x, bed.z, bed.y);
    const ahead = floorAt(nx, nz, bed.y + 0.6);
    const run = Math.hypot(nx - bed.x, nz - bed.z);
    if (bed.grounded && run > 0.001 && (ahead - here) / run > STEEPEST_CLIMB) {
      // Too steep to climb: lose the part of the push that goes uphill, and slide along the slope.
      const [gx, gz] = slopeAt(nx, nz, 2);
      const g = Math.hypot(gx, gz) || 1;
      const into = (bed.vx * gx + bed.vz * gz) / g;
      if (into > 7) events.crashed = Math.max(events.crashed, into);
      if (into > 0) {
        bed.vx -= (gx / g) * into * 1.15;
        bed.vz -= (gz / g) * into * 1.15;
      }
      nx = bed.x + bed.vx * dt;
      nz = bed.z + bed.vz * dt;
      if ((floorAt(nx, nz, bed.y + 0.6) - here) / run > STEEPEST_CLIMB * 1.3) {
        nx = bed.x;
        nz = bed.z;
      }
    }
    bed.x = nx;
    bed.z = nz;

    const floor = floorAt(bed.x, bed.z, bed.y + 0.6);
    const before = bed.y;
    const fall = bed.gear.down && !bed.grounded && bed.sail > 0.3 && bed.vy < 0 ? 0.3 : 1;
    bed.vy -= GRAVITY * fall * dt;
    if (fall < 1) bed.vy = Math.max(bed.vy, -5.5);
    let y = bed.y + bed.vy * dt;
    if (bed.grounded && y - floor < 0.22 && bed.vy < 6.5) y = floor;
    if (y <= floor) {
      if (!bed.grounded) {
        const hit = Math.max(0, -bed.vy - 1);
        const spring = Math.min(0.75, surface.bounce + (bed.gear.springs ? 0.1 : 0));
        events.landed = hit;
        bed.lean = -clamp(hit / 14, 0, 1);
        if (hit * spring > 4) {
          bed.vy = hit * spring;
          y = floor + 0.02;
          bed.grounded = false;
        } else bed.grounded = true;
        bed.airTime = 0;
      }
      if (bed.grounded) {
        const rising = (floor - before) / dt;
        events.jolt = Math.abs(rising - bed.vy) * dt;
        bed.vy = clamp(rising, -30, 24);
        y = floor;
      }
    } else {
      bed.grounded = false;
      bed.airTime += dt;
    }
    bed.y = y;
    bed.lean = damp(bed.lean, 0, 5, dt);
    settle(1 - Math.exp(-(bed.grounded ? 13 : 4) * dt));
    return events;
  };

  /** Nobody aboard: brakes on, rising and falling with the ground. */
  bed.rest = (dt) => {
    // Parked, the sheet is left half up: it shows where the bed is, and which way she is breathing.
    windAt(bed.x, bed.z, wind);
    bed.sail = damp(bed.sail, 0.62, 2, dt);
    bed.fill = damp(bed.fill, clamp((wind.x * Math.sin(bed.heading) + wind.z * Math.cos(bed.heading)) * 1.1, -0.7, 1), 3, dt);
    bed.steer = damp(bed.steer, 0, 6, dt);
    bed.speed = 0;
    bed.vx = 0;
    bed.vz = 0;
    const floor = floorAt(bed.x, bed.z, bed.y + 0.6);
    bed.vy = bed.y > floor + 0.05 ? bed.vy - GRAVITY * dt : 0;
    bed.y = Math.max(floor, bed.y + bed.vy * dt);
    if (bed.vy === 0) bed.y = floor;
    bed.grounded = bed.vy === 0;
    settle(1 - Math.exp(-8 * dt));
  };

  /** Free flight, once she has sighed: the sheet is a wing. Pitch with the throttle keys, bank to turn. */
  bed.fly = (dt, controls) => {
    bed.steer = damp(bed.steer, controls.steer, 3.5, dt);
    bed.heading -= bed.steer * 1.05 * dt;
    bed.sail = damp(bed.sail, 1, 3, dt);
    bed.fill = damp(bed.fill, 0.85 + 0.15 * Math.sin(bed.airTime * 1.3), 4, dt);
    bed.airTime += dt;
    const goal = controls.sail ? 46 : 27;
    bed.speed = damp(bed.speed, goal, 0.9, dt);
    bed.vy = damp(bed.vy, controls.lift * 15 + Math.sin(bed.airTime * 0.9) * 0.6, 1.8, dt);
    bed.vx = Math.sin(bed.heading) * bed.speed;
    bed.vz = Math.cos(bed.heading) * bed.speed;
    bed.x += bed.vx * dt;
    bed.z += bed.vz * dt;
    bed.y += bed.vy * dt;
    const floor = Math.max(-20, floorAt(bed.x, bed.z, -1e4));
    if (bed.y < floor + 2.2) {
      bed.y = damp(bed.y, floor + 2.2, 8, dt);
      bed.vy = Math.max(bed.vy, 2);
    }
    bed.y = Math.min(bed.y, 330);
    // The edge of the dream: turn gently back toward her.
    const out = Math.hypot(bed.x / 1150, bed.z / 900);
    if (out > 1) {
      const home = Math.atan2(-bed.x, -bed.z);
      bed.heading += Math.sin(home - bed.heading) * Math.min(1.6, (out - 1) * 8) * dt;
    }
    bed.grounded = false;
    settle(1 - Math.exp(-4 * dt));
  };

  /** Turn the wheels, fill the sheet. */
  bed.pose = (dt, time, night) => {
    bed.spin += (bed.speed / WHEEL.radius) * dt;
    for (const w of model.wheels) {
      w.steer.rotation.y = w.front ? -bed.steer * -0.42 * -1 : 0;
      w.wheel.rotation.x = bed.spin;
    }
    const shake = bed.grounded ? Math.min(1, Math.abs(bed.speed) / 24) * 0.02 : 0;
    model.hull.position.y = bed.lean * 0.16 + Math.sin(time * 31) * shake;
    model.hull.rotation.set(0, 0, bed.grounded ? bed.steer * Math.min(1, Math.abs(bed.speed) / 20) * 0.09 : 0);
    shapeSail(model, bed.sail, bed.fill, time, bed.gear.sheet ? BIGGER : 1);
    model.trimmings.flutter(time, bed.speed);
    model.light.intensity = 9 * night;
  };

  /** Where a rider sits, for the warden's pose. */
  const seat = new THREE.Vector3();
  bed.seat = (out) => {
    model.hull.updateWorldMatrix(true, false);
    seat.set(0, 0.62, -0.92).applyMatrix4(model.hull.matrixWorld);
    out.position.copy(seat);
    model.hull.getWorldQuaternion(out.quaternion);
    return out;
  };
  return bed;
}
