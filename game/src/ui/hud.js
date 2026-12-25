// Everything on the glass while you play, put together: the task, the three ways, the hoop map, her eye,
// the wind, names in the world and the words that come and go. Each of them has its own file.
import { formatClock } from '../util/math.js';
import { createHoopMap } from './hoopMap.js';
import { icon } from './icons.js';
import { createNightNews } from './nightNews.js';
import { createPlaceNames } from './placeNames.js';
import { createSleepEye } from './sleepEye.js';
import { createSpeechBubble } from './speechBubble.js';
import { tallyOf } from './tally.js';
import { createWays } from './ways.js';
import { createWindDial } from './windDial.js';
import { createWords } from './words.js';

const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  if ($(id).textContent !== text) $(id).textContent = text;
};

/** `onPick(way)` hears which way was clicked. */
/** What stands under the picture while she holds you up before her face, and how big the full moon is. */
const TUNE_WORDS = {
  waits: 'Face to face. Hold <kbd>F</kbd> to hum, and let go when the moon is <b>full</b>',
  hums: 'Hum her one moon deeper: let go when it is <b>full</b>',
  hushed: 'She sighs, and sleeps <b>one moon deeper</b>',
  soon: 'Too soon. She only sniffs',
  late: 'Too late. She only sniffs',
};
const FULL_MOON = 44;

export function createHud(portrait, onPick) {
  const words = createWords();
  const hoop = createHoopMap(portrait);
  const ways = createWays($('ways'), { onPick, tucks: true });
  const names = createPlaceNames();
  const news = createNightNews($('news'));
  let counted = '';
  const eye = createSleepEye();
  const wind = createWindDial();
  const bubble = createSpeechBubble();
  let sinceMap = 1;
  let shownTask = '';
  let boxes = [];
  let sinceBoxes = 1;
  let sceneLine = '';

  const hud = {
    ...words,
    hoop,
    show(on) { $('hud').hidden = !on; },
    away(on) { $('hud').classList.toggle('away', on); },
    /** The first look round, while the camera is still flying in: her name in the sky, and nothing else yet. */
    opening(on) { $('hud').classList.toggle('opening', on); },
    /** Said over their head by whoever is there to say it, or else just written on the glass. */
    speak(who, line, game) {
      if (!bubble.say(who, line, game.villagers.people, game.at)) words.say(who, line);
    },
    place(place, count, total) {
      words.banner(place.name, `${place.line}  Places ${count} of ${total}`, 'place');
    },
    ending(night, { buttons, places, letters }) {
      $('ending').hidden = false;
      $('ending-line').textContent = night.wakings === 0 ? 'She slept right through, and never knew you were there.' : `She reached for you ${night.wakings === 1 ? 'once' : `${night.wakings} times`}, and sleeps ${night.moons} ${night.moons === 1 ? 'moon' : 'moons'} deep.`;
      const rows = [['The night took', formatClock(night.seconds)], ['Distance covered', `${(night.metres / 1000).toFixed(1)} km`], ['Troubles settled', '5 of 5'], ['Lost buttons', `${night.buttons.size} of ${buttons}`], ['Letters delivered', letters.join(' of ')], ['Places found', `${night.found.size} of ${places}`], ['Rides on her hand', `${night.rides}${night.hushes ? `, ${night.hushes} hushed` : ''}`]];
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
      set('gauge-value', `${Math.round(task.gauge.value * 100)}%`);
      $('gauge-fill').style.width = `${task.gauge.value * 100}%`;
      $('task-gauge').classList.toggle('warn', Boolean(task.gauge.warn) && task.gauge.value < task.gauge.warn);
    }
    ways.step(dt, game);
  }

  /** Where words already stand on the glass, measured now and then, so that no flag in the world runs into them. */
  function measure(dt) {
    sinceBoxes += dt;
    if (sinceBoxes < 0.5) return;
    sinceBoxes = 0;
    boxes = [...document.querySelectorAll('#headline, #task, #hoop, #ways, #wind, #sleep, #news, #banner, #toasts div, #spoken, #prompt, #hint, #bubble')].filter((el) => el.offsetWidth > 0)
      .map((el) => el.getBoundingClientRect()).map((b) => [b.left, b.top, b.right, b.bottom]);
  }

  /** While she carries you there is nothing to press and nothing to choose: the glass clears, and only says where to. */
  function scene({ mode, hand, ride: { tune } }) {
    const carried = mode === 'carried' && hand.going;
    $('hud').classList.toggle('scene', Boolean(carried));
    if (!carried) return;
    const line = TUNE_WORDS[tune.state] ?? `Riding her hand to <b>${hand.going.near}</b>`;
    if (line !== sceneLine) $('scene-line').innerHTML = sceneLine = line;
    $('hush').setAttribute('class', tune.state ?? '');
    $('hush-moon').setAttribute('r', (FULL_MOON * tune.full).toFixed(1));
  }

  hud.step = (dt, game, time) => {
    words.step(dt);
    bubble.step(dt, game);
    const { offer } = game;
    $('prompt').hidden = !offer || (offer.quiet && game.night.told.climbed);
    if (offer) {
      $('prompt').className = offer.off ? 'off' : offer.quiet ? 'quiet' : '';
      const span = $('prompt').querySelector('span');
      if (span.textContent !== offer.label) span.textContent = offer.label;
    }
    wind.step(game);
    eye.step(dt, game);
    scene(game);
    sinceMap += dt;
    if (sinceMap > 0.06) {
      showTask(sinceMap, game);
      sinceMap = 0;
      hoop.step(game, time);
      news.step(game);
      const count = tallyOf(game);
      if (count !== counted) $('tally').innerHTML = counted = count;
    }
    measure(dt);
    names.step(dt, game, boxes);
  };
  return hud;
}
