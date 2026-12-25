// Which way her breath is blowing, how long until it turns, and whether it is worth raising the sheet.
import breath, { MOUTH, windAt } from '../giant/herBreath.js';
import { clamp } from '../util/math.js';

const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  if ($(id).textContent !== text) $(id).textContent = text;
};

export function createWindDial() {
  const wind = { x: 0, z: 0 };
  return {
    step(game) {
      const { bed, chase, mode, at } = game;
      const riding = mode === 'bed' || mode === 'fly';
      $('wind').hidden = !riding;
      if (!riding) return;
      windAt(at.x, at.z, wind);
      const force = Math.hypot(wind.x, wind.z);
      const outward = Math.atan2(at.x - MOUTH.x, at.z - MOUTH.z);
      const blowing = breath.phase === 'in' || (breath.phase === 'rest' && breath.fullness < 0.5) ? outward + Math.PI : outward;
      $('breath-arrow').setAttribute('transform', `rotate(${((chase.yaw - blowing) * 180) / Math.PI}) scale(${0.72 + clamp(force, 0, 1) * 0.34})`);
      $('breath-arrow').style.opacity = 0.35 + clamp(force * 1.4, 0, 0.65);
      const whole = breath.phase === 'out' ? 5.2 : breath.phase === 'in' ? 4.6 : 0.9;
      $('breath-ring').style.strokeDasharray = `${clamp(breath.untilTurn / whole, 0, 1) * 100} 100`;
      const fair = Math.cos(bed.heading - blowing) > 0.35;
      $('wind').className = `${fair && force > 0.25 ? 'fair' : ''} ${breath.phase === 'in' ? 'in' : ''}`;
      set('breath-name', `${Math.round(Math.abs(at.speed) * 3.6)} km/h`);
      set('breath-help', force < 0.25 ? 'Wait for her breath' : fair ? (bed.sail > 0.5 ? 'Sail full!' : 'Fair wind: hold Space') : 'Against you: sheet down');
    },
  };
}
