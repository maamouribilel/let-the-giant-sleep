// Little flags stuck in what you notice, with how far off it is: the world as its own map. Only a few stand at once,
// and none of them where other words are, on her face, or on what carries you.
import * as THREE from 'three';
import { THOUGHT_OF } from '../finds/whatYouNotice.js';
import { clamp, formatClock } from '../util/math.js';
import { heightAt, underHerFace } from '../world/land.js';

/** Flags up at once; high over the ground, on a bedpost or under the seed, there is more to see. */
const MOST = 6;
const MOST_ALOFT = 9;
/** How long a pole is on the glass, and the room a flag keeps round it. */
const POLE = 15;
const ROOM = 9;
/** Her sleeping face: the middle of it, and how far it reaches up from there. */
const FACE = { x: -520, y: 118, z: 26, r: 92 };
/** The sail over the bed, and the seed over Pim: how high the middle of it is, and how far it reaches to each side. */
const SAIL = { up: 4.1, half: 2.2 };
const SEED = { up: 3.5, half: 2.3 };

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

  /** Whether a point is on the glass, and not at its very edge. */
  const inView = (eye) => ({ x, y, z }) => {
    spot.set(x, y, z).project(eye);
    return spot.z < 1 && Math.abs(spot.x) < 0.94 && Math.abs(spot.y) < 0.95;
  };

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
      const { noticing, chase: { eye } } = game;
      since += dt;
      if (since > 0.3) {
        since = 0;
        const things = noticing.standsOut(inView(eye));
        flags.forEach((flag, i) => { flag.place = things[i] ?? null; });
      }
      const { innerWidth: w, innerHeight: h } = window;
      const taken = [...boxes, ...carrierOnGlass(game, w, h)];
      const face = faceOnGlass(game, w, h);
      const clash = (box) => (b) => box[2] > b[0] && box[0] < b[2] && box[3] > b[1] && box[1] < b[3];
      const most = noticing.aloft ? MOST_ALOFT : MOST;
      let up = 0;
      for (const flag of flags) {
        const { place, el } = flag;
        el.style.display = 'none';
        if (!place || up >= most) continue;
        // Where her face is just behind it, a flag hangs below its place instead of standing over it.
        const far = Math.hypot(place.x - game.at.x, place.z - game.at.z);
        const hangs = place.kind === 'goal' && underHerFace(place.x, place.z) && far > 90;
        spot.set(place.x, hangs ? heightAt(place.x, place.z) : noticing.topOf(place), place.z).project(eye);
        if (spot.z > 1 || Math.abs(spot.y) > 0.97 || Math.abs(spot.x) > 0.98) continue;
        const name = place.left === undefined ? place.name : `${place.name} in ${formatClock(place.left)}`;
        const said = place.words ?? `${Math.round(far)} m`;
        const words = `${name}|${said}`;
        if (flag.words !== words) {
          flag.words = words;
          el.firstChild.data = name;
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
