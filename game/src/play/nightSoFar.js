// The night so far: what you have settled, which roads her hand has shut and opened, how often the clock
// struck, and what each of them did to her sleep. The last few lines stand on the glass and on the map.
import { clockTime } from '../giant/clockStrikes.js';

const KEPT = 40;

/** Write a line down. `moons` is what it gave her or took from her: 1, -2 or 0. `gain` says what good came of it. */
export function writeDown(night, words, moons = 0, gain = '') {
  night.log.push({ at: night.seconds, words, moons, gain });
  if (night.log.length > KEPT) night.log.shift();
}

/** The last `n` lines no older than `age` seconds, the newest at the end, as they are read out: time, what happened, what came of it. */
export const lastLines = (night, n, age = Infinity) => night.log.slice(-n).filter(({ at }) => night.seconds - at < age)
  .map(({ at, words, moons, gain }) => `<li><time>${clockTime(at)}</time> <i class="${moons < 0 ? 'less' : ''}">${words}</i>${gain ? ` <i class="more">${gain}</i>` : ''}${moons ? ` <b class="${moons > 0 ? 'more' : 'less'}">${moons > 0 ? '+' : '−'}${Math.abs(moons)}</b>` : ''}</li>`).join('');
