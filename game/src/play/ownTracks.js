// Where you have been tonight, as footprints a few steps apart: they stay on the big map until morning.
const APART = 24;
const KEPT = 700;

export function leaveTracks({ tracks }, { x, z }) {
  const last = tracks[tracks.length - 1];
  if (last && Math.hypot(last[0] - x, last[1] - z) < APART) return;
  tracks.push([Math.round(x), Math.round(z)]);
  if (tracks.length > KEPT) tracks.shift();
}
