// The hall clock, out in the clouds. Every hour it strikes costs her a moon of sleep, unless something has
// been settled since it last struck, or it wears a nightcap.
import { hourName, hourOf } from '../giant/clockStrikes.js';
import { writeDown } from './nightSoFar.js';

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
