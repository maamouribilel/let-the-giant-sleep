// The night so far: what you have settled, which roads her hand has shut, how often the clock struck,
// and what each of them did to her sleep. The last few lines stand in the corner of the map.
import { clockTime } from '../giant/clockStrikes.js';

const KEPT = 40;

/** Write a line down. `moons` is what it gave her or took from her: 1, -2 or 0. */
export function writeDown(night, words, moons = 0) {
  night.log.push({ at: night.seconds, words, moons });
  if (night.log.length > KEPT) night.log.shift();
}

/** The last `n` lines, the newest at the end: { time, words, moons }. */
export const lastLines = (night, n) => night.log.slice(-n).map(({ at, words, moons }) => ({ time: clockTime(at), words, moons }));
