// Names hung in the air over the places you know, with how far off they are: the world as its own map.
import * as THREE from 'three';
import { hourName, hourOf, sleepsThrough, untilStrike } from '../giant/clockStrikes.js';
import { handToPlan, palmOf, roadOf } from '../giant/sevenHandRests.js';
import { clamp, formatClock, lerp } from '../util/math.js';
import { heightAt, underHerFace } from '../world/land.js';
import { HALL_CLOCK } from '../world/bedsideThings.js';
import { PLACES } from '../world/landmarks.js';

/** Signs up at once; high over the ground, on a bedpost or under the seed, there is more to see. */
const MOST = 5;
const MOST_ALOFT = 9;
/** How many are thought of, since some will stand in each other's way. */
const THOUGHT_OF = 12;
const ALOFT = 18;
/** Things that stand up off the land: how high to hang their names. */
const TALL = { wool: 62, book: 62, spectacles: 58, blocks: 82, slippers: 34, reel: 50, nightLight: 56, thimble: 42, comb: 58, top: 66, cocoa: 66 };
/** What the clock will do next, for whoever can see it: the name it goes by, and what it will cost. */
const strikes = ({ seconds }) => `Strikes ${hourName(hourOf(seconds) + 1)} in ${formatClock(untilStrike(seconds))}`;
const costs = (night) => (sleepsThrough(night) ? 'she sleeps through it' : 'costs her a moon');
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

export function createPlaceNames() {
  const spot = new THREE.Vector3();
  const signs = Array.from({ length: THOUGHT_OF }, () => {
    const el = document.createElement('span');
    const far = document.createElement('small');
    el.append(document.createTextNode(''), far);
    document.getElementById('place-names').append(el);
    return { el, far, place: null, name: '', metres: '', half: 0 };
  });
  let since = 1;

  /** Whether `spot` is on the glass, and not at its very edge. */
  function inView(eye) {
    spot.project(eye);
    return spot.z < 1 && Math.abs(spot.x) < 0.9 && Math.abs(spot.y) < 0.95;
  }

  /** Where the open seed is on the glass, while Pim hangs under it: names stay off it. */
  function seedOnGlass({ pim, chase: { eye, yaw } }, w, h) {
    if (!pim.gliding) return null;
    spot.set(pim.x, pim.y + 3.5, pim.z).project(eye);
    const [x, y] = [(spot.x * 0.5 + 0.5) * w, (0.5 - spot.y * 0.5) * h];
    spot.set(pim.x - Math.cos(yaw) * 2.3, pim.y + 3.5, pim.z + Math.sin(yaw) * 2.3).project(eye);
    const wide = Math.abs((spot.x * 0.5 + 0.5) * w - x);
    return { x, y, wide, high: wide * 0.45 };
  }

  /** From up on a bedpost: everything lost that you know of, there where it lies. */
  function lost({ night, buttons, troubles, post }) {
    const finds = buttons.items.filter((item) => buttons.known(item)).map((item) => ({ id: `button${item.id}`, name: 'Lost button', x: item.x, z: item.z }));
    const letters = post.waiting().map(({ sender }) => ({ id: `letter${sender.id}`, name: 'A letter waits', x: sender.x, z: sender.z }));
    const { sheep } = troubles.byId;
    const flock = sheep.flock.filter((one) => sheep.known(one)).map((one, i) => ({ id: `sheep${i}`, name: 'Lost sheep', x: one.x, z: one.z }));
    return [...flock, ...letters, ...finds].map((thing) => ({ ...thing, kind: 'find' }));
  }

  /** The goal first, then the places already found that can be seen from here, the most telling of them first. */
  function choose(game) {
    const { eye } = game.chase;
    const { position } = eye;
    const { goal } = game.nav;
    const away = (p) => Math.hypot(p.x - game.at.x, p.z - game.at.z);
    const chosen = goal && away(goal) > 14 ? [{ id: 'goal', kind: 'goal', name: goal.name, x: goal.x, z: goal.z }] : [];
    const { rest, shown } = game.hand.itch;
    if (rest && shown > 0.3) {
      const [x, z] = handToPlan(rest, 88, 4);
      chosen.push({ id: 'itch', kind: 'itch', name: game.hand.going ? 'Her hand falls here' : 'She will reach here', x, z, words: `shuts ${roadOf(rest)}` });
    }
    if (!game.hand.going && !(rest && shown > 0.3)) {
      // What her hand has done to the roads, for as long as it lies there.
      const { rest: lies, left } = game.hand;
      const [x, z] = palmOf(lies);
      chosen.push({ id: 'shut', kind: 'shut', name: `${roadOf(lies)} is shut`, x, z, words: 'her hand lies on it' });
      if (left !== lies) {
        const [a, b] = palmOf(left);
        chosen.push({ id: 'open', kind: 'open', name: `${roadOf(left)} is open`, x: a, z: b, words: 'her hand lay here' });
      }
    }
    spot.set(HALL_CLOCK.x, HALL_CLOCK.y + 146, HALL_CLOCK.z);
    if (!game.night.done && !hidden(position, spot)) chosen.push({ ...HALL_CLOCK, name: strikes(game.night), words: costs(game.night) });
    if (isAloft(game)) {
      for (const thing of lost(game)) {
        spot.set(thing.x, heightAt(thing.x, thing.z) + 8, thing.z);
        if (chosen.length >= THOUGHT_OF - 3) break;
        if (!hidden(position, spot) && inView(eye)) chosen.push(thing);
      }
    }
    // The nearer the better, but what stands up off the land can be told from much further.
    const telling = (p) => away(p) * (TALL[p.id] ? 0.4 : isPost(p) ? 2 : 1);
    const known = PLACES.filter((p) => game.night.found.has(p.id) && !(goal && Math.hypot(p.x - goal.x, p.z - goal.z) < 34) && away(p) > 50 && away(p) < 1100).sort((a, b) => telling(a) - telling(b));
    for (const p of known) {
      if (chosen.length >= THOUGHT_OF) break;
      spot.set(p.x, heightAt(p.x, p.z) + (isPost(p) ? 128 : TALL[p.id] ?? 16), p.z);
      if (hidden(position, spot)) continue;
      if (inView(eye)) chosen.push(p);
    }
    signs.forEach((sign, i) => { sign.place = chosen[i] ?? null; });
  }

  return {
    /** `blocked(x, y)` says where other words are standing on the glass. */
    step(dt, game, blocked) {
      since += dt;
      if (since > 0.3) {
        since = 0;
        choose(game);
      }
      const { eye } = game.chase;
      const { innerWidth: w, innerHeight: h } = window;
      const taken = [];
      const seed = seedOnGlass(game, w, h);
      const most = isAloft(game) ? MOST_ALOFT : MOST;
      for (const sign of signs) {
        const { place, el } = sign;
        el.style.display = 'none';
        if (!place || taken.length >= most) continue;
        // Where her face is just behind it, a name hangs below its place instead of standing over it.
        const far = Math.hypot(place.x - game.at.x, place.z - game.at.z);
        const goal = place.kind === 'goal';
        const hangs = goal && underHerFace(place.x, place.z) && far > 90;
        spot.set(place.x, place.y ?? heightAt(place.x, place.z) + (isPost(place) ? 128 : TALL[place.id] ?? (hangs ? 0 : place.kind ? 7 : 16)), place.z).project(eye);
        if (spot.z > 1 || Math.abs(spot.y) > 0.95 || Math.abs(spot.x) > 0.97) continue;
        if (sign.name !== place.name) {
          sign.name = place.name;
          el.firstChild.data = place.name;
          sign.metres = sign.far.textContent = '';
          el.style.display = '';
          sign.half = el.offsetWidth / 2 + (place.kind === 'find' ? 34 : 0);
          el.style.display = 'none';
        }
        // Near the edge a name slides in, so that all of it can be read.
        const edge = Math.max(sign.half, 50) + 12;
        const x = clamp((spot.x * 0.5 + 0.5) * w, edge, w - edge);
        const y = (0.5 - spot.y * 0.5) * h;
        if (blocked(x, y)) continue;
        const middle = y + (hangs ? 46 : -26);
        // Names keep their distance from each other; the ones that matter now may stand closer.
        const room = place.kind === 'find' ? 32 : place.kind ? 54 : 84;
        if (seed && Math.abs(seed.x - x) < seed.wide + sign.half && Math.abs(seed.y - middle) < seed.high + 24) continue;
        if (taken.some(([a, b, other]) => Math.abs(a - x) < 170 && Math.abs(b - middle) < Math.min(room, other))) continue;
        taken.push([x, middle, room]);
        el.style.display = '';
        el.className = place.kind ?? '';
        const metres = place.words ?? `${Math.round(far)} m`;
        if (sign.metres !== metres) {
          sign.metres = metres;
          sign.far.textContent = metres;
        }
        el.style.transform = `translate(-50%, ${hangs ? '20px' : '-100%'}) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    },
  };
}
