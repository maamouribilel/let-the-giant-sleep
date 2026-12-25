// The pictures the game is shown by, and a few scenes more to test with, each a real moment of play set up
// from ?shot=<name>: the same world, the same rules and the same interface, started from a fixed spot,
// breath and hour. shots.json says which four are shown, and tools/capture.mjs takes them.
import { BUTTONS } from './finds/lostButtons.js';
import { heightAt } from './world/land.js';
import { setBreath } from './giant/herBreath.js';
import { backOf, restById } from './giant/handShutsRoads.js';

const WEST = -Math.PI / 2;
const EAST = Math.PI / 2;
const TAUGHT = { mount: true, pedal: true, sail: true, routes: true, hum: true, whistle: true, fly: true, reach: true, carried: true };

/** A night already under way: what is settled and found, and which trouble is on the card. */
const night = (tracked, settled, found, buttons, more = {}) => () => ({
  tracked,
  settled: new Set(settled),
  found: new Set(found),
  buttons: new Set(Array.from({ length: buttons }, (_, i) => (i * 7 + 3) % BUTTONS.length)),
  told: { ...TAUGHT },
  ...more,
});
/** The night so far, as it would be written down: [seconds, what happened, moons, what came of it]. */
const line = ([at, words, moons = 0, gain = '']) => ({ at, words, moons, gain });
const LOG = [[640, 'Tickled Nose settled', 1], [1132, 'Belly shut', -1, 'Top Quilt open'], [1396, 'Top Quilt shut', -2, 'Belly open'], [1450, 'Warm Milk settled', 1], [1500, 'Slept through two'], [1662, 'Belly shut', -1, 'Top Quilt open']].map(line);
const COVER_LOG = [[1112, 'Letter to Mitten', 0, '2 buttons shown'], [1126, 'Belly shut', -1, 'Top Quilt open']].map(line);
/** The way walked so far, from corner to corner, as footprints. */
const walked = (...corners) => corners.slice(1).flatMap(([x, z], i) => {
  const [a, b] = corners[i];
  const steps = Math.round(Math.hypot(x - a, z - b) / 24);
  return Array.from({ length: steps }, (_, k) => [a + ((x - a) * k) / steps, b + ((z - b) * k) / steps]);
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

/** Put Pim down on foot, standing. */
function stand(game, { x, z, heading }) {
  game.pim.placeAt(x, z, heading);
  game.mode = 'foot';
  game.nav.plan(x, z);
}

/** Over the top of her knee, heading down to her toes; which way to look there; and the moment in her breath when the wind blows that way. */
const OVER_THE_KNEE = { x: 290, z: -89, heading: 1.22 };
const TO_HER_TOES = 1.31;
const OUT_BREATH = 0.12;
/** Sixty metres off the south-west bedpost, and as high as a seed still is by then, looking down the length of her. */
const OFF_THE_POST = { x: -690, z: 395, heading: 2.23, up: 108 };

/** Half way through the night post, with a letter still in the satchel; and early on, with most of them waiting. */
const EARLY_POST = { spy: 'delivered', mitt: 'delivered', nan: 'delivered', 'to-spy': 'delivered', pip: 'carried' };
const LATE_POST = { nan: 'delivered', spy: 'delivered', mitt: 'delivered', curd: 'delivered', 'to-nan': 'delivered', 'to-spy': 'delivered', pip: 'carried', fir: 'carried' };
const POST = { nan: 'delivered', spy: 'delivered', pip: 'carried', curd: 'delivered' };

export const SCENES = {
  // On foot on the Knee Road with a churn of warm milk on the bed. She has just had enough: her hand is up in
  // the air, red stitches show where it will come down, and that is right across the quick way to her lips.
  cover: {
    night: night('milk', ['tickle'], ['palmstead', 'dairy', 'lips', 'earwell', 'kneecap', 'pinwood', 'heartbeat', 'southWest', 'northWest', 'ribbon', 'fence', 'tarn', 'wool', 'book', 'spectacles', 'chin', 'shoulder', 'thumb', 'bear', 'cocoa', 'shirtButtons', 'mobile'], 18, { post: EARLY_POST, hand: 'middle', handLeft: 'belly', moons: 4, wakings: 2, log: COVER_LOG, seconds: 1132, settledAt: 640 }),
    pose({ game, chase }) {
      setBreath(0.12);
      game.troubles.byId.milk.load({ level: 92 });
      const yaw = -88.5 * (Math.PI / 180);
      stand(game, { x: 226, z: -91, heading: yaw + 0.3 });
      game.bed.placeAt(226 + Math.sin(yaw) * 2.4 - Math.cos(yaw) * 4.7, -91 + Math.cos(yaw) * 2.4 + Math.sin(yaw) * 4.7, yaw + 0.5);
      chase.cut(yaw, 0.02);
      return 300;
    },
    after({ game }) {
      Object.assign(game.hand.itch, { x: 20, z: -60 });
      game.stir.jolt(100);
      for (let i = 0; i < 150; i += 1) game.step(1 / 60);
    },
  },
  // The same fork a while before, her hand still asleep on her belly, and three ways to her lips.
  calm: {
    night: night('milk', [], ['palmstead', 'dairy', 'lips', 'earwell', 'kneecap', 'pinwood', 'heartbeat', 'southWest', 'northWest', 'ribbon', 'fence', 'tarn', 'wool', 'book', 'spectacles'], 6, { post: EARLY_POST, seconds: 320 }),
    pose({ game, chase, hud }) {
      setBreath(0.12);
      game.troubles.byId.milk.load({ level: 92 });
      const yaw = -86 * (Math.PI / 180);
      stand(game, { x: 226, z: -91, heading: yaw + 0.3 });
      game.bed.placeAt(226 + Math.sin(yaw) * 2.4 - Math.cos(yaw) * 4.7, -91 + Math.cos(yaw) * 2.4 + Math.sin(yaw) * 4.7, yaw + 0.5);
      chase.cut(yaw, 0.02);
      hud.headline(60);
      return 330;
    },
  },
  // On the back of her hand with the bed, held up before her sleeping face, and humming to her: the moon is nearly full.
  face: {
    night: night('milk', [], ['palmstead', 'dairy', 'lips', 'earwell', 'kneecap', 'pinwood', 'heartbeat', 'southWest', 'northWest', 'ribbon', 'fence', 'tarn', 'wool', 'book', 'spectacles'], 6, { post: EARLY_POST, moons: 5, seconds: 251 }),
    pose({ game, chase }) {
      setBreath(0.12);
      game.troubles.byId.milk.load({ level: 92 });
      const [x, z] = backOf(restById('belly'));
      stand(game, { x, z, heading: WEST });
      game.bed.placeAt(x + 3, z + 2, WEST);
      chase.cut(WEST, 0.1);
      return 30;
    },
    after({ game }) {
      const steps = (seconds) => { for (let i = 0; i < seconds * 60; i += 1) game.step(1 / 60); };
      game.reach(2, restById('heart'));
      steps(3.4);
      press('KeyF');
      steps(1.75);
    },
  },
  // Over the knee and down toward her toes: the bed at full sail with the whole foot end of the quilt before it. Her hand
  // lies across the Belly by now, and the Top Quilt is open.
  ride: {
    night: night('foot', ['tickle'], ['palmstead', 'dairy', 'lips', 'earwell', 'kneecap', 'pinwood', 'heartbeat', 'southWest', 'northWest', 'ribbon', 'fence', 'tarn', 'shin', 'slippers', 'toes', 'top', 'blocks', 'northEast', 'southEast'], 21, { post: POST, moons: 4, seconds: 1210, settledAt: 1160 }),
    pose({ game, chase }) {
      setBreath(0.12);
      ride(game, { ...OVER_THE_KNEE, speed: 0 });
      game.reach(1, restById('middle'));
      chase.cut(TO_HER_TOES, 0.14);
      return 440;
    },
    /** The bed has stood still for that. Now it goes, on the breath she lets out. */
    after({ game, chase }) {
      setBreath(OUT_BREATH);
      ride(game, { ...OVER_THE_KNEE, speed: 25 });
      for (const code of ['KeyW', 'Space']) press(code);
      for (let i = 0; i < 40; i += 1) {
        chase.cut(TO_HER_TOES, 0.14);
        game.step(1 / 60);
      }
    },
  },
  // The big map: all of her from above. Her hand has moved to her middle and the Belly is shut, so the way from
  // her lips to her cold foot goes round; two more ways, and where each would bring that hand down next.
  map: {
    night: night('foot', ['milk', 'tickle'], ['palmstead', 'dairy', 'lips', 'nose', 'lashwood', 'kneecap', 'tarn', 'heartbeat', 'ribbon', 'southWest', 'southEast', 'bear', 'toes', 'wool', 'book', 'spectacles', 'slippers', 'chin', 'otherEar', 'dimple', 'shoulder', 'thumb', 'cocoa', 'thimble', 'nightLight', 'earwell'], 24, { lamps: { southWest: true, southEast: true, northWest: true }, post: LATE_POST, hand: 'middle', handLeft: 'belly', moons: 3, wakings: 3, tracks: walked([12, 436], [90, 424], [350, 265], [527, 150], [440, 60], [281, -92], [120, 60], [50, 250], [-60, 405], [-251, 397], [-330, 335], [-420, 270], [-470, 150], [-462, 50]), rides: 1, seconds: 1732, settledAt: 1450, log: LOG }),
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
  // Under a dandelion seed, just off the lamp on the south-west bedpost: her sleeping head close by, the Open Book, a road
  // along her braid, all of her beyond, and everything lost that Pim has heard of flagged there where it lies.
  glide: {
    night: night('sheep', ['tickle'], ['palmstead', 'dairy', 'lips', 'nose', 'lashwood', 'kneecap', 'tarn', 'heartbeat', 'pinwood', 'southWest', 'bear', 'wool', 'thumb', 'shoulder', 'chin', 'nightLight', 'shin'], 15, { lamps: { southWest: true }, post: EARLY_POST, moons: 4, seconds: 868, settledAt: 640 }),
    pose({ game, chase }) {
      setBreath(0.1);
      stand(game, OFF_THE_POST);
      chase.zoom = 0.8;
      chase.cut(OFF_THE_POST.heading, 0.2);
      return 20;
    },
    after({ game, chase }) {
      const { pim } = game;
      const { x, z, heading, up } = OFF_THE_POST;
      pim.placeAt(x, z, heading, heightAt(x, z) + up);
      Object.assign(pim, { vy: -3.2, airTime: 1 });
      for (const code of ['KeyW', 'Space']) press(code);
      for (let i = 0; i < 90; i += 1) {
        chase.cut(heading, 0.2);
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
      ride(game, { x: 120, z: 120, heading: -1.31, speed: 20, up: 190 });
      game.mode = 'fly';
      game.bed.flying = true;
      world.aurora = 1;
      press('Space');
      chase.zoom = 0.7;
      chase.cut(-1.36, 0.2);
      chase.idle = 0;
      return 40;
    },
  },
};
