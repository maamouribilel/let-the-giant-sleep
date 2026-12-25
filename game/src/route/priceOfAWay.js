// What a way will cost before you take it, and what it is good for: ride it once in the mind, add up every
// metre she would feel, and say how long it takes, whether the clock strikes first, how many of her moons
// are gone by then, which road her hand would shut and which it would open, and what there is to find.
import { clockTime, hourName, hourOf, moonsForStrikes, strikesIn } from '../giant/clockStrikes.js';
import { reachFor, runsUnder } from '../giant/handShutsRoads.js';
import { whatYouPass } from './whatYouPass.js';
import { roadOf } from '../giant/sevenHandRests.js';
import { feltBy, REACH_COSTS, RIDE_COSTS, SETTLES, stirredBy } from '../giant/noiseStirsHer.js';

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

/** How a way that does not wake her leaves her, by the most it stirs her, out of 100. */
const HALF = 40;
const NEARLY = 72;

/** { seconds, moons, shuts, shut, words, finds }: what a way asks of you and of her, and what it has for you. `things` is all there is left to find. */
export function priceOfAWay(route, { stir, riding, hand, surfaceAt, night, things }) {
  const seconds = route.ride ? route.seconds : secondsFor(route.points, { riding, surfaceAt });
  const struck = moonsForStrikes(night, strikesIn(night, seconds));
  const finds = whatYouPass(route.ride ? [...route.points, ...route.after] : route.points, things);
  const lies = hand.going ?? hand.rest;
  /** `noise` is the moons it costs her to be woken by this way, and `rest` where her hand ends up. */
  const bill = (noise, rest, calm) => {
    const moons = noise + struck;
    const words = moons > stir.moons ? 'she turns over!' : rest ? `shuts ${roadOf(rest)}, opens ${roadOf(lies)}` : struck > 0 ? `strikes ${hourName(hourOf(night.seconds) + 1)}` : calm;
    return { seconds, moons, shuts: rest, words, finds };
  };
  if (route.ride) return bill(RIDE_COSTS, route.rest);
  if (hand.going && runsUnder(route, hand.lies)) return { ...bill(0, hand.going), shut: true, words: 'her hand falls on it' };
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
    if (level >= 100) return bill(REACH_COSTS, reachFor(x / weight, z / weight, lies));
  }
  return bill(0, null, most > NEARLY ? 'nearly wakes her' : most > HALF ? 'half wakes her' : `there by ${clockTime(night.seconds + seconds)}`);
}
