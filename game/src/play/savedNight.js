// The night so far, kept in the browser. Reload the page and the evening is as dark as you left it.
const KEY = 'let-the-giant-sleep/night-1';

export function newNight() {
  return {
    /** Troubles settled, buttons picked up, buttons noticed or told of, places found, places only seen from afar, sheep heard: all by id. */
    settled: new Set(),
    buttons: new Set(),
    tips: new Set(),
    found: new Set(),
    seen: new Set(),
    heard: new Set(),
    /** The night post: each letter, by who wrote it, is 'carried' or 'delivered' once you have taken it. */
    post: {},
    /** Bedpost lamps that are lit. */
    lamps: {},
    /** Hints already given. */
    told: {},
    /** The trouble on the task card. */
    tracked: 'milk',
    /** Where her free hand lies and where it lay before, how many moons deep she sleeps, how often she has reached, how often you rode along, how often you hummed her deeper as you did, and how often she turned right over. */
    hand: 'belly',
    handLeft: 'belly',
    moons: 5,
    wakings: 0,
    rides: 0,
    hushes: 0,
    turns: 0,
    seconds: 0,
    /** When the last trouble was settled, in seconds into the night. */
    settledAt: null,
    /** What the night has brought so far, line by line. */
    log: [],
    /** Where you have been, as [x, z] every few steps. */
    tracks: [],
    metres: 0,
    done: false,
  };
}

const SETS = ['settled', 'buttons', 'tips', 'found', 'seen', 'heard'];

export function saveNight(night, where, troubles) {
  const plain = { ...night, where, troubles };
  for (const key of SETS) plain[key] = [...night[key]];
  try {
    localStorage.setItem(KEY, JSON.stringify(plain));
  } catch {
    // Private windows may refuse to store anything: the night simply is not kept.
  }
}

export function loadNight() {
  try {
    const plain = JSON.parse(localStorage.getItem(KEY));
    if (!plain) return null;
    const night = { ...newNight(), ...plain };
    for (const key of SETS) night[key] = new Set(plain[key]);
    return night;
  } catch {
    return null;
  }
}

export function forgetNight() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
