// How close she is to waking. Noise on her bare skin stirs her; soft ground, slow feet and the
// lullaby settle her again. At 100 she turns over, and everyone on her goes flying.
import { clamp, smoothstep } from '../util/math.js';

export const RESTLESS = 60;

export function createStir() {
  const stir = {
    level: 0,
    /** Noise made in the last moment, 0 to 1, for the meter and the sound. */
    noise: 0,
    /** Seconds before quiet starts to settle her. */
    wait: 0,
    /** Felt tyres and the like: a share of the wheels' noise that is left. */
    hush: 1,
  };

  /** A sudden noise: a hard landing, a crash, an alarm clock. */
  stir.jolt = (amount) => {
    stir.level = clamp(stir.level + amount, 0, 100);
    stir.wait = 1.2;
    stir.noise = Math.max(stir.noise, clamp(amount / 20, 0.2, 1));
  };

  /** One frame of rolling or walking at `speed` on `surface`. Returns true on the frame she turns over. */
  stir.step = (dt, { surface, speed, rolling, grounded, tiptoe, humming, near }) => {
    const top = rolling ? 26 : 7.5;
    const loud = grounded && !tiptoe ? surface.loud * smoothstep(rolling ? 0.16 : 0.3, 1, speed / top) * (rolling ? stir.hush : 0.55) : 0;
    stir.noise = Math.max(loud, stir.noise - dt * 2.2);
    if (loud > 0.03) {
      stir.level += loud * 13.5 * dt;
      stir.wait = 0.7;
    } else {
      stir.wait = Math.max(0, stir.wait - dt);
      if (stir.wait === 0) stir.level -= (humming ? 15 : 4.2) * dt;
      else if (humming) stir.level -= 9 * dt;
    }
    if (near) stir.level += near * dt;
    stir.level = clamp(stir.level, 0, 100);
    if (stir.level >= 100) {
      stir.level = 32;
      stir.wait = 3;
      return true;
    }
    return false;
  };
  return stir;
}
