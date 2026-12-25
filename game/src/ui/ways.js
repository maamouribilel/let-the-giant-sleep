// The ways side by side, sewn on as tags: how long each takes, how far it is, how many of her moons it
// costs, and what her hand will shut. Press 1, 2 or 3, or click. The same tags stand on the glass and on
// the map. On the glass, once you are well under way, only the one you are following stays up, and the
// world gets its corner back.
import { LANDS } from '../giant/handShutsRoads.js';
import { roadOf } from '../giant/sevenHandRests.js';
import { WAYS } from '../route/threeWays.js';
import { formatClock } from '../util/math.js';

const NAMES = { quiet: 'Quiet way', quick: 'Quick way', ride: 'Ride her hand' };
const TUCK_AFTER = 6;
const metres = (n) => `${Math.round(n).toLocaleString('en-US')} m`;
const inMoons = (n) => (n === 0 ? 'no moons' : `<b>${n} ${n === 1 ? 'moon' : 'moons'}</b>`);

/** Tags in `panel`. `onPick(way)` hears of clicks; `tucks` puts the ways not taken away while you ride. */
export function createWays(panel, { onPick, tucks = false }) {
  const tags = WAYS.map((way, i) => {
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.className = way;
    tag.innerHTML = `<kbd>${i + 1}</kbd><span>${NAMES[way]} <small></small></span><strong></strong><em></em>`;
    tag.addEventListener('click', () => onPick(way));
    panel.append(tag);
    return { way, tag, time: tag.querySelector('strong'), far: tag.querySelector('small'), price: tag.querySelector('em'), shown: '' };
  });
  let since = 0;
  let last = '';

  return {
    /** `nav` holds the ways; whichever is being followed counts down as you go. */
    step(dt, { nav, at, mode, hand }) {
      panel.hidden = !nav.goal || nav.left < 30 || !nav.quiet || mode === 'carried';
      if (panel.hidden) return;
      const chosen = nav.chosen();
      const now = `${nav.goal.name}|${nav.prefer}|${chosen.price?.words}`;
      since = now !== last || Math.abs(at.speed) < 2 ? 0 : since + dt;
      last = now;
      panel.classList.toggle('tucked', tucks && since > TUCK_AFTER);
      for (const t of tags) {
        const route = nav[t.way];
        t.tag.hidden = !route?.price;
        if (t.tag.hidden) continue;
        const left = route === chosen ? nav.left : route.length;
        const { seconds, moons, words, shut } = route.price;
        t.tag.classList.toggle('chosen', route === chosen);
        t.tag.classList.toggle('shut', Boolean(shut));
        const clock = formatClock((seconds * left) / route.length);
        if (t.time.textContent !== clock) t.time.textContent = clock;
        if (t.far.textContent !== metres(left)) t.far.textContent = metres(left);
        // A road her hand is about to land on: how long it is still open.
        const cost = shut && hand.going ? `${roadOf(hand.going)} shuts in ${Math.max(1, Math.ceil(LANDS - hand.time))} s!` : `${inMoons(moons)} · ${words}`;
        if (t.shown !== cost) t.price.innerHTML = t.shown = cost;
      }
    },
  };
}
