// What a way will cost before you take it: ride it once in the mind, add up every metre she would feel,
// and say how long it takes, how many of her moons it costs, and which road her hand would shut.
import { reachFor, runsUnder } from '../giant/handShutsRoads.js';
import { roadOf } from '../giant/sevenHandRests.js';
import { feltBy, REACH_COSTS, RESTLESS, RIDE_COSTS, SETTLES, stirredBy } from '../giant/noiseStirsHer.js';

/** How fast the bed usually goes, and Pim, in metres a second. */
const ROLLING = 17;
const WALKING = 7.4;

const paceOn = (surface, riding) => (riding ? ROLLING * surface.pace : WALKING);

/** How long a line takes, in seconds. `surfaceAt` says what the ground is at a point. */
export function secondsFor(points, { riding, surfaceAt }) {
  let seconds = 0;
  for (let i = 1; i < points.length; i += 1) seconds += (points[i].at - points[i - 1].at) / paceOn(surfaceAt(points[i].x, points[i].z), riding);
  return seconds;
}

/** What she does about it, in a few words: her hand shuts a road, or she has no moons left to spend. */
const outcome = (cost, stir, rest) => (stir.moons < cost ? 'she turns over!' : `shuts ${roadOf(rest)}`);

/** { seconds, moons, stirs, shuts, words }: what a way asks of you, and of her. */
export function priceOfAWay(route, { stir, riding, hand, surfaceAt }) {
  if (route.ride) return { seconds: route.seconds, moons: RIDE_COSTS, stirs: 100, shuts: route.rest, words: outcome(RIDE_COSTS, stir, route.rest) };
  const seconds = secondsFor(route.points, { riding, surfaceAt });
  if (hand.going && runsUnder(route, hand.lies)) return { seconds, moons: 0, stirs: 100, shuts: hand.going, shut: true, words: 'her hand falls on it' };
  let level = hand.going ? 0 : stir.level;
  let most = level;
  let [x, z, weight] = [0, 0, 0];
  for (let i = 1; i < route.points.length; i += 1) {
    const p = route.points[i];
    const surface = surfaceAt(p.x, p.z);
    const speed = paceOn(surface, riding);
    const felt = feltBy(surface, speed, riding, stir.hush);
    level = Math.max(0, level + (felt > 0.03 ? stirredBy(felt, stir.moons) : -SETTLES) * ((p.at - route.points[i - 1].at) / speed));
    most = Math.max(most, level);
    x += p.x * felt;
    z += p.z * felt;
    weight += felt;
    if (level < 100) continue;
    const shuts = reachFor(x / weight, z / weight, hand.going ?? hand.rest);
    return { seconds, moons: REACH_COSTS, stirs: 100, shuts, words: outcome(REACH_COSTS, stir, shuts) };
  }
  const stirs = Math.round(most);
  if (route.loud <= 24 || stirs < 12) return { seconds, moons: 0, stirs, shuts: null, words: 'she sleeps on' };
  return { seconds, moons: 0, stirs, shuts: null, words: stirs > RESTLESS ? 'go gently: she stirs' : 'she sleeps on' };
}
