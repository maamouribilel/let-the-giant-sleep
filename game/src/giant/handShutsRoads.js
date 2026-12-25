// What her hand does to the map. She reaches for the nearest place to the itch that she is not lying on
// already, and stays there for the rest of the night: every road under that arm is shut, and every road
// it used to lie on is open again.
import { HAND_RESTS, palmOf } from './sevenHandRests.js';

const PALMS = HAND_RESTS.map((rest) => ({ rest, palm: palmOf(rest) }));

/** Where her hand goes for an itch at a point. */
export function reachFor(x, z, lying) {
  let best = null;
  let least = 1e9;
  for (const { rest, palm } of PALMS) {
    const far = Math.hypot(palm[0] - x, palm[1] - z);
    if (rest === lying || far >= least) continue;
    least = far;
    best = rest;
  }
  return best;
}

/** Whether a way runs under her arm once it is down: `lies` tells how high the arm will be over a point. */
export const runsUnder = (route, lies) => route.points.some((p) => lies(p.x, p.z) > 3);

/** The moments of a reach, in seconds from when her hand lets go of the land. */
export const LIFTED = 1.9;
/** With somebody aboard she stops here a while, before her own face. Most take about so long over it. */
export const FACE_TO_FACE = 2.4;
export const LINGERS = 3.5;
export const TURNS = 3.1;
export const OVER = 4.7;
export const FALLS = 6;
export const LANDS = 6.6;

/** An itch she slaps at. But with somebody aboard she is gentle: how fast these moments go by on each stretch of the way. */
const [ACROSS, HOVERS, SETS_DOWN] = [0.55, 1.7, 0.4];
export const gently = (t) => (t < TURNS ? 1 : t < OVER ? ACROSS : t < FALLS ? HOVERS : SETS_DOWN);
/** So long a ride on it takes, from lifting off to stepping down. */
export const RIDE_LASTS = TURNS + LINGERS + (OVER - TURNS) / ACROSS + (FALLS - OVER) / HOVERS + (LANDS - FALLS) / SETS_DOWN;
