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

/**
 * { seconds, moons, shuts, shut, pays, gets }: what a way takes, from you and from her, and what it is good for.
 * `pays` and `gets` are the words on its tag, on top of the seconds and the moons. `things` is all there is left to find.
 */
export function priceOfAWay(route, { stir, riding, hand, surfaceAt, night, things }) {
  const seconds = route.ride ? route.seconds : secondsFor(route.points, { riding, surfaceAt });
  const struck = moonsForStrikes(night, strikesIn(night, seconds));
  const lies = hand.going ?? hand.rest;
  const finds = whatYouPass(route.ride ? [...route.points, ...route.after] : route.points, things);
  /** `noise` is the moons it costs her to be woken by this way, `rest` where her hand ends up, `calm` what is left to say if she sleeps on. */
  const bill = (noise, rest, calm) => {
    const moons = noise + struck;
    if (noise > stir.moons - struck) return { seconds, moons, shuts: rest, pays: 'she turns over!', gets: '' };
    if (rest) return { seconds, moons, shuts: rest, pays: `shuts ${roadOf(rest)}`, gets: `opens ${roadOf(lies)}` };
    return { seconds, moons, shuts: null, pays: struck > 0 ? `strikes ${hourName(hourOf(night.seconds) + 1)}` : calm, gets: finds || `there by ${clockTime(night.seconds + seconds)}` };
  };
  if (route.ride) return bill(RIDE_COSTS, route.rest);
  if (hand.going && runsUnder(route, hand.lies)) return { ...bill(0, null, ''), shut: true, pays: 'her hand falls on it', gets: '' };
  let level = hand.going ? 0 : stir.level;
  let most = level;
  let [x, z, weight] = [0, 0, 0];
  for (let i = 1; i < route.points.length; i += 1) {
    const p = route.points[i];
    const surface = surfaceAt(p.x, p.z);
    const speed = paceOn(surface, riding);
    const felt = feltBy(surface, speed, riding, riding ? stir.hush : stir.tread);
    level = Math.max(0, level + (felt > 0.03 ? stirredBy(felt, stir.moons) : -SETTLES) * ((p.at - route.points[i - 1].at) / speed));
    most = Math.max(most, level);
    x += p.x * felt;
    z += p.z * felt;
    weight += felt;
    if (level >= 100) return bill(REACH_COSTS, reachFor(x / weight, z / weight, lies));
  }
  return bill(0, null, most > NEARLY ? 'nearly wakes her' : most > HALF ? 'half wakes her' : '');
}
