// Everything on the glass while you play, put together: the task, the three ways, the hoop map, her eye,
// the wind, names in the world and the words that come and go. Each of them has its own file.
import { formatClock } from '../util/math.js';
import { PLACES } from '../world/landmarks.js';
import { createHoopMap } from './hoopMap.js';
import { icon } from './icons.js';
import { createPlaceNames } from './placeNames.js';
import { createSleepEye } from './sleepEye.js';
import { createWays } from './ways.js';
import { createWindDial } from './windDial.js';
import { createWords } from './words.js';

const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  if ($(id).textContent !== text) $(id).textContent = text;
};

/** `onPick(way)` hears which way was clicked. */
export function createHud(portrait, onPick) {
  const words = createWords();
  const hoop = createHoopMap(portrait);
  const ways = createWays($('ways'), { onPick, tucks: true });
  const names = createPlaceNames();
  const eye = createSleepEye();
  const wind = createWindDial();
  let sinceMap = 1;
  let shownTask = '';
  let shownTally = '';
  let boxes = [];
  let sinceBoxes = 1;

  const hud = {
    ...words,
    hoop,
    show(on) { $('hud').hidden = !on; },
    away(on) { $('hud').classList.toggle('away', on); },
    place(place, count, total) {
      words.banner(place.name, `${place.line}  Places ${count} of ${total}`, 'place');
    },
    ending(night, { buttons, places, letters }) {
      $('ending').hidden = false;
      $('ending-line').textContent = night.wakings === 0 ? 'She slept right through, and never knew you were there.' : `She reached for you ${night.wakings === 1 ? 'once' : `${night.wakings} times`}, and sleeps ${night.moons} ${night.moons === 1 ? 'moon' : 'moons'} deep.`;
      const rows = [['The night took', formatClock(night.seconds)], ['Distance covered', `${(night.metres / 1000).toFixed(1)} km`], ['Troubles settled', '5 of 5'], ['Lost buttons', `${night.buttons.size} of ${buttons}`], ['Letters delivered', letters.join(' of ')], ['Places found', `${night.found.size} of ${places}`]];
      $('ending-tally').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
      hud.away(true);
      document.exitPointerLock?.();
    },
  };

  function showTask(dt, game) {
    const trouble = game.tracked();
    const task = trouble.task();
    const { pin, nav } = game;
    const key = `${trouble.id}|${game.night.settled.size}|${pin ? pin.letter ?? 'pin' : ''}`;
    if (key !== shownTask) {
      shownTask = key;
      $('task-icon').innerHTML = icon(pin ? pin.icon ?? 'pin' : trouble.icon);
      set('task-title', pin ? pin.title ?? 'Your pin' : trouble.title);
    }
    const tally = task.count && !pin ? `  (${task.count.have} of ${task.count.of})` : '';
    set('task-step', (pin ? pin.step ?? `${Math.round(nav.left)} metres to go` : task.step) + tally);
    $('task-gauge').hidden = !task.gauge;
    if (task.gauge) {
      set('gauge-label', task.gauge.label);
      set('gauge-value', `${Math.round(task.gauge.value * 100)}%`);
      $('gauge-fill').style.width = `${task.gauge.value * 100}%`;
      $('task-gauge').classList.toggle('warn', Boolean(task.gauge.warn) && task.gauge.value < task.gauge.warn);
    }
    ways.step(dt, game);
  }

  /** What there is to do tonight, and how much of it is done. */
  function showTally(game) {
    const { night } = game;
    const tally = [['moon', night.settled.size, 5, 'troubles'], ['letter', game.post.delivered().length, game.post.letters.length, 'letters'], ['button', night.buttons.size, game.buttons.items.length, 'buttons'], ['flag', night.found.size, PLACES.length, 'places']];
    const html = tally.map(([sign, have, of, name]) => `<span>${icon(sign)}${have}/${of} <small>${name}</small></span>`).join('');
    if (html === shownTally) return;
    shownTally = html;
    $('tally').innerHTML = html;
  }

  /** Where words already stand on the glass, measured now and then, so names in the world do not run into them. */
  function measure(dt) {
    sinceBoxes += dt;
    if (sinceBoxes < 0.5) return;
    sinceBoxes = 0;
    boxes = [...document.querySelectorAll('#headline h1, #headline p, #task, #hoop, #ways, #wind, #sleep, #banner, #toasts div, #spoken, #prompt, #hint')].filter((el) => el.offsetWidth > 0)
      .map((el) => el.getBoundingClientRect());
  }
  const blocked = (x, y) => boxes.some((b) => x > b.left - 95 && x < b.right + 95 && y > b.top - 4 && y < b.bottom + 52);

  hud.step = (dt, game, time) => {
    words.step(dt);
    const { offer } = game;
    $('prompt').hidden = !offer || (offer.quiet && game.night.told.climbed);
    if (offer) {
      $('prompt').className = offer.off ? 'off' : offer.quiet ? 'quiet' : '';
      const span = $('prompt').querySelector('span');
      if (span.textContent !== offer.label) span.textContent = offer.label;
    }
    wind.step(game);
    eye.step(dt, game);
    sinceMap += dt;
    if (sinceMap > 0.06) {
      showTask(sinceMap, game);
      sinceMap = 0;
      showTally(game);
      hoop.step(game, time);
    }
    measure(dt);
    names.step(dt, game, blocked);
  };
  return hud;
}
