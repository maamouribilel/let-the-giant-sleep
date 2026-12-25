// Her eye. Shut while she sleeps; every noise she feels lifts the lid a little. Beside it, how many moons deep
// she still sleeps, and along the foot of it the noise she has heard so far.
import { MOONS } from '../giant/noiseStirsHer.js';
import { clamp, damp, lerp } from '../util/math.js';
import { icon } from './icons.js';

const $ = (id) => document.getElementById(id);

/** The eye: closed at 0, wide open at 1. */
function draw(open) {
  const upper = lerp(82, -14, open);
  $('eye-hole').setAttribute('d', `M14 48 Q80 ${upper} 146 48 Q80 ${lerp(82, 96, open)} 14 48 Z`);
  $('eye-lid').setAttribute('d', `M14 48 Q80 ${upper} 146 48`);
  let lashes = '';
  for (let i = 1; i <= 7; i += 1) {
    const t = i / 8;
    const x = (1 - t) ** 2 * 14 + 2 * t * (1 - t) * 80 + t * t * 146;
    const y = (1 - t) ** 2 * 48 + 2 * t * (1 - t) * upper + t * t * 48;
    lashes += `M${x.toFixed(1)} ${y.toFixed(1)} l${((t - 0.5) * 18).toFixed(1)} ${lerp(15, -13, open).toFixed(1)} `;
  }
  $('eye-lashes').setAttribute('d', lashes);
}

/** How loud the night is to her just now. */
function nameOf({ hand, stir }) {
  if (hand.going) return 'She itches!';
  if (stir.level > 60) return 'She is stirring!';
  return stir.level > 26 ? 'Half asleep' : 'Fast asleep';
}

/** How deep she still sleeps: five little moons, some of them out, and the same in words. */
const depthOf = (moons) => `${Array.from({ length: MOONS }, (_, i) => `<span class="${i < moons ? 'have' : ''}">${icon('moon')}</span>`).join('')}<em>${moons} ${moons === 1 ? 'moon' : 'moons'} left</em>`;

export function createSleepEye() {
  let open = 0;
  let shown = '';
  let moons = -1;
  return {
    step(dt, game) {
      const { stir, night, hand } = game;
      const level = hand.going ? 100 : stir.level;
      open = damp(open, clamp(level / 100, 0, 1) * (night.done ? 0 : 1), 6, dt);
      draw(open);
      $('stir-fill').style.width = `${level}%`;
      const name = nameOf(game);
      if (name !== shown) $('stir-name').textContent = shown = name;
      if (moons !== night.moons) {
        moons = night.moons;
        $('moons').innerHTML = depthOf(moons);
      }
      $('sleep').className = level > 60 ? 'restless' : level > 26 ? 'dozing' : '';
    },
  };
}
