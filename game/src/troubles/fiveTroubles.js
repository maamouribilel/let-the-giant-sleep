// The five troubles that keep her from sleeping, in the order the map suggests them (any order
// works), and the long sigh that ends the night. Each is an object with the same few parts:
//   title, pitch, home   what the map and the task card say about it, and where it is
//   task()               the next step, as { step, goal, gauge?, count? }
//   offers()             what the E key can do right now, and where
//   step(dt, time)       one frame of it
//   save(), load()       what a saved night has to remember
import { createWarmMilk } from './warmMilk.js';
import { createTickle } from './tickledNose.js';
import { createColdFoot } from './coldFoot.js';
import { createLostSheep } from './lostSheep.js';
import { createRinging } from './ringingEar.js';
import { createLongSigh } from './longSigh.js';

export function createTroubles(game) {
  const five = [createWarmMilk(game), createTickle(game), createColdFoot(game), createLostSheep(game), createRinging(game)];
  const sigh = createLongSigh(game);
  const byId = Object.fromEntries([...five, sigh].map((t) => [t.id, t]));
  return {
    five,
    sigh,
    byId,
    all: [...five, sigh],
    /** The next unsettled trouble after this one, or the long sigh when none is left. */
    next(settled) {
      return five.find((t) => !settled.has(t.id)) ?? sigh;
    },
  };
}
