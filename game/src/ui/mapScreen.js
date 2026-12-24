// The big map, unfolded: pick a trouble or a letter to follow, compare the two ways there, or put a
// pin anywhere. The logbook of everything else there is to find runs down its side.
import { BED } from '../giant/anatomy.js';
import { roundedBoxDistance } from '../util/math.js';
import { writeLogbook } from './logbook.js';
import { drawArrow, drawLetter, drawMarker, drawRoutes, fromMap, furnishMap, letterMap, PORTRAIT } from './paperMap.js';
import { QUICK_COLOR, QUIET_COLOR } from '../route/trail.js';

const $ = (id) => document.getElementById(id);
/** Kept in step with #map-sheet in style.css. */
const LEGEND_WIDTH = 330;

export function createMapScreen(portrait, game) {
  const canvas = $('map-paper');
  const pen = canvas.getContext('2d');
  let scale = 1;
  const screen = { open: false };

  function draw() {
    // In a tall window the notes go underneath (style.css does the same), so the map may be as wide as it likes.
    const tall = window.innerWidth < window.innerHeight;
    const width = Math.min(window.innerWidth * 0.96 - (tall ? 0 : LEGEND_WIDTH), ((window.innerHeight * (tall ? 0.54 : 0.94)) / PORTRAIT.height) * PORTRAIT.width);
    const ratio = Math.min(window.devicePixelRatio, 2);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${(width / PORTRAIT.width) * PORTRAIT.height}px`;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round((width / PORTRAIT.width) * PORTRAIT.height * ratio);
    scale = canvas.width / PORTRAIT.width;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(portrait, 0, 0, canvas.width, canvas.height);
    furnishMap(pen, scale);
    drawRoutes(pen, game.nav, scale, 6 * scale);
    const marked = game.troubles.five.filter((t) => !game.night.settled.has(t.id)).map((t) => [t.home.x, t.home.z + (t.id === 'tickle' ? -14 : 0), 18]);
    letterMap(pen, scale, game.night.found, [...marked, [game.at.x, game.at.z, 20]]);
    const s = scale;
    for (const post of game.posts.posts) drawMarker(pen, post.x, post.z, s, 8 * s, game.night.lamps[post.id] ? '#ffd27a' : '#6d5a66');
    for (const item of game.buttons.items) if (game.buttons.known(item)) drawMarker(pen, item.x, item.z, s, 6 * s, '#f2c14e');
    for (const sheep of game.troubles.byId.sheep.flock) if (game.troubles.byId.sheep.known(sheep)) drawMarker(pen, sheep.x, sheep.z, s, 9 * s, '#fffaf0', 's', '#33212f');
    game.troubles.five.forEach((t, i) => {
      if (!game.night.settled.has(t.id)) drawMarker(pen, t.home.x, t.home.z + (t.id === 'tickle' ? -14 : 0), s, (t === game.tracked() ? 19 : 15) * s, t === game.tracked() ? '#c23a3a' : '#7d4a5a', String(i + 1));
    });
    for (const letter of game.post.carried()) drawLetter(pen, letter.reader.x, letter.reader.z, s, 13 * s, '#c23a3a');
    if (game.night.settled.size === 5) drawMarker(pen, game.troubles.sigh.home.x, game.troubles.sigh.home.z, s, 19 * s, '#35437f', '☾');
    if (game.pin && !game.pin.letter) drawMarker(pen, game.pin.x, game.pin.z, s, 13 * s, '#1f8f84', '×');
    if (game.mode === 'foot') drawMarker(pen, game.bed.x, game.bed.z, s, 11 * s, '#1f8f84', 'b');
    drawArrow(pen, game.at.x, game.at.z, game.at.heading, s, 21 * s);
  }

  function legend() {
    const { settled } = game.night;
    $('map-troubles').replaceChildren(...[...game.troubles.five, ...(settled.size === 5 ? [game.troubles.sigh] : [])].map((t, i) => {
      const li = document.createElement('li');
      li.className = settled.has(t.id) ? 'settled' : '';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = t === game.tracked() && !game.pin ? 'now' : '';
      button.disabled = settled.has(t.id);
      button.innerHTML = `<b>${settled.has(t.id) ? '✓' : t.id === 'sigh' ? '☾' : i + 1}</b><span>${t.title}<em>${settled.has(t.id) ? 'Settled' : t.pitch}</em></span>`;
      button.addEventListener('click', () => {
        if (t.id !== 'sigh') game.track(t.id);
        game.sound.play('tick');
        refresh();
      });
      li.append(button);
      return li;
    }));
    const { nav } = game;
    const feel = (route) => {
      if (route.loud <= 24) return 'soft all the way: she will not feel a thing';
      return route.loud < route.length * 0.14 ? `soft but for ${route.loud} m: go gently there` : `${route.loud} m on bare skin: she will feel it`;
    };
    const row = (route, color, name) => (route ? `<div class="${route === nav.chosen() ? 'chosen' : ''}" style="--way:${color}"><span>${name}</span><span>${Math.round(route.length)} m</span><small>${feel(route)}</small></div>` : '');
    $('map-routes').innerHTML = nav.goal ? row(nav.quiet, QUIET_COLOR, 'Quiet way') + row(nav.quick, QUICK_COLOR, 'Quick way') : '';
    writeLogbook($('logbook'), game, (letter) => {
      game.post.follow(letter);
      game.sound.play('tick');
      refresh();
    });
  }

  function refresh() {
    draw();
    legend();
  }
  screen.refresh = refresh;

  screen.toggle = (on = !screen.open) => {
    screen.open = on;
    $('world-map').hidden = !on;
    if (on) {
      game.nav.plan(game.at.x, game.at.z);
      refresh();
    }
    game.sound.play('paper');
  };
  canvas.addEventListener('click', (event) => {
    const box = canvas.getBoundingClientRect();
    const [x, z] = fromMap(((event.clientX - box.left) / box.width) * PORTRAIT.width, ((event.clientY - box.top) / box.height) * PORTRAIT.height);
    const [first] = game.troubles.five.filter((t) => !game.night.settled.has(t.id) && Math.hypot(t.home.x - x, t.home.z - z) < 24);
    if (first) game.track(first.id);
    else if (roundedBoxDistance(x, z, BED.halfX, BED.halfZ, BED.corner) < -20) game.setPin(x, z);
    else return;
    game.sound.play('tick');
    refresh();
  });
  window.addEventListener('resize', () => { if (screen.open) draw(); });
  return screen;
}
