// The four pictures the game is shown by, each a real moment of play set up from ?shot=<name>:
// the same world, the same rules and the same interface, started from a fixed spot, breath and hour.
// tools/capture.mjs takes them.
import { setBreath } from './giant/breath.js';

const WEST = -Math.PI / 2;
const EAST = Math.PI / 2;
const TAUGHT = { mount: true, pedal: true, sail: true, routes: true, hum: true, whistle: true, fly: true };

/** A night already under way: what is settled and found, and which trouble is on the card. */
const night = (tracked, settled, found, buttons, more = {}) => () => ({
  tracked,
  settled: new Set(settled),
  found: new Set(found),
  buttons: new Set(Array.from({ length: buttons }, (_, i) => i)),
  told: { ...TAUGHT },
  ...more,
});
const press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));

/** Put the player on the bed, moving. `up` is metres off the ground. */
function ride(game, { x, z, heading, speed, up = 0 }) {
  const { bed } = game;
  bed.placeAt(x, z, heading);
  bed.y += up;
  bed.grounded = up === 0;
  bed.speed = speed;
  bed.vx = Math.sin(heading) * speed;
  bed.vz = Math.cos(heading) * speed;
  game.mode = 'bed';
  game.nav.plan(x, z);
}

/** Put the player on foot, setting off. */
function walk(game, { x, z, heading }) {
  game.pim.placeAt(x, z, heading);
  game.mode = 'foot';
  game.nav.plan(x, z);
  press('KeyW');
}

export const SCENES = {
  // Off the top of her knee on a breath in, with the whole of her ahead and the mobile turning over her.
  cover: {
    night: night('tickle', [], ['palmstead', 'dairy', 'kneecap', 'tarn', 'pinwood'], 5),
    pose({ game, chase }) {
      setBreath(0.68);
      ride(game, { x: 214, z: -60, heading: WEST, speed: 24, up: 40 });
      press('Space');
      chase.cut(WEST, 0.18);
      return 44;
    },
  },
  // The paper map: a portrait of her, five troubles, and two ways from her lips to her cold foot.
  map: {
    night: night('foot', ['milk', 'tickle'], ['palmstead', 'dairy', 'lips', 'nose', 'lashwood', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'southWest', 'southEast', 'bear', 'toes'], 9, { lamps: { southWest: true, southEast: true } }),
    pose({ game, chase }) {
      setBreath(0.2);
      ride(game, { x: -462, z: 40, heading: EAST, speed: 0 });
      chase.cut(EAST, 0.3);
      return 30;
    },
    after({ map }) {
      map.toggle(true);
    },
  },
  // On foot through the village in the palm of her hand, the bed left by the road with two sheep aboard,
  // and the mobile over the rooftops with its first charm lit.
  village: {
    night: night('sheep', ['milk'], ['palmstead', 'dairy', 'lips', 'kneecap', 'pinwood'], 7, { lamps: { southEast: true } }),
    pose({ game, chase }) {
      game.troubles.byId.sheep.load({ states: ['aboard', 'aboard', 'lost', 'lost', 'lost'] });
      setBreath(0.1);
      game.bed.placeAt(22, 408, 2.4);
      walk(game, { x: 34, z: 414, heading: 3.8 });
      chase.cut(3.8, 0.04);
      return 40;
    },
  },
  // The long sigh is over, she is fast asleep, and the bed can go where it likes.
  night: {
    night: night('sheep', ['milk', 'tickle', 'foot', 'sheep', 'ringing'], ['palmstead', 'dairy', 'lips', 'nose', 'lashwood', 'earwell', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'fence', 'southWest', 'southEast', 'northWest', 'bear', 'toes', 'pinwood'], 17, { done: true, lamps: { southWest: true, southEast: true, northWest: true, northEast: true } }),
    pose({ game, chase, world }) {
      setBreath(0.7);
      ride(game, { x: 60, z: 60, heading: WEST - 0.08, speed: 27, up: 60 });
      game.mode = 'fly';
      game.bed.flying = true;
      world.aurora = 1;
      press('Space');
      chase.cut(WEST - 0.08, 0.06);
      return 40;
    },
  },
};
