// What there is to find along a way: letters nobody has collected, lost buttons, lamps that are out,
// and places you have not seen. A slow road that runs past three of them may be the better one.

/** How near a way has to run for you to notice a thing, one patch of the quilt, and how near its end is no longer on the way. */
const NOTICES = 44;
const ARRIVED = 34;
const NAMES = { letter: ['letter', 'letters'], button: ['button', 'buttons'], lamp: ['lamp', 'lamps'], place: ['new place', 'new places'] };

/** In a few words, the two best kinds of thing along `points`: "+2 letters, +3 buttons", or nothing. `things` are { x, z, kind }. */
export function whatYouPass(points, things) {
  const end = points[points.length - 1];
  const counts = {};
  for (const { x, z, kind } of things) {
    if (Math.hypot(x - end.x, z - end.z) < ARRIVED || !points.some((p) => Math.hypot(p.x - x, p.z - z) < NOTICES)) continue;
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return Object.keys(NAMES).filter((kind) => counts[kind]).slice(0, 2).map((kind) => `+${counts[kind]} ${NAMES[kind][counts[kind] === 1 ? 0 : 1]}`).join(', ');
}
