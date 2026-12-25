// Names hung in the air over the places you know, with how far off they are: the world as its own map.
import * as THREE from 'three';
import { lerp } from '../util/math.js';
import { heightAt, underHerFace } from '../world/land.js';
import { PLACES } from '../world/landmarks.js';

const MOST = 7;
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
  const signs = Array.from({ length: MOST }, () => {
    const el = document.createElement('span');
    const far = document.createElement('small');
    el.append(document.createTextNode(''), far);
    document.getElementById('place-names').append(el);
    return { el, far, place: null, name: '', metres: '' };
  });
  let since = 1;

  /** The goal first, then the places already found that can be seen from here, the most telling of them first. */
  function choose(game) {
    const { position } = game.chase.eye;
    const { goal } = game.nav;
    const away = (p) => Math.hypot(p.x - game.at.x, p.z - game.at.z);
    const chosen = goal && away(goal) > 14 ? [{ id: 'goal', goal: true, name: goal.name, x: goal.x, z: goal.z }] : [];
    const known = PLACES.filter((p) => game.night.found.has(p.id) && !(goal && Math.hypot(p.x - goal.x, p.z - goal.z) < 34) && away(p) > 50 && away(p) < 1100)
      .sort((a, b) => away(a) * (isPost(a) ? 2 : 1) - away(b) * (isPost(b) ? 2 : 1));
    for (const p of known) {
      if (chosen.length >= MOST) break;
      spot.set(p.x, heightAt(p.x, p.z) + (isPost(p) ? 128 : 16), p.z);
      if (!hidden(position, spot)) chosen.push(p);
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
      for (const sign of signs) {
        const { place, el } = sign;
        el.style.display = 'none';
        if (!place) continue;
        // Where her face is just behind it, a name hangs below its place instead of standing over it.
        const far = Math.hypot(place.x - game.at.x, place.z - game.at.z);
        const hangs = place.goal && underHerFace(place.x, place.z) && far > 90;
        spot.set(place.x, heightAt(place.x, place.z) + (isPost(place) ? 128 : hangs ? 0 : place.goal ? 7 : 16), place.z).project(eye);
        const x = (spot.x * 0.5 + 0.5) * w;
        const y = (0.5 - spot.y * 0.5) * h;
        if (spot.z > 1 || Math.abs(spot.y) > 0.95 || x < 70 || x > w - 70 || blocked(x, y)) continue;
        const middle = y + (hangs ? 26 : -26);
        if (taken.some(([a, b]) => Math.abs(a - x) < 190 && Math.abs(b - middle) < 56)) continue;
        taken.push([x, middle]);
        el.style.display = '';
        el.className = place.goal ? 'goal' : '';
        if (sign.name !== place.name) {
          sign.name = place.name;
          el.firstChild.data = place.name;
        }
        const metres = `${Math.round(far)} m`;
        if (sign.metres !== metres) {
          sign.metres = metres;
          sign.far.textContent = metres;
        }
        el.style.transform = `translate(-50%, ${hangs ? '0' : '-100%'}) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    },
  };
}
