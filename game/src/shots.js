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

/** Half way through the night post, with a letter still in the satchel. */
const POST = { nan: 'delivered', spy: 'delivered', pip: 'carried', curd: 'delivered' };

export const SCENES = {
  // Off the top of her knee with a churn of warm milk aboard: the whole of her ahead, asleep under the
  // mobile, and the lights of the quiet way running down the quilt toward her lips.
  cover: {
    night: night('milk', [], ['palmstead', 'dairy', 'kneecap', 'tarn', 'pinwood', 'heartbeat'], 9, { post: POST }),
    pose({ game, chase }) {
      setBreath(0.68);
      game.troubles.byId.milk.load({ level: 92 });
      ride(game, { x: 140, z: -30, heading: WEST, speed: 13, up: 38 });
      press('Space');
      chase.cut(WEST + 0.3, 0.14);
      chase.zoom = 0.8;
      chase.idle = 0;
      return 40;
    },
  },
  // The paper map: a portrait of her, five troubles, two ways from her lips to her cold foot, and the logbook.
  map: {
    night: night('foot', ['milk', 'tickle'], ['palmstead', 'dairy', 'lips', 'nose', 'lashwood', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'southWest', 'southEast', 'bear', 'toes'], 15, { lamps: { southWest: true, southEast: true }, post: POST }),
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
  // On foot in the village in the palm of her hand: neighbours out late, the bed parked in the lane, Nan
  // Bobbin with a letter for the far side of her, and her sleeping face between the rooftops.
  village: {
    night: night('sheep', ['milk'], ['palmstead', 'dairy', 'kneecap', 'tarn', 'pinwood'], 9, { lamps: { southEast: true }, post: { curd: 'delivered', spy: 'delivered' } }),
    pose({ game, chase }) {
      setBreath(0.1);
      game.bed.placeAt(23.3, 395.7, -0.6);
      game.pim.placeAt(27.4, 406.6, -1.9);
      game.mode = 'foot';
      game.nav.plan(27.4, 406.6);
      press('KeyE');
      chase.cut(-2.24, 0.07);
      return 40;
    },
  },
  // The long sigh is over. She is fast asleep, close enough to count her lashes, with northern lights over
  // the cot and seven pennants flying: the bed can go where it likes.
  night: {
    night: night('sheep', ['milk', 'tickle', 'foot', 'sheep', 'ringing'], ['palmstead', 'dairy', 'lips', 'nose', 'mobile', 'earwell', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'fence', 'southWest', 'southEast', 'northWest', 'bear', 'toes', 'pinwood'], 22, { done: true, lamps: { southWest: true, southEast: true, northWest: true, northEast: true }, post: { nan: 'delivered', spy: 'delivered', mitt: 'delivered', curd: 'delivered', pip: 'delivered', fir: 'delivered', tuppence: 'delivered' } }),
    pose({ game, chase, world }) {
      setBreath(0.7);
      ride(game, { x: -442, z: 222, heading: -2.8, speed: 20, up: 157 });
      game.mode = 'fly';
      game.bed.flying = true;
      world.aurora = 1;
      press('Space');
      chase.cut(-2.92, 0.06);
      chase.idle = 0;
      return 40;
    },
  },
};
