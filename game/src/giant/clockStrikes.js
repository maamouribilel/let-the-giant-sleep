// The hall clock strikes every hour, and every strike costs her a moon of sleep, down to her last one.
// But settle one of her troubles before it strikes, and she sleeps right through. So the slow way has
// its price as well.

/** The watch begins at nine in the evening, and a minute of the night goes by in five seconds. */
const BEGINS = 9 * 60;
export const MINUTE = 5;
const NAMES = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];

/** Minutes past noon, `seconds` into the watch. */
export const minutesOf = (seconds) => BEGINS + seconds / MINUTE;
export const hourOf = (seconds) => Math.floor(minutesOf(seconds) / 60);
export const hourName = (hour) => NAMES[hour % 12];
/** As the dial has it: 9:47. */
export const clockTime = (seconds) => `${((hourOf(seconds) + 11) % 12) + 1}:${String(Math.floor(minutesOf(seconds)) % 60).padStart(2, '0')}`;

/** Seconds until it strikes again. */
export const untilStrike = (seconds) => ((hourOf(seconds) + 1) * 60 - minutesOf(seconds)) * MINUTE;
/** Whether she will sleep through the next strike: something has been settled since the last one, or the clock wears a nightcap. */
export const sleepsThrough = (night) => night.done || night.capped || (night.settledAt !== null && hourOf(night.settledAt) === hourOf(night.seconds));

/** How often it will strike in the next `more` seconds, and how many moons that takes from her. */
export const strikesIn = (night, more) => hourOf(night.seconds + more) - hourOf(night.seconds);
export const moonsForStrikes = (night, strikes) => (night.done || night.capped ? 0 : Math.max(0, Math.min(strikes - (sleepsThrough(night) ? 1 : 0), night.moons - 1)));
