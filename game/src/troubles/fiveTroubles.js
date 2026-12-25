// The five troubles that keep her from sleeping, in the order the map suggests them (any order
// works), the long sigh that ends the night, and what settling one of them brings. Each is an
// object with the same few parts:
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
import { MOONS } from '../giant/noiseStirsHer.js';
import { CHARM_NAMES } from '../world/cotMobile.js';

export function createTroubles(game) {
  const { night, world, stir, sound, hud } = game;
  const five = [createWarmMilk(game), createTickle(game), createColdFoot(game), createLostSheep(game), createRinging(game)];
  const sigh = createLongSigh(game);
  const byId = Object.fromEntries([...five, sigh].map((t) => [t.id, t]));
  /** The first one still unsettled, or the long sigh when none is left. */
  const next = () => five.find((t) => !night.settled.has(t.id)) ?? sigh;

  return {
    five,
    sigh,
    byId,
    all: [...five, sigh],

    /** The one on your card. */
    tracked: () => (night.settled.size === five.length ? sigh : byId[night.tracked]),
    track(id) {
      night.tracked = id;
      game.clearPin();
    },

    /** She sleeps a moon deeper and stops itching, the evening goes on by one step, a charm lights up over her, and the next trouble is on your card. */
    settle(id, line) {
      if (night.settled.has(id)) return;
      night.settled.add(id);
      night.settledAt = night.seconds;
      const trouble = byId[id];
      const count = night.settled.size;
      world.evening.settle(count);
      stir.level = 0;
      const deeper = Math.min(1, MOONS - night.moons);
      night.moons += deeper;
      game.writeDown(`${trouble.title} settled`, deeper);
      sound.play('settled', { step: count });
      hud.banner(`${trouble.title}, settled`, line, 'settled', count);
      hud.toast(`The ${CHARM_NAMES[id]} lights up on her mobile`);
      game.pin = null;
      if (night.tracked === id) night.tracked = next().id;
      game.autosave();
    },
  };
}
