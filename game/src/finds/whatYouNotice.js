// What there is to notice. Along a way before you take it: letters, lost buttons, lamps that are out and places you
// have not been to, so that a slow road can be the better one. From where you stand: what her hand does to the roads,
// a clock about to strike, the landmarks you know. And by looking: rest your eyes on something for a moment, and you
// know what it is and how far off, and it is on your map for good.
import { hourName, hourOf, sleepsThrough, untilStrike } from '../giant/clockStrikes.js';
import { handToPlan, palmOf, roadOf } from '../giant/handShutsRoads.js';

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---- along a way ----

/** How near a way has to run for you to notice a thing, one patch of the quilt, and how near its end is no longer on the way. */
const PASSING = 44;
const ARRIVED = 34;
const WORDS = { letter: ['letter', 'letters'], button: ['button', 'buttons'], lamp: ['lamp', 'lamps'], place: ['new place', 'new places'] };

/** Everything there is left to find, as { x, z, kind }. */
function stillToFind({ night, post, buttons, posts, places }) {
  const as = (kind) => ({ x, z }) => ({ x, z, kind });
  const letters = [...post.waiting().map((letter) => letter.sender), ...post.carried().map((letter) => letter.reader)];
  return [
    ...letters.map(as('letter')),
    ...buttons.items.filter((item) => !night.buttons.has(item.id)).map(as('button')),
    ...posts.posts.filter((lamp) => !night.lamps[lamp.id]).map(as('lamp')),
    ...places.filter((place) => !night.found.has(place.id)).map(as('place')),
  ];
}

/** In a few words, the two best kinds of thing along `points`: "+2 letters, +3 buttons", or nothing. */
export function whatYouPass(points, game) {
  const end = points[points.length - 1];
  const counts = {};
  for (const thing of stillToFind(game)) {
    if (apart(thing, end) < ARRIVED || !points.some((p) => apart(p, thing) < PASSING)) continue;
    counts[thing.kind] = (counts[thing.kind] ?? 0) + 1;
  }
  return Object.keys(WORDS).filter((kind) => counts[kind]).slice(0, 2).map((kind) => `+${counts[kind]} ${WORDS[kind][counts[kind] === 1 ? 0 : 1]}`).join(', ');
}

// ---- from where you stand ----

/** So many things are thought of at once, since some will stand in each other's way. */
export const THOUGHT_OF = 12;
/** This high over the ground, on a bedpost or under the seed, you see everything lost that you know of. On the ground, only what lies this near. */
const ALOFT = 18;
const NEARBY = 160;
/** For so long after her hand has come down, the road it has freed stands out; the one it shut, only from near. */
const NEWS = 40;
const NEAR_HAND = 260;
/** The clock stands out when it is soon to strike: time enough still to settle something, or to take the quick way. */
const SOON = 90;
/** What stands up off the land, and how high. */
const TALL = { wool: 62, book: 62, spectacles: 58, blocks: 82, slippers: 34, reel: 50, nightLight: 56, thimble: 42, comb: 58, top: 66, cocoa: 66 };
const POST_TOP = 128;
const DIAL = 146;
const isPost = ({ id }) => id.includes('East') || id.includes('West');

// ---- by looking ----

/** So long your eyes have to rest on a thing, how often that is asked, and how far beside it you may be looking: ten degrees. */
const MOMENT = 0.7;
const GLANCE = 0.12;
const BESIDE = 0.17;
/** From how far off you notice a lost button, a place, and one that stands up off the land. */
const SEEN_FROM = { button: 150, place: 330, tall: 900 };

export function createNoticing(game) {
  const { night, land, places } = game;
  const knows = (place) => night.found.has(place.id) || night.seen.has(place.id);
  /** What your eyes are on, and for how long they have been. */
  let eyesOn = null;
  let resting = 0;
  let since = 0;

  /** Whether a hill stands between your eyes and a point. */
  function hidden({ x, y, z }) {
    const from = game.chase.eye.position;
    for (let i = 1; i < 16; i += 1) {
      const t = i / 16;
      if (land.heightAt(from.x + (x - from.x) * t, from.z + (z - from.z) * t) > from.y + (y - from.y) * t + 2) return true;
    }
    return false;
  }

  /** How far beside a thing you are looking, as an angle from its edge: near and big, it takes up much of what you see. `size` is how far it reaches from its middle. */
  function beside({ x, y, z }, size) {
    const { position, matrixWorld: { elements: e } } = game.chase.eye;
    const [dx, dy, dz] = [x - position.x, y - position.y, z - position.z];
    const far = Math.hypot(dx, dy, dz) || 1;
    return Math.acos(Math.min(1, -(e[8] * dx + e[9] * dy + e[10] * dz) / far)) - Math.atan(size / far);
  }

  const topOf = (thing) => thing.y ?? land.heightAt(thing.x, thing.z) + (isPost(thing) ? POST_TOP : TALL[thing.id] ?? (thing.kind ? 5 : 14));

  /** What her hand is doing to the roads: where it is about to come down, or what it has just shut and set free. */
  function aboutHerHand() {
    const { hand, at } = game;
    const { rest, shown } = hand.itch;
    const open = (from) => {
      const [x, z] = palmOf(from);
      return { id: 'open', kind: 'open', name: `${roadOf(from)} is open`, x, z, words: '' };
    };
    if (hand.going || (rest && shown > 0.3)) {
      const to = hand.going ?? rest;
      const [x, z] = handToPlan(to, 88, 4);
      const lands = { id: 'itch', kind: 'itch', name: hand.going ? 'Her hand lands here' : 'She will reach here', x, z, words: `shuts ${roadOf(to)}` };
      return hand.going ? [lands, open(hand.rest)] : [lands];
    }
    const out = [];
    const [x, z] = palmOf(hand.rest);
    if (apart({ x, z }, at) < NEAR_HAND) out.push({ id: 'shut', kind: 'shut', name: `${roadOf(hand.rest)} is shut`, x, z, words: '' });
    if (hand.left !== hand.rest && night.seconds - (hand.landedAt ?? -NEWS) < NEWS) out.push(open(hand.left));
    return out;
  }

  /** Everything lost that you know of, there where it lies. */
  function lostThings() {
    const { sheep } = game.troubles.byId;
    const as = (id, name, { x, z }) => ({ id, name, x, z, kind: 'find' });
    return [
      ...sheep.flock.filter((one) => sheep.known(one)).map((one) => as(`sheep${one.id}`, 'Lost sheep', one)),
      ...game.post.waiting().map(({ sender }) => as(`letter${sender.id}`, 'A letter waits', sender)),
      ...game.buttons.items.filter((item) => game.buttons.known(item)).map((item) => as(`button${item.id}`, 'Lost button', item)),
    ];
  }

  /** Of what you do not know yet, the thing you are looking at most squarely. */
  function catchesTheEye() {
    let best = null;
    let least = BESIDE;
    const look = (thing, kind, reach, tall) => {
      if (apart(thing, game.at) > reach) return;
      const spot = { x: thing.x, y: land.heightAt(thing.x, thing.z) + tall * 0.6, z: thing.z };
      const angle = beside(spot, tall / 2);
      if (angle >= least || hidden(spot)) return;
      least = angle;
      best = { thing, kind };
    };
    for (const item of game.buttons.items) if (!night.buttons.has(item.id) && !game.buttons.known(item)) look(item, 'button', SEEN_FROM.button, 3);
    for (const place of places) {
      const stands = isPost(place) ? POST_TOP : TALL[place.id];
      if (!knows(place)) look(place, 'place', stands ? SEEN_FROM.tall : SEEN_FROM.place, stands ?? 12);
    }
    return best;
  }

  function notice({ thing, kind }) {
    (kind === 'button' ? night.tips : night.seen).add(thing.id);
    game.sound.play('notice');
    if (night.told.noticing) return;
    night.told.noticing = true;
    game.hud.toast('Whatever you rest your eyes on goes on your map');
  }

  return {
    /** Where the flag on a thing stands: at the top of it. */
    topOf,
    /** High over the ground there is more to see. */
    get aloft() { return game.mode === 'foot' && (game.pim.gliding || game.at.y - land.heightAt(game.at.x, game.at.z) > ALOFT); },

    /** The goal first, then her hand and the clock, then what is lost, then the places you know, the most telling of them first. `inView` says whether a point is on the glass. */
    standsOut(inView) {
      const { at, nav: { goal } } = game;
      const seen = (spot) => inView(spot) && !hidden(spot);
      const out = goal && apart(goal, at) > 14 ? [{ id: 'goal', kind: 'goal', name: goal.name, x: goal.x, z: goal.z }] : [];
      out.push(...aboutHerHand());
      const left = untilStrike(night.seconds);
      const { hallClock } = game;
      if (left < SOON && !sleepsThrough(night) && !hidden({ ...hallClock, y: hallClock.y + DIAL })) out.push({ ...hallClock, name: `Strikes ${hourName(hourOf(night.seconds) + 1)}`, left, words: 'costs a moon' });
      const lost = this.aloft ? lostThings() : lostThings().filter((thing) => apart(thing, at) < NEARBY).sort((a, b) => apart(a, at) - apart(b, at)).slice(0, 2);
      for (const thing of lost) {
        if (out.length >= THOUGHT_OF - 3) break;
        if (seen({ x: thing.x, y: land.heightAt(thing.x, thing.z) + 8, z: thing.z })) out.push(thing);
      }
      // The nearer the better, but what stands up off the land can be told from much further.
      const telling = (p) => apart(p, at) * (TALL[p.id] ? 0.4 : isPost(p) ? 2 : 1);
      const known = places.filter((p) => knows(p) && !(goal && apart(p, goal) < 34) && apart(p, at) > 50 && apart(p, at) < 1100).sort((a, b) => telling(a) - telling(b));
      for (const p of known) {
        if (out.length >= THOUGHT_OF) break;
        if (seen({ x: p.x, y: topOf(p) + 2, z: p.z })) out.push(p);
      }
      return out;
    },

    step(dt) {
      since += dt;
      if (since < GLANCE) return;
      const next = game.held || game.chase.swooping ? null : catchesTheEye();
      resting = next && next.thing === eyesOn ? resting + since : 0;
      eyesOn = next?.thing ?? null;
      since = 0;
      if (resting < MOMENT) return;
      resting = 0;
      notice(next);
    },
  };
}
