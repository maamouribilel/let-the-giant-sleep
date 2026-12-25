// Noise stirs her. Wheels on bare skin, hard landings, a bell: she feels them all. Soft ground, slow feet
// and the lullaby settle her again. At 100 she reaches for the itch, and that costs one of her moons:
// the moons are how deep she sleeps, and with none left she turns right over.

/** Above this she is restless, and the ground starts to shiver. */
export const RESTLESS = 60;
/** From here on the red hand shows where she would reach. */
export const ITCHES = 52;
/** How many moons deep her sleep can be. Every reach takes one; every trouble settled gives one back. */
export const MOONS = 5;
/** What it costs when she reaches for an itch, and what she charges for carrying you. */
export const REACH_COSTS = 1;
export const RIDE_COSTS = 2;
/** How fast quiet settles her again, and how fast the lullaby does. */
export const SETTLES = 4.2;
const LULLABY = 15;

/** Slow wheels she does not feel, fast ones she does, and there is no sharp line between: 0 at `from`, 1 at `to`. */
const rises = (from, to, speed) => {
  const t = Math.min(1, Math.max(0, (speed - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** How much of a noise she feels, 0 to 1: wheels or feet at `speed` on a surface. `left` is what felt tyres or bed socks leave of it. */
export const feltBy = (surface, speed, rolling, left = 1) => surface.loud * rises(rolling ? 0.16 : 0.3, 1, speed / (rolling ? 26 : 7.5)) * (rolling ? left : 0.55 * left);
/** How fast that stirs her, in points a second. The lighter she sleeps, the less it takes. */
export const stirredBy = (felt, moons) => felt * 13.5 * (1 + (MOONS - moons) * 0.09);

export function createStir() {
  const stir = {
    /** 0 is fast asleep, 100 is enough. */
    level: 0,
    /** What she hears right now, 0 to 1, for the sound and the eye in the corner. */
    noise: 0,
    /** Felt tyres and bed socks: the share of the wheels' and of the steps' noise that is left. */
    hush: 1,
    tread: 1,
    moons: MOONS,
    /** Seconds before quiet starts to settle her. */
    wait: 0,
  };

  /** A sudden thing: a crash, an alarm clock, a bell. */
  stir.jolt = (amount) => {
    stir.level = Math.min(100, stir.level + amount);
    stir.wait = 1.2;
    stir.noise = Math.max(stir.noise, Math.min(1, amount / 20));
  };

  /** One frame of rolling or walking at `speed` on `surface`. Returns true on the frame she has had enough. */
  stir.step = (dt, { surface, speed, rolling, grounded, tiptoe, humming }) => {
    const loud = grounded && !tiptoe ? feltBy(surface, speed, rolling, rolling ? stir.hush : stir.tread) : 0;
    stir.noise = Math.max(loud, stir.noise - dt * 2.2);
    if (loud > 0.03) {
      stir.level += stirredBy(loud, stir.moons) * dt;
      stir.wait = 0.7;
    } else {
      stir.wait = Math.max(0, stir.wait - dt);
      if (humming || stir.wait === 0) stir.level -= (humming ? LULLABY : SETTLES) * dt;
    }
    stir.level = Math.min(100, Math.max(0, stir.level));
    return stir.level >= 100;
  };
  return stir;
}
