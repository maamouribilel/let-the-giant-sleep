// The four pictures the game is shown by, each a real moment of play set up from ?shot=<name>:
// the same world, the same rules and the same interface, started from a fixed spot, breath and hour.
// tools/capture.mjs takes them.
import { setBreath } from './giant/herBreath.js';
import { KNEECAP } from './giant/anatomy.js';
import { restById } from './giant/sevenHandRests.js';

const WEST = -Math.PI / 2;
const EAST = Math.PI / 2;
const TAUGHT = { mount: true, pedal: true, sail: true, routes: true, hum: true, whistle: true, fly: true, reach: true, carried: true };

/** A night already under way: what is settled and found, and which trouble is on the card. */
const night = (tracked, settled, found, buttons, more = {}) => () => ({
  tracked,
  settled: new Set(settled),
  found: new Set(found),
  buttons: new Set(Array.from({ length: buttons }, (_, i) => 23 - i)),
  told: { ...TAUGHT },
  ...more,
});
/** The night so far, as it would be written down: [seconds, words, moons]. */
const LOG = [[40, 'Hip Climb shut', -1], [112, 'Warm Milk settled', 1], [196, 'Chest shut', -2], [250, 'Tickled Nose settled', 1], [300, 'Slept through ten', 0], [462, 'Belly shut', -1]].map(([at, words, moons]) => ({ at, words, moons }));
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

/** Put Pim down on foot, standing. */
function stand(game, { x, z, heading }) {
  game.pim.placeAt(x, z, heading);
  game.mode = 'foot';
  game.nav.plan(x, z);
}

/** Half way through the night post, with a letter still in the satchel; and early on, with most of them waiting. */
const EARLY_POST = { spy: 'delivered', mitt: 'delivered', pip: 'carried' };
const POST = { nan: 'delivered', spy: 'delivered', pip: 'carried', curd: 'delivered' };

export const SCENES = {
  // On foot on the Knee Road with a churn of warm milk on the bed. She has just had enough: her hand is up in
  // the air, red stitches show where it will come down, and that is right across the quick way to her lips.
  cover: {
    night: night('milk', [], ['palmstead', 'dairy', 'lips', 'earwell', 'kneecap', 'pinwood', 'heartbeat', 'southWest', 'northWest', 'ribbon', 'fence', 'tarn', 'wool', 'book', 'spectacles'], 6, { post: EARLY_POST, seconds: 251 }),
    pose({ game, chase }) {
      setBreath(0.12);
      game.troubles.byId.milk.load({ level: 92 });
      const yaw = -86 * (Math.PI / 180);
      stand(game, { x: 226, z: -91, heading: yaw + 0.3 });
      game.bed.placeAt(226 + Math.sin(yaw) * 2.4 - Math.cos(yaw) * 4.7, -91 + Math.cos(yaw) * 2.4 + Math.sin(yaw) * 4.7, yaw + 0.5);
      chase.cut(yaw, 0.02);
      Object.assign(game.hand.itch, { x: 20, z: -60 });
      game.stir.jolt(100);
      return 150;
    },
  },
  // The same fork with her hand still asleep on her belly, and three ways to her lips.
  calm: {
    night: night('milk', [], ['palmstead', 'dairy', 'lips', 'earwell', 'kneecap', 'pinwood', 'heartbeat', 'southWest', 'northWest', 'ribbon', 'fence', 'tarn', 'wool', 'book', 'spectacles'], 6, { post: EARLY_POST, seconds: 251 }),
    pose({ game, chase, hud }) {
      setBreath(0.12);
      game.troubles.byId.milk.load({ level: 92 });
      const yaw = -86 * (Math.PI / 180);
      stand(game, { x: 226, z: -91, heading: yaw + 0.3 });
      game.bed.placeAt(226 + Math.sin(yaw) * 2.4 - Math.cos(yaw) * 4.7, -91 + Math.cos(yaw) * 2.4 + Math.sin(yaw) * 4.7, yaw + 0.5);
      chase.cut(yaw, 0.02);
      hud.headline(60);
      return 60;
    },
  },
  // A moment later in another night: her hand has come down across her middle, and the road up the Belly runs
  // from under the wheels to under her fingers. Full sail, and nowhere to go but round.
  moved: {
    night: night('milk', [], ['palmstead', 'dairy', 'lips', 'earwell', 'kneecap', 'pinwood', 'heartbeat', 'southWest', 'northWest', 'ribbon', 'fence', 'tarn'], 6, { post: POST, moons: 5, seconds: 175 }),
    pose({ game, chase }) {
      setBreath(0.12);
      game.troubles.byId.milk.load({ level: 92 });
      const yaw = -130 * (Math.PI / 180);
      ride(game, { x: 20, z: 230, heading: yaw, speed: 0 });
      game.reach(1, restById('middle'));
      chase.zoom = 0.86;
      chase.cut(yaw, 0.1);
      return 440;
    },
    /** The bed has stood still for that. Now it goes. */
    after({ game, chase }) {
      const yaw = -130 * (Math.PI / 180);
      ride(game, { x: 44, z: 232, heading: yaw + 0.5, speed: 22 });
      press('Space');
      for (let i = 0; i < 40; i += 1) {
        chase.cut(yaw, 0.1);
        game.step(1 / 60);
      }
    },
  },
  // The big map: all of her from above. Her hand has moved to her middle and the Belly is shut, so the way from
  // her lips to her cold foot goes round; two more ways, and where each would bring that hand down next.
  map: {
    night: night('foot', ['milk', 'tickle'], ['palmstead', 'dairy', 'lips', 'nose', 'lashwood', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'southWest', 'southEast', 'bear', 'toes', 'wool', 'book', 'spectacles', 'slippers'], 7, { lamps: { southWest: true, southEast: true }, post: POST, hand: 'middle', moons: 3, wakings: 3, rides: 1, seconds: 532, settledAt: 250, log: LOG }),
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
  // Bobbin handing over a letter for the far side of her, and her sleeping face between the rooftops.
  village: {
    night: night('sheep', ['milk'], ['palmstead', 'dairy', 'kneecap', 'tarn', 'pinwood', 'toes'], 9, { lamps: { southEast: true }, post: { curd: 'delivered', spy: 'delivered' } }),
    pose({ game, chase }) {
      setBreath(0.1);
      game.bed.placeAt(23.3, 395.7, -0.6);
      game.pim.placeAt(27.4, 406.6, -1.9);
      game.mode = 'foot';
      game.nav.plan(27.4, 406.6);
      game.villagers.people.find((who) => who.id === 'nan').told = 1;
      press('KeyE');
      chase.zoom = 0.8;
      chase.cut(-2.15, 0);
      return 40;
    },
  },
  // Off the top of her knee under a dandelion seed: the whole of her ahead, and everything lost that the
  // lamps have shown there where it lies.
  glide: {
    night: night('sheep', ['milk'], ['palmstead', 'dairy', 'lips', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'southEast', 'wool', 'book'], 7, { lamps: { northWest: true, southWest: true }, post: { spy: 'delivered', mitt: 'delivered' }, seconds: 212, settledAt: 110 }),
    pose({ game, chase }) {
      setBreath(0.1);
      game.pim.placeAt(KNEECAP.x - 6, KNEECAP.z + 5, WEST);
      game.mode = 'foot';
      chase.cut(WEST, 0.3);
      chase.zoom = 0.82;
      return 20;
    },
    after({ game, chase }) {
      for (const code of ['KeyW', 'Space']) dispatchEvent(new KeyboardEvent('keydown', { code }));
      for (let i = 0; i < 290; i += 1) {
        chase.cut(WEST - 0.2, 0.31);
        game.step(1 / 60);
      }
    },
  },
  // The long sigh is over and the bed flies: all of her below, from her shirt buttons to the village in her palm,
  // her hand asleep over her heart, every charm on the mobile lit, and northern lights over the cot.
  night: {
    night: night('sheep', ['milk', 'tickle', 'foot', 'sheep', 'ringing'], ['palmstead', 'dairy', 'lips', 'nose', 'mobile', 'earwell', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'fence', 'southWest', 'southEast', 'northWest', 'bear', 'toes', 'pinwood'], 22, { done: true, hand: 'heart', lamps: { southWest: true, southEast: true, northWest: true, northEast: true }, post: { nan: 'delivered', spy: 'delivered', mitt: 'delivered', curd: 'delivered', pip: 'delivered', fir: 'delivered', tuppence: 'delivered' } }),
    pose({ game, chase, world }) {
      setBreath(0.7);
      ride(game, { x: 250, z: 160, heading: -1.22, speed: 20, up: 170 });
      game.mode = 'fly';
      game.bed.flying = true;
      world.aurora = 1;
      press('Space');
      chase.cut(-1.57, 0.18);
      chase.idle = 0;
      return 40;
    },
  },
};
