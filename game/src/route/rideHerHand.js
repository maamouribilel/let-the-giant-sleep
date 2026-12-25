// The third way: over the top. Climb onto her hand, ring your bell, and she reaches for wherever you
// are bound with you on the back of it. It is the shortest way there is, it costs two of her moons,
// and it leaves her hand lying across a different road.
import { backOf, besideHand, HAND_RESTS } from '../giant/sevenHandRests.js';
import { LANDS, LINGERS } from '../giant/handShutsRoads.js';
import { createHumToHer } from '../giant/humToHer.js';
import { RIDE_COSTS } from '../giant/noiseStirsHer.js';

/** Climbing on and off again, in seconds. */
const SCRAMBLE = 3;
/** How near her hand you have to be to climb on. */
const NEAR = 15;

/** Which of the other places she can lie leaves you nearest to a point, and where you would get down. */
export function bestLanding(goal, lying) {
  let best = null;
  for (const rest of HAND_RESTS) {
    if (rest === lying) continue;
    const down = besideHand(rest, goal.x, goal.z);
    const far = Math.hypot(down[0] - goal.x, down[1] - goal.z);
    if (!best || far < best.far) best = { rest, down, far };
  }
  return best;
}

/**
 * The way by her hand from (x, z) to a goal, or null if there is none: to the hand on the ground, through the
 * air on the back of it, and on from where it comes down. `plan` finds a way over the land, `secondsOf` times it.
 */
export function planRide(x, z, goal, { hand, plan, secondsOf }) {
  const lying = hand.going ?? hand.rest;
  const { rest, down } = bestLanding(goal, lying);
  const up = besideHand(lying, x, z);
  const there = plan(x, z, up[0], up[1]);
  const after = plan(down[0], down[1], goal.x, goal.z);
  if (!there || !after) return null;
  return {
    ride: true, rest, up, down, points: there.points, after: after.points,
    first: there.length, length: there.length + after.length, loud: there.loud + after.loud,
    seconds: secondsOf(there.points) + SCRAMBLE + LANDS + LINGERS + secondsOf(after.points),
  };
}

/** The doing of it: what E means beside her hand and on the back of it, and what the bell does up there. */
export function createRide(game) {
  const { hand, night } = game;
  let bound = null;

  /** Where you are bound, or, with nowhere to go, wherever you are looking. */
  const goal = () => game.nav.goal ?? { x: game.at.x + Math.sin(game.chase.yaw) * 300, z: game.at.z + Math.cos(game.chase.yaw) * 300 };

  const ride = {
    /** What you hum to her on the way, when she holds you up before her face. */
    tune: createHumToHer(game),
    /** Whether you are up on her hand. */
    aboard: () => game.world.armUnderfoot(game.at.x, game.at.z) > 5,

    * offers() {
      if (hand.going || (game.mode !== 'foot' && game.mode !== 'bed')) return;
      const { x, z } = game.at;
      if (ride.aboard()) {
        const { rest } = bestLanding(goal(), hand.rest);
        yield { x, z, r: 1, from: 'any', label: `Ring for a ride to ${rest.near}`, act: ride.ring };
        return;
      }
      const [ax, az] = besideHand(hand.rest, x, z, 0);
      if (Math.hypot(ax - x, az - z) < NEAR) yield { x, z, r: 2.5, from: 'any', label: 'Climb onto her hand', act: () => game.leapTo(...backOf(hand.rest), Math.hypot(game.bed.x - x, game.bed.z - z) < 60) };
    },

    /** Up on her hand, the bell is a word in her ear: off she goes, and you with her. */
    ring() {
      const { rest, down } = bestLanding(goal(), hand.rest);
      bound = down;
      game.settleBed();
      game.sound.play('bell');
      game.reach(RIDE_COSTS, rest);
      night.rides += 1;
    },

    /** She has put her hand down again: slide off it on the side you were going to. */
    landed() {
      if (!bound) return;
      const [x, z] = bound;
      bound = null;
      game.leapTo(x, z, hand.carries(game.bed));
    },
  };
  return ride;
}
