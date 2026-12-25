// What somebody says, sewn on a bubble over their head. It hangs in the world where they stand, keeps
// clear of the edges of the glass, and points at whoever is talking. A voice with no body is left to words.js.
import * as THREE from 'three';
import { clamp } from '../util/math.js';

/** Further off than this nobody can be heard. */
const EARSHOT = 34;

export function createSpeechBubble() {
  const el = document.getElementById('bubble');
  const [name, line] = [el.querySelector('strong'), el.querySelector('span')];
  const head = new THREE.Vector3();
  let speaker = null;
  let left = 0;

  return {
    /** True if whoever says it is here to be seen saying it. `people` are the small folk. */
    say(who, text, people, at) {
      const person = people.find((p) => who.startsWith(p.name));
      if (!person || Math.hypot(person.x - at.x, person.z - at.z) > EARSHOT) return false;
      speaker = person;
      name.textContent = who;
      line.textContent = text;
      left = 3.4 + text.length * 0.06;
      return true;
    },
    step(dt, game) {
      left -= dt;
      if (left <= 0 || (speaker && Math.hypot(speaker.x - game.at.x, speaker.z - game.at.z) > EARSHOT)) speaker = null;
      el.hidden = !speaker;
      if (!speaker) return;
      const { position } = speaker.mesh;
      head.set(position.x, position.y + (speaker.small ? 1.7 : 2.4), position.z).project(game.chase.eye);
      const { innerWidth: w, innerHeight: h } = window;
      if (head.z > 1) el.hidden = true;
      const half = el.offsetWidth / 2;
      const x = (head.x * 0.5 + 0.5) * w;
      const shift = clamp(x, half + 24, w - half - 24);
      const y = clamp((0.5 - head.y * 0.5) * h, el.offsetHeight + 30, h - 150);
      el.style.transform = `translate(-50%, -100%) translate(${shift.toFixed(1)}px, ${(y - 16).toFixed(1)}px)`;
      el.style.setProperty('--tail', `${clamp(x - shift + half, 26, half * 2 - 26).toFixed(1)}px`);
    },
  };
}
