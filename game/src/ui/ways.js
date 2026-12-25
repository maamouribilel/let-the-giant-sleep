// The ways side by side, sewn on as tags: how many of her moons each costs and how long it takes, what
// her hand will shut and open for it, and what there is to find. Press 1, 2 or 3, or click. The same tags stand on the glass and on
// the map. On the glass, once you are well under way, only the one you are following stays up, and the
// world gets its corner back.
import { WAYS } from '../route/threeWays.js';
import { formatClock } from '../util/math.js';

const NAMES = { quiet: 'Quiet way', quick: 'Quick way', ride: 'Ride her hand' };
const TUCK_AFTER = 6;

/** Tags in `panel`. `onPick(way)` hears of clicks; `tucks` puts the ways not taken away while you ride. */
export function createWays(panel, { onPick, tucks = false }) {
  const tags = WAYS.map((way, i) => {
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.className = way;
    tag.innerHTML = `<kbd>${i + 1}</kbd><span>${NAMES[way]}</span><b></b><strong></strong><em></em>`;
    tag.addEventListener('click', () => onPick(way));
    panel.append(tag);
    return { way, tag, time: tag.querySelector('strong'), moons: tag.querySelector('b'), words: tag.querySelector('em'), cost: -1, said: '' };
  });
  let since = 0;
  let last = '';

  return {
    /** `nav` holds the ways; whichever is being followed counts down as you go. */
    step(dt, { nav, at, mode }) {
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
        const { seconds, moons, words, finds, shuts, shut } = route.price;
        t.tag.classList.toggle('chosen', route === chosen);
        t.tag.classList.toggle('shut', Boolean(shut));
        const clock = formatClock((seconds * left) / route.length);
        if (t.time.textContent !== clock) t.time.textContent = clock;
        if (t.cost !== moons) {
          t.cost = moons;
          t.moons.textContent = moons ? `−${moons} ${moons === 1 ? 'moon' : 'moons'}` : 'no moon';
        }
        const said = finds && !shuts ? `${words} · past ${finds}` : words;
        if (t.said !== said) t.words.textContent = t.said = said;
      }
    },
  };
}
