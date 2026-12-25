// Her free hand. Wake her enough and it lifts off the land, looks for the itch, comes down on it and
// stays there: a new hill over an old road, for the rest of the night. Stand on it, and it takes you along.
import * as THREE from 'three';
import { angleDelta, clamp, lerp, smoothstep } from '../util/math.js';
import { armUnderfoot, heightAtRest } from '../world/land.js';
import { createFreeHand } from './freeHand.js';
import { armAsLand } from './armAsLand.js';
import { FALLS, gently, LANDS, LIFTED, OVER, reachFor, TURNS } from './handShutsRoads.js';
import { createItch } from './itch.js';
import { createNailsAndBeads } from './nailsAndBeads.js';
import { ITCHES } from './noiseStirsHer.js';
import { handToPlan, restById } from './sevenHandRests.js';

/** Up in the air, wherever it is going: over her belly, where the whole of her can see it, and from there across in an arc. */
const ALOFT = { x: -142, y: 152, z: -186, heading: 0.95 };
const ARC = 48;
/** With somebody aboard she holds it up before her own face, fingers first and tipped a little, so that they look out over them. */
const ALOFT_CARRYING = { x: -150, y: 205, z: -120, heading: 2.75 };
const TIPPED = 0.38;
/** Where riders end up on the back of it, in its own frame: on the knuckles, the bed a little ahead of its warden. */
const SEATS = [[46, 5], [53, -6]];
const HOVER = 74;
const RAISED = { elbow: [0.25, 0.9, -0.45] };
const DOWN = new THREE.Vector3(0, -1, 0);

export function createHerHand(game) {
  const { world, night } = game;
  const flesh = createFreeHand(world.scene);
  const itch = createItch(world.scene);
  const worn = createNailsAndBeads(world.scene, flesh.hand);
  const hand = {
    flesh,
    itch,
    /** Where it lies, and where it is going while it is in the air. */
    rest: restById('belly'),
    going: null,
    /** Where it lay before that. */
    left: restById('belly'),
    time: 0,
    /** Set while it is to stay up where it is. */
    waits: false,
    riders: [],
    /** While it is in the air: how high her arm will be over a point once it is down. */
    lies: null,
    /** The parts of the map that are not as they were, as boxes on the plan. */
    changed: [],
  };
  let from = null;
  let to = null;

  /** The arm of flesh laid along the arm of land. */
  function lyingPose(rest) {
    const [wx, wz] = rest.wrist;
    const [ex, ez] = rest.elbow;
    return { x: wx, y: heightAtRest(wx, wz) - 21, z: wz, heading: (rest.point * Math.PI) / 180, elbow: [ex, heightAtRest(ex, ez) - 34, ez] };
  }

  const pole = new THREE.Vector3();
  /** The hand `t` seconds into a reach: up off the land, high over her belly, across to the itch, and down on it. */
  function pose(t, time) {
    const rise = smoothstep(0, LIFTED, t);
    const over = smoothstep(TURNS, OVER, t);
    const carrying = hand.riders.length > 0;
    const fall = carrying ? smoothstep(FALLS, LANDS, t) : clamp((t - FALLS) / (LANDS - FALLS), 0, 1) ** 2.2;
    const search = smoothstep(LIFTED * 0.6, LIFTED, t) * (1 - smoothstep(FALLS - 0.2, FALLS, t));
    const aloft = carrying ? ALOFT_CARRYING : ALOFT;
    const along = (key) => lerp(lerp(from[key], aloft[key], rise), to[key], over);
    const x = along('x') + Math.sin(time * 1.7) * 6 * search;
    const z = along('z') + Math.sin(time * 1.3 + 1) * 6 * search;
    const y = lerp(lerp(from.y, aloft.y, rise), to.y + HOVER * (1 - fall), over) + (carrying ? 0 : ARC * Math.sin(Math.PI * over)) + Math.sin(time * 2.1) * 3 * search;
    const up = rise * (1 - fall);
    const heading = lerp(from.heading, from.heading + angleDelta(from.heading, aloft.heading), rise) + angleDelta(aloft.heading, to.heading) * over;
    // Which way the elbow points: along the land when lying, up and outward in the air.
    const lie = over < 0.5 ? from : to;
    pole.set(lie.elbow[0] - x, 0, lie.elbow[2] - z).normalize();
    const k = smoothstep(0, 0.6, up);
    const droop = carrying ? TIPPED * smoothstep(LIFTED * 0.5, LIFTED, t) : 0.3 + 0.13 * Math.sin(time * 3.1) * search;
    flesh.pose(x, y, z, heading, up * droop, up * (carrying ? 0.03 : 0.1) * Math.sin(time * 2.3) * search, [lerp(pole.x, RAISED.elbow[0], k), lerp(-0.25, RAISED.elbow[1], k), lerp(pole.z, RAISED.elbow[2], k)]);
    flesh.shade(0.62 * smoothstep(0.05, 0.4, up));
  }

  const place = new THREE.Vector3();
  const plumb = new THREE.Raycaster();
  /** Whoever stands on her arm when it lifts is carried off with it. */
  function board() {
    hand.riders = [];
    flesh.arm.updateMatrixWorld(true);
    for (const [thing, aboard] of [[game.pim, game.mode === 'foot'], [game.bed, true]]) {
      if (!aboard || armUnderfoot(thing.x, thing.z) < 5 || thing.y > heightAtRest(thing.x, thing.z) + 6) continue;
      const part = flesh.nearestPart(thing.x, thing.y, thing.z);
      const seat = part.worldToLocal(skinAt(thing.x, thing.y, thing.z));
      const rider = { thing, part, seat, from: seat.clone(), turn: thing.heading - flesh.headingOf(part) };
      // Whoever is on the hand itself, or near it, shuffles up to the knuckles as it lifts, for the view.
      const spot = part.localToWorld(place.copy(seat));
      if (Math.hypot(spot.x - flesh.hand.position.x, spot.z - flesh.hand.position.z) < 90) {
        rider.part = flesh.hand;
        flesh.hand.worldToLocal(rider.from.copy(spot));
        const [ahead, across] = SEATS[hand.riders.length];
        flesh.hand.localToWorld(spot.set(ahead, 0, across));
        rider.to = flesh.hand.worldToLocal(skinAt(spot.x, spot.y, spot.z));
        rider.turn = 0;
      }
      hand.riders.push(rider);
    }
  }
  /** Up onto the skin itself: a hand of flesh lies a little higher than a hand of land. */
  function skinAt(x, y, z) {
    plumb.set(new THREE.Vector3(x, y + 60, z), DOWN);
    return plumb.intersectObject(flesh.arm, true)[0]?.point.clone() ?? new THREE.Vector3(x, y, z);
  }
  function carry() {
    const shuffle = smoothstep(0.3, 1.5, hand.time);
    for (const { thing, part, seat, from, to, turn } of hand.riders) {
      if (to) seat.lerpVectors(from, to, shuffle).setY(lerp(from.y, to.y, shuffle) + Math.sin(shuffle * Math.PI) * 4);
      part.updateWorldMatrix(true, false);
      place.copy(seat);
      part.localToWorld(place);
      thing.x = place.x;
      thing.y = place.y;
      thing.z = place.z;
      thing.heading = flesh.headingOf(part) + turn;
      thing.model.root.position.copy(place);
    }
  }
  hand.carries = (thing) => hand.riders.some((rider) => rider.thing === thing);

  /** She has had enough: reach for the itch. */
  hand.reach = (rest = reachFor(itch.x, itch.z, hand.rest)) => {
    if (hand.going) return false;
    hand.going = rest;
    hand.time = 0;
    hand.waits = false;
    from = lyingPose(hand.rest);
    // Nothing lies there yet: allow for the thickness of a wrist.
    to = lyingPose(rest);
    to.y += 27;
    pose(0, 0);
    board();
    hand.changed = world.layArm(null);
    itch.lift();
    worn.lay(null);
    const coming = armAsLand(rest, heightAtRest);
    const [x0, z0, x1, z1] = coming.box;
    hand.lies = (x, z) => (x < x0 || x > x1 || z < z0 || z > z1 ? 0 : coming.at(x, z)[0] - heightAtRest(x, z));
    flesh.arm.visible = true;
    return true;
  };

  /** One frame. Returns 'lands' on the frame it comes down. */
  hand.step = (dt, time, stirLevel) => {
    if (!hand.going) {
      const sure = smoothstep(ITCHES, 88, stirLevel) * 0.8;
      itch.step(dt, time, sure > 0 ? reachFor(itch.x, itch.z, hand.rest) : itch.rest, sure);
      return null;
    }
    if (!hand.waits) hand.time += dt * (hand.riders.length > 0 ? gently(hand.time) : 1);
    pose(Math.min(hand.time, LANDS), time);
    carry();
    itch.step(dt, time, hand.going, 1);
    if (hand.time < LANDS) return null;
    hand.left = hand.rest;
    hand.rest = hand.going;
    hand.going = null;
    night.hand = hand.rest.id;
    night.handLeft = hand.left.id;
    hand.changed = [...hand.changed, ...world.layArm(hand.rest)];
    itch.lift();
    worn.lay(hand.rest);
    flesh.arm.visible = false;
    flesh.shade(0);
    return 'lands';
  };

  /** Put it where a saved night left it, without any of the fuss. */
  hand.lie = (id, left = id) => {
    const rest = restById(id);
    hand.left = restById(left);
    const changed = rest === hand.rest ? [] : world.layArm(rest, true);
    hand.rest = rest;
    worn.lay(rest);
    return changed;
  };
  /** The nearest open ground beside her arm to a point under it. */
  hand.clearOf = (x, z) => {
    for (let r = 8; r < 120; r += 6) {
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
        if (armUnderfoot(px, pz) < 0.3 && Math.abs(px) < 760 && Math.abs(pz) < 450) return [px, pz];
      }
    }
    return handToPlan(hand.rest, 150, 0);
  };
  return hand;
}
