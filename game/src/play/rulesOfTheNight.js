// The rules of one night: who is where, what settling a trouble brings, how noise becomes an itch, and the
// order in which every part of the world takes its step.
import { createStir, MOONS, RESTLESS } from '../giant/noiseStirsHer.js';
import { createMapMoves } from '../giant/theMapMoves.js';
import { createThreeWays, WAYS } from '../route/threeWays.js';
import { priceOfAWay, secondsFor } from '../route/priceOfAWay.js';
import { createRide, planRide } from '../route/rideHerHand.js';
import { createNightPost } from '../errands/nightPost.js';
import { createTroubles } from '../troubles/fiveTroubles.js';
import { whatYouPass } from '../route/whatYouPass.js';
import { createGettingAbout } from './gettingAbout.js';
import { createHallClock } from './hallClock.js';
import { createWithinReach } from './withinReach.js';
import { createEdge } from './overTheEdge.js';
import { createFirstHints } from './firstHints.js';
import { createLostButtons } from '../finds/lostButtons.js';
import { createBedpostLamps } from '../finds/bedpostLamps.js';
import { findPlaces, stillToFind } from '../finds/placesFound.js';
import { writeDown } from './nightSoFar.js';
import { leaveTracks } from './ownTracks.js';
import { saveNight } from './savedNight.js';
import breath, { stepBreath } from '../giant/herBreath.js';
import { createHerHand } from '../giant/herHand.js';
import * as planner from '../route/planner.js';
import { createTrail } from '../route/trail.js';
import { createSailbed } from '../actors/sailbed.js';
import { createSpeedLines } from '../actors/speedLines.js';
import { createWarden } from '../actors/warden.js';
import { createVillagers } from '../actors/villagers.js';
import * as land from '../world/land.js';
import { CHARM_NAMES } from '../world/cotMobile.js';
import { PLACES } from '../world/landmarks.js';
import { createMotes } from '../world/motes.js';
import { buttonMaker } from '../props/buttons.js';
import { smoothstep } from '../util/math.js';

/** Where a new night begins: the bed on the road through Palmstead, and Pim some steps behind it. Straight ahead is the bed, and beyond it her face. */
export const START = { x: 12, z: 436, heading: -1.85 };
const FIRST_LOOK = { yaw: -2.23, pitch: 0.11, back: 8 };
const STEP = 1 / 60;
const { surfaceAt } = land;

export function createGame({ world, input, chase, sound, hud, night }) {
  const { scene } = world;
  const game = {
    world, input, chase, sound, hud, night,
    /** foot, bed, leap, thrown, carried, lift, fly or still. */
    mode: 'foot',
    /** On foot or on the bed, while her hand carries you. */
    carriedAs: 'foot',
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
    priceOf: (route) => priceOfAWay(route, { stir, riding: riding(), hand, surfaceAt, night, finds: whatYouPass(route.ride ? [...route.points, ...route.after] : route.points, stillToFind(game)) }),
  });
  game.ride = createRide(game);
  /** Told of every part of the map that is no longer as it was: the page paints those again. */
  game.onMapMoved = () => {};
  game.buttons = createLostButtons(game);
  game.posts = createBedpostLamps(game);
  game.post = createNightPost(game);
  game.troubles = createTroubles(game);

  const about = createGettingAbout(game);
  const edge = createEdge(game);
  const moves = createMapMoves(game, { planner, land, home: START });
  const clock = createHallClock(game);
  const nearby = createWithinReach(game, about);
  const giveHints = createFirstHints({ game, night, hud, bed });
  let time = 0;
  let sinceSave = 0;
  let shiver = 0;

  // ---- things the troubles and finds ask of the game ----

  game.writeDown = (...line) => writeDown(night, ...line);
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
    game.writeDown(`${trouble.title} settled`, deeper);
    sound.play('settled', { step: count });
    hud.banner(`${trouble.title}, settled`, line, 'settled', count);
    hud.toast(`The ${CHARM_NAMES[id]} lights up on her mobile`);
    game.pin = null;
    if (night.tracked === id) night.tracked = game.troubles.next(night.settled).id;
    game.autosave();
  };

  game.autosave = () => {
    sinceSave = 0;
    const { x, z, heading } = about.bound ?? game.at;
    saveNight(night, { x, z, heading, bed: { x: bed.x, z: bed.z, heading: bed.heading }, riding: game.mode === 'bed' || game.mode === 'fly' }, Object.fromEntries(game.troubles.five.map((t) => [t.id, t.save()])));
  };

  game.hold = (on) => {
    game.held = on;
  };
  game.finish = () => {
    game.ended = true;
    game.autosave();
    hud.ending(night, { buttons: game.buttons.items.length, places: PLACES.length, letters: [game.post.delivered().length, game.post.letters.length] });
  };

  function refreshGoal() {
    const goal = game.pin ?? game.tracked().task().goal;
    game.nav.setGoal(goal, game.at.x, game.at.z);
  }

  /** What she feels of the way you are going, and what comes of it: an itch, and in the end her hand. */
  function stirHer(dt) {
    const rolling = game.mode === 'bed';
    const surface = surfaceAt(game.at.x, game.at.z);
    const grounded = rolling ? bed.grounded : game.mode === 'foot' && pim.grounded;
    stir.moons = night.moons;
    if (!hand.going && stir.step(dt, { surface, speed: Math.abs(game.at.speed), rolling, grounded, tiptoe: pim.tiptoe && !rolling, humming: game.humming })) game.reach();
    hand.itch.at(game.at.x, game.at.z, 1 - Math.exp(-stir.noise * 1.6 * dt));
    game.ride.tune.step(dt);
    if (hand.step(dt, time, stir.level) === 'lands') moves.lands();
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
      about.step(h);
      edge.step(h);
      stirHer(h);
      if (!game.ended) night.seconds += h;
      clock.step();
      for (const t of game.troubles.five) t.step(h, time);
      game.troubles.sigh.step(h, time);
    }
    game.posts.step(dt);
    game.buttons.step(dt, time);
    game.villagers.step(dt, time, game.at.x, game.at.z);

    if (input.take('whistle')) about.whistle();
    if (input.take('bell')) moves.ringBell();
    moves.step();
    const wish = WAYS.find((way) => input.take(way)) ?? (input.take('route') ? game.nav.next() : null);
    if (wish) {
      game.nav.choose(wish);
      sound.play('tick');
    }
    if (game.mode === 'bed' && night.done && input.take('jump') && Math.abs(bed.speed) > 9 && breath.phase === 'out') game.takeOff();
    game.offer = game.held ? null : nearby.nearest();
    if (input.take('use') && game.offer?.act) game.offer.act();

    refreshGoal();
    const settledDown = game.mode === 'foot' || (game.mode === 'bed' && bed.grounded);
    game.nav.step(dt, time, game.at.x, game.at.z, settledDown);
    findPlaces(game);
    giveHints();
    sinceSave += dt;
    if (sinceSave > 12 && settledDown && !edge.over) game.autosave();

    // Pose, then look.
    about.pose(dt, time, smoothstep(1.6, 3.4, world.evening.position));
    chase.step(dt, { ...game.at, mode: about.shot, awe: hand.going !== null && game.mode !== 'carried' }, input.takeLook());
    if (!night.done) leaveTracks(night, game.at);
    speedLines.step(dt, bed, game.mode === 'bed' || game.mode === 'fly', game.mode === 'fly');
    game.motes.step(dt, game.at, viewHeight);
    world.step(dt, { focus: game.at, camera: chase.eye, night });
    game.fade = edge.fade;
    sound.step(dt, { game, time });
    hud.step(dt, game, time);
  };

  /** Put everything where a saved night left it, or at the start of a new one. */
  game.begin = (saved) => {
    clock.wind();
    const moved = hand.lie(night.hand, night.handLeft);
    for (const box of moved) planner.preparePlanner(box);
    if (moved.length > 0) game.onMapMoved(moved);
    if (saved) {
      const { where, troubles } = saved;
      for (const t of game.troubles.five) t.load(troubles?.[t.id]);
      bed.placeAt(where.bed.x, where.bed.z, where.bed.heading);
      pim.placeAt(where.x, where.z, where.heading);
      if (where.riding) about.mount();
      chase.cut(where.heading);
    } else {
      bed.placeAt(START.x, START.z, START.heading);
      const { yaw, pitch, back } = FIRST_LOOK;
      pim.placeAt(START.x - Math.sin(yaw) * back, START.z - Math.cos(yaw) * back, yaw);
      chase.cut(yaw, pitch);
    }
    game.buttons.load();
    world.evening.settle(night.settled.size, true);
    Object.assign(game.at, { x: pim.x, y: pim.y, z: pim.z, heading: pim.heading, speed: 0 });
    refreshGoal();
  };
  return game;
}
