// The ways side by side, sewn on as tags: how long each takes, what you pay for it in her moons and in
// roads her hand will shut, and what you get: a road set free, or something to find. Press 1, 2 or 3, or click. The same tags stand on the glass and on
// the map. On the glass, once you are well under way, only the one you are following stays up, and the
// world gets its corner back.
import { WAYS } from '../route/threeWays.js';
import { formatClock } from '../util/math.js';

const NAMES = { quiet: 'Quiet way', quick: 'Quick way', ride: 'Ride her hand' };
const TUCK_AFTER = 6;
const inMoons = (n) => (n === 0 ? 'no moon' : `−${n} ${n === 1 ? 'moon' : 'moons'}`);

/** Tags in `panel`. `onPick(way)` hears of clicks; `tucks` puts the ways not taken away while you ride. */
export function createWays(panel, { onPick, tucks = false }) {
  const tags = WAYS.map((way, i) => {
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.className = way;
    tag.innerHTML = `<kbd>${i + 1}</kbd><span>${NAMES[way]}</span><small></small><strong></strong><em><i></i><b></b></em>`;
    tag.addEventListener('click', () => onPick(way));
    panel.append(tag);
    return { way, tag, time: tag.querySelector('strong'), moons: tag.querySelector('small'), pays: tag.querySelector('i'), gets: tag.querySelector('b') };
  });
  let since = 0;
  let last = '';

  return {
    /** `nav` holds the ways; whichever is being followed counts down as you go. */
    step(dt, { nav, at, mode, pim: { gliding } }) {
      panel.hidden = !nav.goal || nav.left < 30 || !nav.quiet || mode === 'carried' || gliding;
      if (panel.hidden) return;
      const chosen = nav.chosen();
      const now = `${nav.goal.name}|${nav.prefer}|${chosen.price?.pays}`;
      since = now !== last || Math.abs(at.speed) < 2 ? 0 : since + dt;
      last = now;
      panel.classList.toggle('tucked', tucks && since > TUCK_AFTER);
      for (const t of tags) {
        const route = nav[t.way];
        t.tag.hidden = !route?.price;
        if (t.tag.hidden) continue;
        const left = route === chosen ? nav.left : route.length;
        const { seconds, moons, pays, gets, shut } = route.price;
        t.tag.classList.toggle('chosen', route === chosen);
        t.tag.classList.toggle('shut', Boolean(shut));
        const said = { time: formatClock((seconds * left) / route.length), moons: inMoons(moons), pays, gets };
        for (const part of ['time', 'moons', 'pays', 'gets']) if (t[part].textContent !== said[part]) t[part].textContent = said[part];
      }
    },
  };
}
