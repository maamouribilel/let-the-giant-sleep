// Little flags stuck in the places you know, with how far off they are: the world as its own map. Only a few stand
// at once, the ones that matter most from here, and none of them where other words are.
import * as THREE from 'three';
import { hourName, hourOf, sleepsThrough, untilStrike } from '../giant/clockStrikes.js';
import { handToPlan, palmOf, roadOf } from '../giant/sevenHandRests.js';
import { clamp, formatClock, lerp } from '../util/math.js';
import { heightAt, underHerFace } from '../world/land.js';
import { HALL_CLOCK } from '../world/bedsideThings.js';
import { PLACES } from '../world/landmarks.js';

/** Flags up at once; high over the ground, on a bedpost or under the seed, there is more to see. */
const MOST = 6;
const MOST_ALOFT = 9;
/** How many are thought of, since some will stand in each other's way. */
const THOUGHT_OF = 12;
const ALOFT = 18;
/** How long a pole is on the glass, and the room a flag keeps round it. */
const POLE = 15;
const ROOM = 9;
/** For so long after her hand has come down, the road it has freed is flagged; the one it shut, only from near. */
const NEWS = 40;
const NEAR_HAND = 260;
/** The clock is flagged when it is soon to strike: time enough still to settle something, or to take the quick way. */
const SOON = 90;
/** Things that stand up off the land: how high to stick their flags. */
const TALL = { wool: 62, book: 62, spectacles: 58, blocks: 82, slippers: 34, reel: 50, nightLight: 56, thimble: 42, comb: 58, top: 66, cocoa: 66 };
const POST_TOP = 128;
/** Her sleeping face: the middle of it, and how far it reaches up from there. */
const FACE = { x: -520, y: 118, z: 26, r: 92 };
/** The sail over the bed, and the seed over Pim: how high the middle of it is, and how far it reaches to each side. */
const SAIL = { up: 4.1, half: 2.2 };
const SEED = { up: 3.5, half: 2.3 };
const isAloft = ({ mode, at, pim }) => mode === 'foot' && (pim.gliding || at.y - heightAt(at.x, at.z) > ALOFT);
const isPost = (place) => place.id.includes('East') || place.id.includes('West');

/** Whether a hill stands between the camera and a point. */
function hidden(eyeAt, to) {
  for (let i = 1; i < 16; i += 1) {
    const t = i / 16;
    if (heightAt(lerp(eyeAt.x, to.x, t), lerp(eyeAt.z, to.z, t)) > lerp(eyeAt.y, to.y, t) + 2) return true;
  }
  return false;
}

/** From up on a bedpost: everything lost that you know of, there where it lies. */
function lostThings({ buttons, troubles, post }) {
  const { sheep } = troubles.byId;
  const flock = sheep.flock.filter((one) => sheep.known(one)).map((one, i) => ({ id: `sheep${i}`, name: 'Lost sheep', x: one.x, z: one.z }));
  const letters = post.waiting().map(({ sender }) => ({ id: `letter${sender.id}`, name: 'A letter waits', x: sender.x, z: sender.z }));
  const finds = buttons.items.filter((item) => buttons.known(item)).map((item) => ({ id: `button${item.id}`, name: 'Lost button', x: item.x, z: item.z }));
  return [...flock, ...letters, ...finds].map((thing) => ({ ...thing, kind: 'find' }));
}

/** What her hand is doing to the roads: where it is about to come down, or what it has just shut and set free. */
function aboutHerHand({ hand, night, at }) {
  const { rest, shown } = hand.itch;
  if (hand.going || (rest && shown > 0.3)) {
    const to = hand.going ?? rest;
    const [x, z] = handToPlan(to, 88, 4);
    const flags = [{ id: 'itch', kind: 'itch', name: hand.going ? 'Her hand lands here' : 'She will reach here', x, z, words: `shuts ${roadOf(to)}` }];
    if (hand.going) {
      const [a, b] = palmOf(hand.rest);
      flags.push({ id: 'open', kind: 'open', name: `${roadOf(hand.rest)} is open`, x: a, z: b, words: '' });
    }
    return flags;
  }
  const flags = [];
  const [x, z] = palmOf(hand.rest);
  if (Math.hypot(x - at.x, z - at.z) < NEAR_HAND) flags.push({ id: 'shut', kind: 'shut', name: `${roadOf(hand.rest)} is shut`, x, z, words: '' });
  if (hand.left !== hand.rest && night.seconds - (hand.landedAt ?? -NEWS) < NEWS) {
    const [a, b] = palmOf(hand.left);
    flags.push({ id: 'open', kind: 'open', name: `${roadOf(hand.left)} is open`, x: a, z: b, words: '' });
  }
  return flags;
}

export function createPlaceNames() {
  const spot = new THREE.Vector3();
  const flags = Array.from({ length: THOUGHT_OF }, () => {
    const el = document.createElement('span');
    const far = document.createElement('small');
    el.append(document.createTextNode(''), far);
    document.getElementById('place-names').append(el);
    return { el, far, place: null, words: '', half: 0, tall: 0 };
  });
  let since = 1;

  /** Whether `spot` is on the glass, and not at its very edge. */
  function inView(eye) {
    spot.project(eye);
    return spot.z < 1 && Math.abs(spot.x) < 0.94 && Math.abs(spot.y) < 0.95;
  }

  /** The goal first, then her hand and the clock, then the places already found that can be seen from here, the most telling of them first. */
  function choose(game) {
    const { eye } = game.chase;
    const { position } = eye;
    const { night, nav: { goal } } = game;
    const away = (p) => Math.hypot(p.x - game.at.x, p.z - game.at.z);
    const chosen = goal && away(goal) > 14 ? [{ id: 'goal', kind: 'goal', name: goal.name, x: goal.x, z: goal.z }] : [];
    chosen.push(...aboutHerHand(game));
    const left = untilStrike(night.seconds);
    if (left < SOON && !sleepsThrough(night)) {
      spot.set(HALL_CLOCK.x, HALL_CLOCK.y + 146, HALL_CLOCK.z);
      if (!hidden(position, spot)) chosen.push({ ...HALL_CLOCK, kind: 'clock', name: `Strikes ${hourName(hourOf(night.seconds) + 1)} in ${formatClock(left)}`, words: 'costs a moon' });
    }
    if (isAloft(game)) {
      for (const thing of lostThings(game)) {
        if (chosen.length >= THOUGHT_OF - 3) break;
        spot.set(thing.x, heightAt(thing.x, thing.z) + 8, thing.z);
        if (!hidden(position, spot) && inView(eye)) chosen.push(thing);
      }
    }
    // The nearer the better, but what stands up off the land can be told from much further.
    const telling = (p) => away(p) * (TALL[p.id] ? 0.4 : isPost(p) ? 2 : 1);
    const known = PLACES.filter((p) => night.found.has(p.id) && !(goal && Math.hypot(p.x - goal.x, p.z - goal.z) < 34) && away(p) > 50 && away(p) < 1100).sort((a, b) => telling(a) - telling(b));
    for (const p of known) {
      if (chosen.length >= THOUGHT_OF) break;
      spot.set(p.x, heightAt(p.x, p.z) + (isPost(p) ? POST_TOP : TALL[p.id] ?? 16), p.z);
      if (!hidden(position, spot) && inView(eye)) chosen.push(p);
    }
    flags.forEach((flag, i) => { flag.place = chosen[i] ?? null; });
  }

  /** What carries you, on the glass: the open seed with Pim under it, or the bed with its sail. As a box, and no flag goes on it. */
  function carrierOnGlass({ mode, pim, bed, chase: { eye, yaw } }, w, h) {
    const riding = mode === 'bed' || mode === 'fly';
    if (!riding && !pim.gliding) return [];
    const [of, up, half, over, under] = riding ? [bed, SAIL.up, SAIL.half, 1.25, 1.9] : [pim, SEED.up, SEED.half, 0.5, 1];
    spot.set(of.x, of.y + up, of.z).project(eye);
    const [x, y] = [(spot.x * 0.5 + 0.5) * w, (0.5 - spot.y * 0.5) * h];
    spot.set(of.x - Math.cos(yaw) * half, of.y + up, of.z + Math.sin(yaw) * half).project(eye);
    const wide = Math.abs((spot.x * 0.5 + 0.5) * w - x);
    return [[x - wide, y - wide * over, x + wide, y + wide * under]];
  }

  /** Her face on the glass, as a box. It needs no name, and no flag goes on it but that of the place you are bound for. */
  function faceOnGlass({ chase: { eye } }, w, h) {
    spot.set(FACE.x, FACE.y, FACE.z).project(eye);
    if (spot.z > 1) return [];
    const [x, y] = [(spot.x * 0.5 + 0.5) * w, (0.5 - spot.y * 0.5) * h];
    spot.set(FACE.x, FACE.y + FACE.r, FACE.z).project(eye);
    const r = y - (0.5 - spot.y * 0.5) * h;
    return [[x - r, y - r, x + r, y + r * 0.75]];
  }

  return {
    /** `boxes` says where other words are standing on the glass: left, top, right, bottom. */
    step(dt, game, boxes) {
      since += dt;
      if (since > 0.3) {
        since = 0;
        choose(game);
      }
      const { eye } = game.chase;
      const { innerWidth: w, innerHeight: h } = window;
      const taken = [...boxes, ...carrierOnGlass(game, w, h)];
      const face = faceOnGlass(game, w, h);
      const clash = (box) => (b) => box[2] > b[0] && box[0] < b[2] && box[3] > b[1] && box[1] < b[3];
      const most = isAloft(game) ? MOST_ALOFT : MOST;
      let up = 0;
      for (const flag of flags) {
        const { place, el } = flag;
        el.style.display = 'none';
        if (!place || up >= most) continue;
        // Where her face is just behind it, a flag hangs below its place instead of standing over it.
        const far = Math.hypot(place.x - game.at.x, place.z - game.at.z);
        const hangs = place.kind === 'goal' && underHerFace(place.x, place.z) && far > 90;
        const high = place.y ?? heightAt(place.x, place.z) + (isPost(place) ? POST_TOP : TALL[place.id] ?? (hangs ? 0 : place.kind ? 5 : 14));
        spot.set(place.x, high, place.z).project(eye);
        if (spot.z > 1 || Math.abs(spot.y) > 0.97 || Math.abs(spot.x) > 0.98) continue;
        const said = place.words ?? `${Math.round(far)} m`;
        const words = `${place.name}|${said}`;
        if (flag.words !== words) {
          flag.words = words;
          el.firstChild.data = place.name;
          flag.far.textContent = said;
          flag.far.hidden = said === '';
          el.className = place.kind ?? '';
          el.style.display = '';
          flag.half = el.offsetWidth / 2;
          flag.tall = el.offsetHeight;
          el.style.display = 'none';
        }
        // Near the edge a flag slides in along its pole, so that all of it can be read.
        const [at, y] = [(spot.x * 0.5 + 0.5) * w, (0.5 - spot.y * 0.5) * h];
        const x = clamp(at, flag.half + 12, w - flag.half - 12);
        const top = hangs ? y + POLE : y - POLE - flag.tall;
        const box = [x - flag.half - ROOM, top - ROOM, x + flag.half + ROOM, top + flag.tall + ROOM];
        if (box[1] < 0 || box[3] > h || taken.some(clash(box)) || (place.kind !== 'goal' && face.some(clash(box)))) continue;
        taken.push(box);
        up += 1;
        el.style.display = '';
        el.classList.toggle('hangs', hangs);
        el.style.setProperty('--pole', `${clamp(at - x + flag.half - 1, 10, flag.half * 2 - 12).toFixed(1)}px`);
        el.style.transform = `translate(${(x - flag.half).toFixed(1)}px, ${top.toFixed(1)}px)`;
      }
    },
  };
}
