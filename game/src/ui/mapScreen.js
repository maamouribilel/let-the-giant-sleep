// The big map, unfolded over the whole window: her, from above. Troubles, letters and lamps are marked on
// it with their names, all three ways run across it, and where her hand would come down is there to see.
// Click a trouble or a letter to follow it, or any other spot to go there. The logbook slides in with L.
import { BED } from '../giant/anatomy.js';
import { HAND_RESTS, roadOf } from '../giant/sevenHandRests.js';
import { roundedBoxDistance } from '../util/math.js';
import { iconPath } from './icons.js';
import { writeLogbook } from './logbook.js';
import { drawArrow, drawHand, drawLetter, drawMarker, drawMove, drawRoutes, drawTracks, fromMap, letterMap, nameHand, nameSpot, PORTRAIT, shadeQuarter, toMap } from './paperMap.js';
import { lastLines } from '../play/nightSoFar.js';
import { tallyOf } from './tally.js';
import { createWays } from './ways.js';

const $ = (id) => document.getElementById(id);
/** How much of the portrait's height has to be seen: the whole bed, edge to edge. */
const HER_HEIGHT = 796;
/** What the bar at the foot of the map stands for, in metres. */
const SCALE_BAR = 250;
const RED = '#c23a3a';
const HANDS = { quick: 'rgba(224, 92, 10, 0.72)', ride: 'rgba(124, 84, 196, 0.76)' };

export function createMapScreen(portrait, game) {
  const canvas = $('map-paper');
  const pen = canvas.getContext('2d');
  const screen = { open: false };
  let fit = 1;
  let left = 0;
  let top = 0;
  /** What a click can land on: { x, z, r, act }, r in pixels. */
  let targets = [];
  const ways = createWays($('map-ways'), { onPick: (way) => { game.nav.choose(way); refresh(); } });

  /** Where the words over the map stand: no name belongs under them. */
  const panels = () => ['#world-map > header', '#map-ways', '#map-log', '#world-map > nav'].map((query) => document.querySelector(query).getBoundingClientRect()).filter((b) => b.width > 0).map((b) => [b.left - left, b.top - top, b.right - left, b.bottom - top]);

  function draw() {
    const { innerWidth: w, innerHeight: h } = window;
    const ratio = Math.min(window.devicePixelRatio, 2);
    fit = Math.min(w / PORTRAIT.width, h / HER_HEIGHT);
    left = (w - PORTRAIT.width * fit) / 2;
    top = h / 2 - toMap(0, 0)[1] * fit;
    $('map-scale').firstChild.style.width = `${((toMap(SCALE_BAR, 0)[0] - toMap(0, 0)[0]) * fit).toFixed(1)}px`;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    pen.fillStyle = '#e9e0d4';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.setTransform(ratio, 0, 0, ratio, left * ratio, top * ratio);
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(portrait, 0, 0, PORTRAIT.width * fit, PORTRAIT.height * fit);

    const { night, nav, hand, troubles, posts, buttons, post, pin } = game;
    for (const p of posts.posts) if (!night.lamps[p.id]) shadeQuarter(pen, p, fit);
    drawTracks(pen, night.tracks, fit);
    const [u, v] = toMap(game.at.x, game.at.z).map((n) => n * fit);
    const taken = [...panels(), [u - 34 * fit, v - 34 * fit, u + 34 * fit, v + 34 * fit]];
    const unsettled = troubles.five.filter((t) => !night.settled.has(t.id));
    const marks = (night.settled.size === 5 ? [troubles.sigh] : unsettled).map((t) => ({ t, x: t.home.x, z: t.home.z + (t.id === 'tickle' ? -16 : 0) }));
    const icons = marks.map(({ x, z }) => toMap(x, z).map((n) => n * fit)).map(([a, b]) => [a - 30 * fit, b - 30 * fit, a + 30 * fit, b + 30 * fit]);
    const tag = (rest, words, fill, at) => taken.push(nameHand(pen, rest, fit, words, fill, [...taken, ...icons], at));
    // Where her hand can lie: everywhere it could, in thread; where these ways would bring it down, in color.
    const landings = [['ride', nav.ride?.price.shuts], ['quick', hand.going ?? nav.quick?.price.shuts]].filter(([, rest]) => rest);
    for (const rest of HAND_RESTS) if (rest !== hand.rest && !landings.some(([, to]) => to === rest)) drawHand(pen, rest, fit, 3 * fit, '#fff6dd');
    for (const [way, rest] of landings) drawHand(pen, rest, fit, 4 * fit, '#fff6dd', HANDS[way]);
    if (!hand.going) tag(hand.rest, `${roadOf(hand.rest)} is shut`, RED);
    // Where it lay before is open country now.
    if (hand.left !== hand.rest) {
      drawHand(pen, hand.left, fit, 4 * fit, '#8ff0dc');
      drawMove(pen, hand.left, hand.going ?? hand.rest, fit);
      tag(hand.left, `${roadOf(hand.left)} is open`, '#15766c', [-96, 0]);
    }
    drawRoutes(pen, nav, fit, 11 * fit);
    for (const [way, rest] of landings) tag(rest, `shuts ${roadOf(rest)}`, HANDS[way]);

    targets = [];
    for (const { t, x, z } of marks) {
      const now = t === game.tracked();
      taken.push(nameSpot(pen, x, z, fit, { size: now ? 36 : 27, fill: now ? RED : '#7d4a5a', name: t.title, path: iconPath(t.icon), taken }));
      targets.push({ x, z, r: 30 * fit, act: () => t.id !== 'sigh' && game.track(t.id) });
    }
    for (const p of posts.posts) drawMarker(pen, p.x, p.z, fit, 9 * fit, night.lamps[p.id] ? '#ffd27a' : '#6d5a66');
    for (const item of buttons.items) if (buttons.known(item)) drawMarker(pen, item.x, item.z, fit, 7 * fit, '#f2c14e');
    for (const sheep of troubles.byId.sheep.flock) if (troubles.byId.sheep.known(sheep)) drawMarker(pen, sheep.x, sheep.z, fit, 10 * fit, '#fffaf0', 's', '#33212f');
    for (const letter of post.carried()) {
      const { x, z, name } = letter.reader;
      taken.push(nameSpot(pen, x, z, fit, { size: 0, name, below: true, taken }));
      drawLetter(pen, x, z, fit, 17 * fit, pin?.letter === letter.id ? RED : '#7d4a5a');
      targets.push({ x, z, r: 22 * fit, act: () => post.follow(letter) });
    }
    if (pin && !pin.letter) drawMarker(pen, pin.x, pin.z, fit, 14 * fit, '#1f8f84', '×');
    if (game.mode === 'foot') drawMarker(pen, game.bed.x, game.bed.z, fit, 12 * fit, '#1f8f84', 'b');
    drawArrow(pen, game.at.x, game.at.z, game.at.heading, fit, 34 * fit);
    letterMap(pen, fit, night.found, taken);
    pen.setTransform(1, 0, 0, 1, 0, 0);
  }

  function refresh() {
    $('map-tally').innerHTML = tallyOf(game);
    $('map-log').hidden = game.night.log.length === 0;
    $('map-log').querySelector('ol').innerHTML = lastLines(game.night, 3);
    ways.step(0, game);
    draw();
    writeLogbook($('logbook'), game, { follow: (letter) => pick(() => game.post.follow(letter)), track: (t) => pick(() => game.track(t.id)) });
  }
  const pick = (act) => {
    act();
    game.sound.play('tick');
    refresh();
  };
  screen.refresh = refresh;

  screen.toggleLogbook = (on = $('logbook').hidden) => {
    $('logbook').hidden = !on;
    game.sound.play('paper');
  };
  screen.toggle = (on = !screen.open) => {
    screen.open = on;
    $('world-map').hidden = !on;
    if (on) {
      if (game.nav.goal) game.nav.plan(game.at.x, game.at.z);
      refresh();
    }
    game.sound.play('paper');
  };
  $('open-logbook').addEventListener('click', () => screen.toggleLogbook());
  $('fold-map').addEventListener('click', () => screen.onFold());
  /** What folding it up means is for the page to say: it has the mouse to catch again. */
  screen.onFold = () => screen.toggle(false);

  canvas.addEventListener('click', (event) => {
    const [u, v] = [event.clientX - left, event.clientY - top];
    const near = targets.find((t) => {
      const [tu, tv] = toMap(t.x, t.z);
      return Math.hypot(tu * fit - u, tv * fit - v) < t.r;
    });
    const [x, z] = fromMap(u / fit, v / fit);
    if (near) pick(near.act);
    else if (roundedBoxDistance(x, z, BED.halfX, BED.halfZ, BED.corner) < -20) pick(() => game.setPin(x, z));
  });
  window.addEventListener('resize', () => { if (screen.open) draw(); });
  return screen;
}
