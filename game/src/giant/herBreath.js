// Her breathing: the clock the whole world keeps. Out for five seconds, and a warm wind runs from
// her mouth to the ends of the bed; in for four and a half, and it all runs back. The sail, the
// grass, the clouds, the sound and the rise of her chest all read the same phase.
import { clamp, smoothstep } from '../util/math.js';

/** Where the wind comes from, and the part of her that rises and falls. */
export const MOUTH = { x: -474, z: 0 };
export const CHEST = { x: -175, z: 0, rx: 195, rz: 170 };

const OUT = 5.2;
const REST_AFTER_OUT = 0.9;
const IN = 4.6;
const REST_AFTER_IN = 0.6;
export const BREATH_SECONDS = OUT + REST_AFTER_OUT + IN + REST_AFTER_IN;
export const CHEST_RISE = 5.5;

const breath = {
  time: 0,
  /** Signed wind: +1 is a full breath out (away from her mouth), -1 a full breath in. */
  flow: 0,
  /** How full her lungs are, 0 to 1. */
  fullness: 1,
  /** 'out', 'in' or 'rest'. */
  phase: 'out',
  /** Seconds until the wind next turns. */
  untilTurn: OUT,
  /** Extra force on top of the usual breath: sighs and sneezes. */
  gust: 0,
};
export default breath;

const hump = (t) => smoothstep(0, 0.22, t) * smoothstep(1, 0.8, t);

function readPhase(t) {
  if (t < OUT) {
    const k = t / OUT;
    breath.flow = hump(k);
    breath.fullness = 1 - smoothstep(0.04, 0.96, k);
    breath.phase = 'out';
    breath.untilTurn = OUT - t;
  } else if (t < OUT + REST_AFTER_OUT) {
    breath.flow = 0;
    breath.fullness = 0;
    breath.phase = 'rest';
    breath.untilTurn = OUT + REST_AFTER_OUT - t;
  } else if (t < OUT + REST_AFTER_OUT + IN) {
    const k = (t - OUT - REST_AFTER_OUT) / IN;
    breath.flow = -hump(k);
    breath.fullness = smoothstep(0.04, 0.96, k);
    breath.phase = 'in';
    breath.untilTurn = OUT + REST_AFTER_OUT + IN - t;
  } else {
    breath.flow = 0;
    breath.fullness = 1;
    breath.phase = 'rest';
    breath.untilTurn = BREATH_SECONDS - t;
  }
}

export function stepBreath(dt) {
  breath.time += dt;
  breath.gust = Math.max(0, breath.gust - dt * 0.35);
  readPhase(breath.time % BREATH_SECONDS);
}

/** Put the breath at a point in its cycle, 0 to 1: used by saved games and the picture scenes. */
export function setBreath(portion) {
  breath.time = portion * BREATH_SECONDS;
  readPhase(breath.time % BREATH_SECONDS);
}

/** A sigh or a sneeze: the next few seconds blow hard outward. */
export function sigh(strength) {
  breath.gust = Math.max(breath.gust, strength);
  setBreath(0.02);
}

/** How far the ground at a point has been lifted by the air in her chest. */
export function chestLift(x, z) {
  const u = (x - CHEST.x) / CHEST.rx;
  const v = (z - CHEST.z) / CHEST.rz;
  const d = u * u + v * v;
  return d > 5 ? 0 : breath.fullness * CHEST_RISE * Math.exp(-d * 1.4);
}

/** The wind at a point, written into `out` as { x, z }: along the line from her mouth, 0 to about 1.6 strong. */
export function windAt(x, z, out) {
  const dx = x - MOUTH.x;
  const dz = z - MOUTH.z;
  const far = Math.hypot(dx, dz) || 1;
  const strength = (breath.flow + Math.max(0, breath.flow) * breath.gust) * (1 - 0.35 * clamp(far / 1300, 0, 1));
  out.x = (dx / far) * strength;
  out.z = (dz / far) * strength;
  return out;
}
