// One night's play. Holds who is where and how they are getting about, asks every part of the world
// for its step, and decides what the E key means at this moment.
import * as THREE from 'three';
import breath, { stepBreath } from '../giant/breath.js';
import { BED } from '../giant/anatomy.js';
import { createStir, RESTLESS } from '../giant/stir.js';
import { createSailbed } from '../actors/sailbed.js';
import { createWarden } from '../actors/warden.js';
import { createVillagers } from '../actors/villagers.js';
import { createLostButtons } from '../finds/lostButtons.js';
import { createBedpostLamps } from '../finds/bedpostLamps.js';
import { createNightPost } from '../errands/nightPost.js';
import { createNavigator } from '../route/navigator.js';
import { preparePlanner } from '../route/planner.js';
import { createTroubles } from '../troubles/index.js';
import { clamp, lerp, roundedBoxDistance, smoothstep } from '../util/math.js';
import { heightAt, surfaceAt } from '../world/land.js';
import { CHARM_NAMES } from '../world/cotMobile.js';
import { floorAt, PLACES } from '../world/landmarks.js';
import { createMotes } from '../world/motes.js';
import { saveNight } from './savedNight.js';

export const START = { x: 12, z: 436, heading: -Math.PI / 2 };
const STEP = 1 / 60;

export function createGame({ world, input, chase, sound, hud, night }) {
  const { scene } = world;
  const game = {
    world, input, chase, sound, hud, night,
    /** foot, bed, thrown, lift, fly or still. */
    mode: 'foot',
    /** Where the player is, however they are travelling. */
    at: { x: 0, y: 0, z: 0, heading: 0, speed: 0 },
    humming: false,
    offer: null,
    held: false,
    ended: false,
    pim: createWarden(scene),
    bed: createSailbed(scene),
    stir: createStir(),
    motes: createMotes(scene),
    villagers: createVillagers(scene),
    pin: null,
  };
  const { pim, bed, stir } = game;
  /** Fit the bed with whatever has been earned so far. */
  bed.trim = () => bed.model.trimmings.show(bed.gear, game.post.delivered().map((letter) => letter.color));
  preparePlanner();
  game.nav = createNavigator(scene);
  game.buttons = createLostButtons(game);
  game.posts = createBedpostLamps(game);
  game.post = createNightPost(game);
  game.troubles = createTroubles(game);

  let time = 0;
  let flight = null;
  let falling = 0;
  let floatDown = null;
  let sinceSave = 0;
  let shiver = 0;
  let sinceBreathHint = 0;
  const seat = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), motion: { x: 0, z: 0 }, sail: 0, lean: 0, roll: 0, look: 0 };

  // ---- things the troubles and finds ask of the game ----

  game.say = (who, line) => hud.say(who, line);
  game.tracked = () => (night.settled.size === 5 ? game.troubles.sigh : game.troubles.byId[night.tracked]);

  game.track = (id) => {
    night.tracked = id;
    game.clearPin();
  };
  /** Go somewhere of your own choosing. `errand` may rename the pin, and say what is to be done there. */
  game.setPin = (x, z, errand = {}) => {
    game.pin = { x, z, name: 'your pin', ...errand };
    refreshGoal();
  };
  game.clearPin = () => {
    game.pin = null;
    refreshGoal();
  };

  game.settle = (id, line) => {
    if (night.settled.has(id)) return;
    night.settled.add(id);
    const trouble = game.troubles.byId[id];
    const count = night.settled.size;
    world.evening.settle(count);
    stir.level = 0;
    sound.play('settled', { step: count });
    hud.banner(`${trouble.title}, settled`, line, 'settled', count);
    hud.toast(`The ${CHARM_NAMES[id]} lights up on her mobile`);
    game.pin = null;
    if (night.tracked === id) night.tracked = game.troubles.next(night.settled).id;
    game.autosave();
  };

  game.autosave = () => {
    sinceSave = 0;
    const { x, z, heading } = game.mode === 'thrown' && flight ? { x: flight.bx, z: flight.bz, heading: pim.heading } : game.at;
    saveNight(night, { x, z, heading, bed: { x: bed.x, z: bed.z, heading: bed.heading }, riding: game.mode === 'bed' || game.mode === 'fly' }, Object.fromEntries(game.troubles.five.map((t) => [t.id, t.save()])));
  };

  /** Send Pim through the air to a spot, over `seconds`, `peak` metres up. */
  game.throwTo = (x, z, seconds, peak) => {
    flight = { ax: pim.x, ay: pim.y, az: pim.z, bx: x, bz: z, t: 0, seconds, peak };
    if (game.mode === 'bed') dismount(true);
    game.mode = 'thrown';
    pim.grounded = false;
    pim.airTime = 1;
    chase.yaw = Math.atan2(x - pim.x, z - pim.z);
    chase.pitch = 0.3;
  };

  game.hold = (on) => {
    game.held = on;
  };
  game.takeOff = () => {
    game.mode = 'fly';
    bed.flying = true;
    bed.vy = 20;
    bed.speed = Math.max(bed.speed, 24);
    if (!night.told.fly) {
      night.told.fly = true;
      hud.hint('fly');
    }
  };
  game.finish = () => {
    game.ended = true;
    game.autosave();
    hud.ending(night, { buttons: game.buttons.items.length, places: PLACES.length, letters: [game.post.delivered().length, game.post.letters.length] });
  };

  function mount() {
    game.mode = 'bed';
    pim.vx = 0;
    pim.vz = 0;
    sound.play('creak');
    chase.idle = 9;
  }
  function dismount(silent = false) {
    const side = [Math.cos(bed.heading), -Math.sin(bed.heading)];
    pim.placeAt(bed.x + side[0] * 2.2, bed.z + side[1] * 2.2, bed.heading);
    game.mode = 'foot';
    if (!silent) sound.play('creak');
  }

  /** Whistle: the bed comes down out of the sky on its sheet, beside you. */
  function whistle() {
    if (game.mode !== 'foot') return;
    sound.play('whistle');
    if (Math.hypot(bed.x - pim.x, bed.z - pim.z) < 9 || pim.y > heightAt(pim.x, pim.z) + 20) return;
    let best = null;
    for (let i = 0; i < 12; i += 1) {
      const a = chase.yaw + 0.5 + i * 0.52;
      const x = pim.x + Math.sin(a) * 6;
      const z = pim.z + Math.cos(a) * 6;
      const rough = Math.abs(heightAt(x + 2, z) - heightAt(x - 2, z)) + Math.abs(heightAt(x, z + 2) - heightAt(x, z - 2)) + i * 0.1;
      if (!best || rough < best.rough) best = { x, z, rough };
    }
    bed.placeAt(best.x, best.z, chase.yaw);
    bed.y = heightAt(best.x, best.z) + 34;
    bed.grounded = false;
    floatDown = { t: 0 };
  }

  /** She turns over. Everyone finds out about it at once. */
  function turnOver() {
    night.wakings += 1;
    chase.shake = 1.5;
    sound.play('turnOver');
    hud.banner('She turned over!', 'Bare skin feels every wheel. Keep to felt and quilt, slow down, or hum.', 'warning');
    for (const t of game.troubles.five) t.shaken?.();
    if (game.mode === 'bed') {
      bed.vy = 15;
      bed.grounded = false;
      bed.speed *= 0.4;
      bed.vx *= 0.4;
      bed.vz *= 0.4;
    } else if (game.mode === 'foot') {
      pim.vy = 12;
      pim.grounded = false;
    }
  }

  // ---- what E means right now ----

  function* everyOffer() {
    const t = game.tracked();
    for (const trouble of night.settled.size === 5 ? [game.troubles.sigh] : [t, ...game.troubles.five]) {
      if (!night.settled.has(trouble.id)) yield* trouble.offers();
    }
    yield* game.posts.offers();
    if (game.mode === 'foot') {
      if (!floatDown) yield { x: bed.x, z: bed.z, r: 3.6, from: 'foot', label: 'Climb onto the sail-bed', act: mount };
      for (const who of game.villagers.people) {
        const talk = { label: `Talk to ${who.name}`, act: () => game.say(who.name, game.villagers.nextLine(who, night)) };
        yield { x: who.x, z: who.z, r: 4.2, from: 'foot', ...(game.post.businessWith(who) ?? talk) };
      }
    }
  }

  function findOffer() {
    let best = null;
    if (game.mode !== 'foot' && game.mode !== 'bed') return null;
    for (const offer of everyOffer()) {
      const far = Math.hypot(offer.x - game.at.x, offer.z - game.at.z);
      if (far > offer.r) continue;
      if (offer.from !== 'any' && offer.from !== game.mode) {
        // Close, but in the wrong seat: say so, once nothing better is on offer.
        if (!best && offer.from === 'bed' && game.mode === 'foot') best = { label: `${offer.label}: bring the sail-bed (Q)`, off: true, score: 90 };
        else if (!best && offer.from === 'foot' && game.mode === 'bed' && Math.abs(bed.speed) < 3) best = { label: 'Climb off', act: () => dismount(), score: 90 };
        continue;
      }
      const score = far;
      if (!best || score < best.score) best = { ...offer, score };
    }
    if (!best && game.mode === 'bed' && Math.abs(bed.speed) < 1.5) best = { label: 'Climb off', act: () => dismount(), quiet: true };
    return best;
  }

  // ---- goals and places ----

  function refreshGoal() {
    const goal = game.pin ?? game.tracked().task().goal;
    game.nav.setGoal(goal, game.at.x, game.at.z);
  }

  function findPlaces() {
    for (const place of PLACES) {
      if (night.found.has(place.id) || Math.hypot(place.x - game.at.x, place.z - game.at.z) > place.r) continue;
      if (game.mode === 'thrown') continue;
      night.found.add(place.id);
      hud.place(place, night.found.size, PLACES.length);
      sound.play('place');
    }
    // A letter's pin stays put until the letter has changed hands.
    if (game.pin && !game.pin.letter && Math.hypot(game.pin.x - game.at.x, game.pin.z - game.at.z) < 9) {
      game.clearPin();
      hud.toast('You have reached your pin', 'pin');
    }
  }

  // ---- one step ----

  const move = { x: 0, z: 0 };
  function stepActors(dt) {
    const side = game.held ? 0 : input.axis('left', 'right');
    const ahead = game.held ? 0 : input.axis('back', 'forward');
    game.humming = !game.held && input.held('hum') && (game.mode === 'bed' || (game.mode === 'foot' && pim.grounded));

    if (floatDown) {
      floatDown.t += dt;
      bed.sail = 1;
      bed.fill = 0.6;
      bed.y = Math.max(floorAt(bed.x, bed.z, -1e4), bed.y - 15 * dt);
      bed.speed = 0;
      bed.model.root.position.set(bed.x, bed.y, bed.z);
      if (bed.y <= floorAt(bed.x, bed.z, -1e4) + 0.05) {
        floatDown = null;
        bed.placeAt(bed.x, bed.z, bed.heading);
        sound.play('thud', { x: bed.x, z: bed.z });
      }
    }

    if (game.mode === 'bed') {
      const events = bed.roll(dt, { throttle: ahead, steer: side, sail: !game.held && input.held('sail'), hop: input.take('hop') });
      for (const t of game.troubles.five) t.bump?.(events);
      if (events.crashed) {
        sound.play('crash');
        chase.shake = Math.max(chase.shake, clamp(events.crashed / 26, 0.2, 0.9));
        stir.jolt(surfaceAt(bed.x, bed.z).loud * 9);
      }
      if (events.landed > 3) {
        sound.play('thud');
        chase.shake = Math.max(chase.shake, clamp(events.landed / 30, 0, 0.8));
        stir.jolt(surfaceAt(bed.x, bed.z).loud * events.landed * 0.9);
      }
      if (events.hopped) sound.play('boing');
      night.metres += Math.abs(bed.speed) * dt;
      Object.assign(game.at, { x: bed.x, y: bed.y, z: bed.z, heading: bed.heading, speed: bed.speed });
    } else if (game.mode === 'fly') {
      bed.fly(dt, { steer: side, lift: ahead, sail: input.held('sail') });
      night.metres += bed.speed * dt;
      Object.assign(game.at, { x: bed.x, y: bed.y, z: bed.z, heading: bed.heading, speed: bed.speed });
      if (bed.y < heightAt(bed.x, bed.z) + 7 && input.take('use')) {
        game.mode = 'bed';
        bed.flying = false;
      }
    } else if (game.mode === 'thrown' && flight) {
      flight.t = Math.min(1, flight.t + dt / flight.seconds);
      const { t } = flight;
      const ground = heightAt(flight.bx, flight.bz);
      const x = lerp(flight.ax, flight.bx, t);
      const z = lerp(flight.az, flight.bz, t);
      const y = lerp(flight.ay, ground, t) + 4 * flight.peak * t * (1 - t);
      Object.assign(pim, { vx: (x - pim.x) / dt, vz: (z - pim.z) / dt, x, z, y: Math.max(y, heightAt(x, z) + 0.2), heading: Math.atan2(flight.bx - flight.ax, flight.bz - flight.az), airTime: 1 + t });
      Object.assign(game.at, { x, y: pim.y, z, heading: pim.heading, speed: 20 });
      if (t >= 1) {
        flight = null;
        game.mode = 'foot';
        pim.vy = 6;
        pim.vx *= 0.3;
        pim.vz *= 0.3;
        pim.grounded = false;
        chase.shake = 0.7;
        sound.play('boing');
        game.motes.burst(x, ground + 1, z, '#ffffff', 40, 6);
        if (!night.told.whistle) {
          night.told.whistle = true;
          game.say('', 'Soft landing. Your bed is miles off: whistle for it with Q.');
        }
      }
    } else if (game.mode === 'foot') {
      const fx = Math.sin(chase.yaw);
      const fz = Math.cos(chase.yaw);
      const long = Math.hypot(ahead, side) || 1;
      move.x = (fx * ahead - fz * side) / long;
      move.z = (fz * ahead + fx * side) / long;
      const tiptoe = input.held('soft');
      const events = pim.walk(dt, move, { tiptoe, jump: !game.held && input.take('jump'), hum: game.humming, glide: input.held('sail') });
      const surface = surfaceAt(pim.x, pim.z);
      if (events.step) sound.play('step', { surface: surface.name, soft: tiptoe });
      if (events.landed > 9) {
        sound.play('thud');
        stir.jolt(surface.loud * events.landed * 0.45);
        chase.shake = Math.max(chase.shake, clamp(events.landed / 50, 0, 0.6));
      }
      if (events.bounced) sound.play('boing');
      const speed = Math.hypot(pim.vx, pim.vz);
      night.metres += speed * dt;
      Object.assign(game.at, { x: pim.x, y: pim.y, z: pim.z, heading: pim.heading, speed });
      if (!floatDown) bed.rest(dt);
    } else if (game.mode === 'lift') {
      Object.assign(game.at, { x: pim.x, y: pim.y, z: pim.z, heading: pim.heading, speed: 0 });
    }

    // Over the edge: the clouds are soft, and put you back.
    const outside = roundedBoxDistance(game.at.x, game.at.z, BED.halfX, BED.halfZ, BED.corner);
    if ((game.mode === 'foot' || game.mode === 'bed') && outside > 0 && game.at.y < -14 && falling === 0) {
      falling = 0.01;
      sound.play('fall');
    }
    if (falling > 0) {
      falling += dt;
      if (falling > 0.7 && falling - dt <= 0.7) {
        const back = Math.min(1, (Math.hypot(game.at.x, game.at.z) - outside - 46) / Math.hypot(game.at.x, game.at.z));
        const x = game.at.x * back;
        const z = game.at.z * back;
        const home = Math.atan2(-x, -z);
        if (game.mode === 'bed') bed.placeAt(x, z, home);
        else pim.placeAt(x, z, home);
        chase.cut(home);
        game.say('', 'The clouds catch you, and put you back.');
      }
      if (falling > 1.5) falling = 0;
    }

    const rolling = game.mode === 'bed';
    const surface = surfaceAt(game.at.x, game.at.z);
    const grounded = rolling ? bed.grounded : game.mode === 'foot' && pim.grounded;
    if (stir.step(dt, { surface, speed: Math.abs(game.at.speed), rolling, grounded, tiptoe: pim.tiptoe && !rolling, humming: game.humming })) turnOver();
    if (stir.level > RESTLESS) {
      shiver -= dt;
      if (shiver <= 0) {
        shiver = 2.6;
        chase.shake = Math.max(chase.shake, 0.55);
        sound.play('mumble');
        if (!night.told.restless) {
          night.told.restless = true;
          game.say('', 'She is stirring! Get off her bare skin, go slower, or stop and hum (hold F).');
        }
      }
    }
  }

  game.step = (dt, viewHeight) => {
    let left = Math.min(dt, 0.1);
    while (left > 1e-5) {
      const h = Math.min(STEP, left);
      left -= h;
      time += h;
      stepBreath(h);
      stepActors(h);
      if (!game.ended) night.seconds += h;
      for (const t of game.troubles.five) t.step(h, time);
      game.troubles.sigh.step(h, time);
    }
    game.posts.step(dt);
    game.buttons.step(dt, time);
    game.villagers.step(dt, time, game.at.x, game.at.z);

    if (input.take('whistle')) whistle();
    const wish = input.take('quietWay') ? false : input.take('quickWay') ? true : input.take('route') ? !game.nav.preferQuick : null;
    if (wish !== null) {
      game.nav.choose(wish);
      sound.play('tick');
    }
    if (game.mode === 'bed' && night.done && input.take('jump') && Math.abs(bed.speed) > 9 && breath.phase === 'out') game.takeOff();
    game.offer = game.held ? null : findOffer();
    if (input.take('use') && game.offer?.act) game.offer.act();

    refreshGoal();
    const settledDown = game.mode === 'foot' || (game.mode === 'bed' && bed.grounded);
    game.nav.step(dt, time, game.at.x, game.at.z, settledDown);
    findPlaces();
    giveHints(dt);
    sinceSave += dt;
    if (sinceSave > 12 && settledDown && falling === 0) game.autosave();

    // Pose, then look.
    bed.pose(dt, time, smoothstep(1.6, 3.4, world.evening.position));
    if (game.mode === 'bed' || game.mode === 'fly' || (game.held && game.mode === 'bed')) {
      bed.seat(seat);
      seat.motion.x = bed.vx;
      seat.motion.z = bed.vz;
      seat.sail = bed.sail;
      seat.lean = bed.lean;
      seat.roll = bed.steer * 0.3;
      seat.look = -bed.steer;
      pim.x = bed.x;
      pim.y = bed.y;
      pim.z = bed.z;
      pim.pose(dt, time, seat);
    } else pim.pose(dt, time);
    const shotMode = { thrown: 'air', still: 'foot' }[game.mode] ?? game.mode;
    chase.step(dt, { ...game.at, mode: shotMode }, input.takeLook());
    game.motes.step(dt, game.at, viewHeight);
    world.step(dt, { focus: game.at, camera: chase.eye, night });
    game.fade = falling > 0 ? 1 - smoothstep(0.25, 0.65, falling) + smoothstep(0.85, 1.45, falling) : 1;
    sound.step(dt, { game, time });
    hud.step(dt, game, time);
  };

  /** A few words about the controls, each given once, when they are first some use. */
  function giveHints(dt) {
    const { told } = night;
    if (game.mode === 'foot' && !told.mount && night.seconds > 0.5) {
      told.mount = true;
      hud.hint('move');
    }
    if (game.mode === 'bed') {
      if (!told.pedal) {
        told.pedal = true;
        hud.hint('pedal');
      } else if (!told.sail && Math.abs(bed.speed) > 7) {
        const tail = Math.sin(bed.heading) * (bed.x + 474) + Math.cos(bed.heading) * bed.z;
        sinceBreathHint += dt;
        if (breath.flow * tail > 0 && Math.abs(breath.flow) > 0.4) {
          told.sail = true;
          hud.hint('sail');
        }
      } else if (told.sail && !told.routes && night.metres > 260) {
        told.routes = true;
        hud.hint('routes');
      }
    }
  }

  /** Put everything where a saved night left it, or at the start of a new one. */
  game.begin = (saved) => {
    if (saved) {
      const { where, troubles } = saved;
      for (const t of game.troubles.five) t.load(troubles?.[t.id]);
      bed.placeAt(where.bed.x, where.bed.z, where.bed.heading);
      pim.placeAt(where.x, where.z, where.heading);
      if (where.riding) mount();
      chase.cut(where.heading);
    } else {
      bed.placeAt(START.x, START.z, START.heading);
      pim.placeAt(START.x + 6.5, START.z + 3.4, -1.9);
      chase.cut(-1.42, 0.2);
    }
    game.buttons.load();
    world.evening.settle(night.settled.size, true);
    Object.assign(game.at, { x: pim.x, y: pim.y, z: pim.z, heading: pim.heading, speed: 0 });
    refreshGoal();
  };
  return game;
}
