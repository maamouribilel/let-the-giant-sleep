// The ways side by side, one line each: how long it takes, what it costs her in moons, and what comes of it, which
// is a road her hand will shut, or something there is to find. Press 1, 2 or 3, or click. The same lines stand on
// the glass and on the map. On the glass, once you are well under way, only the one you are following stays up.
import { WAYS } from '../route/threeWays.js';
import { formatClock } from '../util/math.js';
import { icon } from './icons.js';

const NAMES = { quiet: 'Quiet way', quick: 'Quick way', ride: 'Ride her hand' };
const COUNTED = ['', 'One way', 'Two ways', 'Three ways'];
const TUCK_AFTER = 6;
const moonsOf = (n) => (n === 0 ? 'free' : `−${n}${icon('moon')}`);

/** Lines in `panel`. `onPick(way)` hears of clicks; `tucks` puts the ways not taken away while you ride. */
export function createWays(panel, { onPick, tucks = false }) {
  const head = document.createElement('h3');
  panel.append(head);
  const lines = WAYS.map((way, i) => {
    const line = document.createElement('button');
    line.type = 'button';
    line.className = way;
    line.innerHTML = `<kbd>${i + 1}</kbd><span>${NAMES[way]}</span><strong></strong><small></small><em></em>`;
    line.addEventListener('click', () => onPick(way));
    panel.append(line);
    const [time, moons, then] = ['strong', 'small', 'em'].map((part) => line.querySelector(part));
    return { way, line, time, moons, then, cost: -1 };
  });
  let since = 0;
  let last = '';
  const write = (el, text) => {
    if (el.textContent !== text) el.textContent = text;
  };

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
      write(head, `${COUNTED[WAYS.filter((way) => nav[way]?.price).length]} to ${nav.goal.name}`);
      for (const one of lines) {
        const route = nav[one.way];
        one.line.hidden = !route?.price;
        if (one.line.hidden) continue;
        const { seconds, moons, pays, gets, shut } = route.price;
        one.line.classList.toggle('chosen', route === chosen);
        one.line.classList.toggle('shut', Boolean(shut));
        write(one.time, formatClock((seconds * (route === chosen ? nav.left : route.length)) / route.length));
        if (one.cost !== moons) {
          one.cost = moons;
          one.moons.innerHTML = moonsOf(moons);
          one.moons.className = moons === 0 ? 'free' : '';
        }
        // One thing comes of a way: the road it will cost you, if it costs you one, or else what lies along it.
        write(one.then, pays || gets);
        one.then.className = pays ? 'pays' : '';
      }
    },
  };
}
