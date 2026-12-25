// One night's play. Holds who is where and how they are getting about, asks every part of the world
// for its step, and decides what the E key means at this moment.
import { createStir, MOONS, REACH_COSTS, RESTLESS } from '../giant/noiseStirsHer.js';
import { createThreeWays, WAYS } from '../route/threeWays.js';
import { priceOfAWay, secondsFor } from '../route/priceOfAWay.js';
import { createRide, planRide } from '../route/rideHerHand.js';
import { createNightPost } from '../errands/nightPost.js';
import { createTroubles } from '../troubles/fiveTroubles.js';
import { createLostButtons } from '../finds/lostButtons.js';
import { createBedpostLamps } from '../finds/bedpostLamps.js';
import { writeDown } from './nightSoFar.js';
import { leaveTracks } from './ownTracks.js';
import breath, { stepBreath } from '../giant/herBreath.js';
import { clamp, lerp, roundedBoxDistance, smoothstep } from '../util/math.js';
import * as THREE from 'three';
import { BED } from '../giant/anatomy.js';
import { hourName, hourOf } from '../giant/clockStrikes.js';
import { createHerHand } from '../giant/herHand.js';
import { roadOf } from '../giant/sevenHandRests.js';
import * as planner from '../route/planner.js';
import { createTrail } from '../route/trail.js';
import { createSailbed } from '../actors/sailbed.js';
import { createSpeedLines } from '../actors/speedLines.js';
import { createWarden } from '../actors/warden.js';
import { createVillagers } from '../actors/villagers.js';
import { armUnderfoot, heightAt, surfaceAt } from '../world/land.js';
import { CHARM_NAMES } from '../world/cotMobile.js';
import { floorAt, PLACES } from '../world/landmarks.js';
import { createMotes } from '../world/motes.js';
import { buttonMaker } from '../props/buttons.js';
import { saveNight } from './savedNight.js';

const sentence = (words) => words[0].toUpperCase() + words.slice(1);
export const START = { x: 12, z: 436, heading: -Math.PI / 2 };
const STEP = 1 / 60;

export function createGame({ world, input, chase, sound, hud, night }) {
  const { scene } = world;
  const game = {
    world, input, chase, sound, hud, night,
    /** foot, bed, leap, thrown, carried, lift, fly or still. */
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
    props: { button: buttonMaker(scene) },
  };
  const speedLines = createSpeedLines(scene, game.motes);
  const { pim, bed, stir } = game;
  /** Everything there is left to find, for the ways to be told apart by. */
  const unfound = () => {
    const as = (kind) => ({ x, z }) => ({ x, z, kind });
    const letters = [...game.post.waiting().map((letter) => letter.sender), ...game.post.carried().map((letter) => letter.reader)];
    return [
      ...letters.map(as('letter')),
      ...game.buttons.items.filter((item) => !night.buttons.has(item.id)).map(as('button')),
      ...game.posts.posts.filter((post) => !night.lamps[post.id]).map(as('lamp')),
      ...PLACES.filter((place) => !night.found.has(place.id)).map(as('place')),
    ];
  };
  /** Fit the bed with whatever has been earned so far. */
  bed.trim = () => bed.model.trimmings.show(bed.gear, game.post.delivered().map((letter) => letter.color));
  planner.preparePlanner();
  game.hand = createHerHand(game);
  const { hand } = game;
  /** On the bed, or near enough to it to be about to climb on. */
  const riding = () => game.mode !== 'foot' || Math.hypot(bed.x - pim.x, bed.z - pim.z) < 30;
  game.nav = createThreeWays({
    trail: createTrail(scene),
    planner,
    rideTo: (x, z, goal) => planRide(x, z, goal, { hand, plan: (...ends) => planner.planRoute(...ends, true), secondsOf: (points) => secondsFor(points, { riding: riding(), surfaceAt }) }),
    priceOf: (route) => priceOfAWay(route, { stir, riding: riding(), hand, surfaceAt, night, things: unfound() }),
  });
  game.ride = createRide(game);
  /** Told of every part of the map that is no longer as it was: the page paints those again. */
  game.onMapMoved = () => {};
  game.buttons = createLostButtons(game);
  game.posts = createBedpostLamps(game);
  game.post = createNightPost(game);
  game.troubles = createTroubles(game);

  let time = 0;
  let flight = null;
  let leap = null;
  let falling = 0;
  let floatDown = null;
  let sinceSave = 0;
  let shiver = 0;
  let saidSail = false;
  /** Give the first words about pedalling time to be read before any about the sail. */
  let sailWaits = 0;
  let ridingAs = 'foot';
  let remap = 0;
  let struck = hourOf(night.seconds);
  let reachCost = REACH_COSTS;
  const seat = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), motion: { x: 0, z: 0 }, sail: 0, lean: 0, roll: 0, look: 0 };

  // ---- things the troubles and finds ask of the game ----

  game.say = (who, line) => hud.speak(who, line, game);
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
    night.settledAt = night.seconds;
    const trouble = game.troubles.byId[id];
    const count = night.settled.size;
    world.evening.settle(count);
    stir.level = 0;
    const deeper = Math.min(1, MOONS - night.moons);
    night.moons += deeper;
    writeDown(night, `${trouble.title} settled`, deeper);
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

  /** A leap of a second or two, on foot or with the bed, up onto something or down off it. `bedToo`: it hops along behind. */
  game.leapTo = (x, z, bedToo = false) => {
    const mine = game.mode === 'bed' ? bed : pim;
    const far = Math.hypot(x - mine.x, z - mine.z);
    leap = { mine, bedToo: bedToo && mine === pim, back: game.mode, ax: mine.x, ay: mine.y, az: mine.z, bx: x, bz: z, t: 0, seconds: 0.7 + far / 90, peak: 5 + far * 0.12 };
    game.mode = 'leap';
    sound.play('boing');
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

  /** If the bed is still coming down out of the sky, let it be down. */
  game.settleBed = () => {
    if (!floatDown) return;
    floatDown = null;
    bed.placeAt(bed.x, bed.z, bed.heading);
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
  function whistle(unasked = false) {
    if (game.mode !== 'foot') return;
    if (!unasked) sound.play('whistle');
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

  /**
   * She has had enough: her free hand lets go of the land and comes for the itch. It costs her some of her
   * moons, and with too few of them left she turns right over instead.
   */
  game.reach = (cost = REACH_COSTS, rest = undefined) => {
    if (night.moons < cost) {
      turnOver();
      return;
    }
    if (!hand.reach(rest)) return;
    night.wakings += 1;
    night.moons -= cost;
    reachCost = cost;
    chase.shake = 1;
    planner.keepFromUnder(hand.lies);
    if (game.nav.goal) game.nav.plan(game.at.x, game.at.z);
    sound.play('reach');
    // What the wardens say at such a moment.
    hud.headline(6);
    if (hand.carries(pim) || (game.mode === 'bed' && hand.carries(bed))) {
      ridingAs = game.mode;
      game.mode = 'carried';
      if (!night.told.carried) {
        night.told.carried = true;
        game.say('', 'You are on the back of her hand, and it is taking you with it. Hold on!');
      }
    } else if (!night.told.reach) {
      night.told.reach = true;
      game.say('', `She itches ${hand.going.itches}! Her hand will come down where the red one is, and stay there.`);
    }
  };

  /** The hall clock. It costs her a moon, unless something has been settled since it last struck, or it wears a nightcap. */
  function strike() {
    const slept = night.capped || (night.settledAt !== null && hourOf(night.settledAt) === struck);
    struck = hourOf(night.seconds);
    sound.play('strike', { times: ((struck + 11) % 12) + 1 });
    if (night.done) return;
    const title = `The clock strikes ${hourName(struck)}`;
    if (slept) {
      writeDown(night, `Slept through ${hourName(struck)}`);
      hud.banner(title, night.capped ? 'She sleeps right through it: nobody can hear a clock in a nightcap.' : 'She sleeps right through it: you settled a trouble in time.', 'strike');
    } else {
      stir.jolt(18);
      const cost = Math.min(1, night.moons - 1);
      night.moons -= cost;
      writeDown(night, `Clock struck ${hourName(struck)}`, -cost);
      hud.banner(title, cost ? `It costs her a moon. Settle a trouble before ${hourName(struck + 1)}, and she sleeps through the next.` : 'She has one moon of sleep left. Settle a trouble, and she gets one back.', 'strike');
    }
    game.nav.reprice();
    game.autosave();
  }

  /** No moons left: she turns right over, and everything that was on her starts again from Palmstead. */
  function turnOver() {
    night.turns += 1;
    writeDown(night, 'She turned right over', 2 - night.moons);
    night.moons = 2;
    stir.level = 12;
    chase.shake = 2;
    sound.play('reach');
    sound.play('handFalls');
    for (const t of game.troubles.five) t.shaken?.(9);
    bed.placeAt(START.x, START.z, START.heading);
    if (game.mode === 'bed') game.mode = 'foot';
    pim.y = Math.max(pim.y, heightAt(pim.x, pim.z));
    game.throwTo(START.x + 8, START.z - 9, 5.4, 150);
    hud.banner('She turned right over', 'Too few moons left. Everyone on her is back at Palmstead.', 'warning');
  }

  /** Down it comes. Whatever was on the ground there is somewhere else now, and so are the roads. */
  function handLands() {
    chase.shake = 1.5;
    stir.level = 6;
    sound.play('handFalls');
    const [px, pz] = [hand.rest.wrist[0], hand.rest.wrist[1]];
    for (const [dx, dz] of [[0, 0], [40, 24], [-30, 30], [46, -26], [90, 0]]) game.motes.burst(px + dx, heightAt(px + dx, pz + dz) + 2, pz + dz, '#fff1dc', 26, 13);
    const near = Math.hypot(px - game.at.x, pz - game.at.z) < 170;
    for (const t of game.troubles.five) t.shaken?.(game.mode === 'carried' ? 0.6 : near ? 1 : 0.3);
    writeDown(night, `${roadOf(hand.rest)} shut`, -reachCost, hand.left === hand.rest ? '' : `${roadOf(hand.left)} open`);
    if (game.mode === 'carried') {
      game.mode = ridingAs;
      const mine = ridingAs === 'bed' ? bed : pim;
      mine.placeAt(mine.x, mine.z, mine.heading);
      game.ride.landed();
    } else if ((game.mode === 'foot' || game.mode === 'bed') && armUnderfoot(game.at.x, game.at.z) > 3) {
      const [x, z] = hand.clearOf(game.at.x, game.at.z);
      const riding = game.mode === 'bed';
      game.throwTo(x, z, 1.7, 24);
      if (riding) bed.placeAt(x + 5, z + 5, bed.heading);
      game.say('', 'Her hand came down right on top of you, and flicked you off again.');
    } else if (game.mode === 'bed') {
      bed.vy = 9;
      bed.grounded = false;
    } else if (game.mode === 'foot') {
      pim.vy = 7;
      pim.grounded = false;
    }
    if (!hand.carries(bed) && game.mode !== 'bed' && armUnderfoot(bed.x, bed.z) > 3) bed.placeAt(...hand.clearOf(bed.x, bed.z), bed.heading);
    else if (hand.carries(bed) && game.mode !== 'bed') bed.placeAt(bed.x, bed.z, bed.heading);
    hand.riders = [];
    remap = 3;
  }

  /** The map after her: roads, planner and paper, one a frame, so that nobody sees the ink dry. */
  function redrawMap() {
    remap -= 1;
    if (remap === 2) {
      planner.keepFromUnder(null);
      for (const box of hand.changed) planner.preparePlanner(box);
    }
    else if (remap === 1) {
      if (game.nav.goal) game.nav.plan(game.at.x, game.at.z);
      hud.banner('The map has moved', `Her hand lies ${hand.rest.on} now. ${sentence(hand.rest.shuts)} is shut, ${hand.left.shuts} is open.`, 'hand');
    } else {
      game.onMapMoved(hand.changed);
      hand.changed = [];
      game.autosave();
    }
  }

  /** The warden's bell. On the back of her hand it asks for a ride; anywhere else she itches where you are looking. */
  function ringBell() {
    if (hand.going || (game.mode !== 'foot' && game.mode !== 'bed')) return;
    if (game.ride.aboard()) {
      game.ride.ring();
      return;
    }
    hand.itch.x = game.at.x + Math.sin(chase.yaw) * 130;
    hand.itch.z = game.at.z + Math.cos(chase.yaw) * 130;
    stir.jolt(36);
    sound.play('bell');
    game.motes.burst(game.at.x, game.at.y + 2.4, game.at.z, '#ffd27a', 12, 5);
  }

  // ---- what E means right now ----

  function* everyOffer() {
    const t = game.tracked();
    for (const trouble of night.settled.size === 5 ? [game.troubles.sigh] : [t, ...game.troubles.five]) {
      if (!night.settled.has(trouble.id)) yield* trouble.offers();
    }
    yield* game.posts.offers();
    yield* game.ride.offers();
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
      if (pim.gliding && !night.told.seed) {
        night.told.seed = true;
        hud.banner('A dandelion seed', 'It makes no noise, and from up here you see what is lost.', 'lamp');
      }
      const speed = Math.hypot(pim.vx, pim.vz);
      night.metres += speed * dt;
      Object.assign(game.at, { x: pim.x, y: pim.y, z: pim.z, heading: pim.heading, speed });
      if (!floatDown) bed.rest(dt);
    } else if (game.mode === 'leap') {
      const { mine, back, ax, ay, az, bx, bz, seconds, peak } = leap;
      leap.t = Math.min(1, leap.t + dt / seconds);
      const { t } = leap;
      const x = lerp(ax, bx, t);
      const z = lerp(az, bz, t);
      const y = Math.max(lerp(ay, heightAt(bx, bz), t) + 4 * peak * t * (1 - t), heightAt(x, z) + 0.2);
      Object.assign(mine, { x, y, z, heading: Math.atan2(bx - ax, bz - az), grounded: false });
      if (mine === pim) Object.assign(pim, { vx: (bx - ax) / seconds, vz: (bz - az) / seconds, airTime: 0.4 + t });
      Object.assign(game.at, { x, y, z, heading: mine.heading, speed: 0 });
      if (t >= 1) {
        game.mode = back;
        mine.placeAt(bx, bz, mine.heading);
        chase.shake = Math.max(chase.shake, 0.35);
        sound.play('thud');
        game.motes.burst(bx, y, bz, '#fff1dc', 12, 4);
        if (leap.bedToo) whistle(true);
        leap = null;
      }
    } else if (game.mode === 'carried') {
      const mine = ridingAs === 'bed' ? bed : pim;
      mine.speed = 0;
      // The sheet goes up for the trip, so that everybody can see who is coming.
      bed.sail = hand.carries(bed) ? 1 : bed.sail;
      bed.fill = 0.7;
      pim.vx = 0;
      pim.vz = 0;
      pim.grounded = true;
      Object.assign(game.at, { x: mine.x, y: mine.y, z: mine.z, heading: mine.heading, speed: 0 });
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
    stir.moons = night.moons;
    if (!hand.going && stir.step(dt, { surface, speed: Math.abs(game.at.speed), rolling, grounded, tiptoe: pim.tiptoe && !rolling, humming: game.humming })) game.reach();
    hand.itch.at(game.at.x, game.at.z, 1 - Math.exp(-stir.noise * 1.6 * dt));
    if (hand.step(dt, time, stir.level) === 'lands') handLands();
    if (stir.level > RESTLESS && !hand.going) {
      shiver -= dt;
      if (shiver <= 0) {
        shiver = 2.6;
        chase.shake = Math.max(chase.shake, 0.55);
        sound.play('mumble');
        if (!night.told.restless) {
          night.told.restless = true;
          game.say('', 'She itches! Get off her bare skin, or stop and hum (hold F), or her hand will come down where the red one is.');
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
      if (hourOf(night.seconds) !== struck) strike();
      for (const t of game.troubles.five) t.step(h, time);
      game.troubles.sigh.step(h, time);
    }
    game.posts.step(dt);
    game.buttons.step(dt, time);
    game.villagers.step(dt, time, game.at.x, game.at.z);

    if (input.take('whistle')) whistle();
    if (input.take('bell')) ringBell();
    if (remap > 0) redrawMap();
    const wish = WAYS.find((way) => input.take(way)) ?? (input.take('route') ? game.nav.next() : null);
    if (wish) {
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
    giveHints();
    sinceSave += dt;
    if (sinceSave > 12 && settledDown && falling === 0) game.autosave();

    // Pose, then look.
    bed.pose(dt, time, smoothstep(1.6, 3.4, world.evening.position));
    if (game.mode === 'bed' || game.mode === 'fly' || (game.mode === 'carried' && ridingAs === 'bed') || (game.mode === 'leap' && leap.back === 'bed')) {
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
    const shotMode = pim.gliding && game.mode === 'foot' ? 'glide' : { thrown: 'air', leap: leap?.back, still: 'foot' }[game.mode] ?? game.mode;
    const toward = hand.going ? Math.atan2(hand.going.wrist[0] - game.at.x, hand.going.wrist[1] - game.at.z) : 0;
    chase.step(dt, { ...game.at, mode: shotMode, toward }, input.takeLook());
    if (!night.done) leaveTracks(night, game.at);
    speedLines.step(dt, bed, game.mode === 'bed' || game.mode === 'fly', game.mode === 'fly');
    game.motes.step(dt, game.at, viewHeight);
    world.step(dt, { focus: game.at, camera: chase.eye, night });
    game.fade = falling > 0 ? 1 - smoothstep(0.25, 0.65, falling) + smoothstep(0.85, 1.45, falling) : 1;
    sound.step(dt, { game, time });
    hud.step(dt, game, time);
  };

  /** A few words about the controls, each given once, when they are first some use. */
  function giveHints() {
    const { told } = night;
    if (game.mode === 'foot' && !told.mount && night.seconds > 0.5) {
      told.mount = true;
      hud.hint('move');
    }
    if (game.mode === 'bed') {
      if (!told.pedal) {
        told.pedal = true;
        sailWaits = night.seconds + 5;
        hud.hint('pedal');
      } else if (!told.sail) {
        // Said while her breath really is behind you, unsaid when it turns, until the sheet has gone up once.
        const tail = Math.sin(bed.heading) * (bed.x + 474) + Math.cos(bed.heading) * bed.z;
        const fair = night.seconds > sailWaits && breath.flow * tail > 0 && Math.abs(breath.flow) > 0.4;
        if (fair && bed.sail > 0.6) told.sail = true;
        if (fair !== saidSail && (saidSail || Math.abs(bed.speed) > 7)) {
          saidSail = fair;
          hud.hint(fair ? 'sail' : null);
        }
      } else if (!told.routes && night.metres > 260) {
        told.routes = true;
        hud.hint('routes');
      }
    }
  }

  /** Put everything where a saved night left it, or at the start of a new one. */
  game.begin = (saved) => {
    struck = hourOf(night.seconds);
    const moved = hand.lie(night.hand, night.handLeft);
    for (const box of moved) planner.preparePlanner(box);
    if (moved.length > 0) game.onMapMoved(moved);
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
