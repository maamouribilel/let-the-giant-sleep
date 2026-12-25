// The hall clock, out in the clouds, strikes every hour, and every strike costs her a moon of sleep, down to
// her last one. But settle one of her troubles before it strikes, or give it a nightcap, and she sleeps right
// through. So the slow way has its price as well.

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

export function createHallClock(game) {
  const { night, stir, sound, hud } = game;
  /** The hour it struck last. */
  let struck = hourOf(night.seconds);

  function strike() {
    const slept = night.capped || (night.settledAt !== null && hourOf(night.settledAt) === struck);
    struck = hourOf(night.seconds);
    sound.play('strike', { times: ((struck + 11) % 12) + 1 });
    if (night.done) return;
    const title = `The clock strikes ${hourName(struck)}`;
    if (slept) {
      game.writeDown(`Slept through ${hourName(struck)}`);
      hud.banner(title, night.capped ? 'She sleeps right through it: nobody can hear a clock in a nightcap.' : 'She sleeps right through it: you settled a trouble in time.', 'strike');
    } else {
      stir.jolt(18);
      const cost = Math.min(1, night.moons - 1);
      night.moons -= cost;
      game.writeDown(`Clock struck ${hourName(struck)}`, -cost);
      hud.banner(title, cost ? `It costs her a moon. Settle a trouble before ${hourName(struck + 1)}, and she sleeps through the next.` : 'She has one moon of sleep left. Settle a trouble, and she gets one back.', 'strike');
    }
    game.nav.reprice();
    game.autosave();
  }

  return {
    /** Set it by the night, without a sound. */
    wind() {
      struck = hourOf(night.seconds);
    },
    step() {
      if (hourOf(night.seconds) !== struck) strike();
    },
  };
}
