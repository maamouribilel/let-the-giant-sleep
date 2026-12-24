// Everything on the glass while you play: the task card with its two routes, the little map, the
// breath dial, the eye that opens as she stirs, and the words that come and go.
import * as THREE from 'three';
import breath, { windAt } from '../giant/breath.js';
import { clamp, damp, formatClock, lerp } from '../util/math.js';
import { heightAt, surfaceAt, underHerFace } from '../world/land.js';
import { PLACES } from '../world/landmarks.js';
import { icon } from './icons.js';
import { drawArrow, drawLetter, drawMarker, drawRoutes, HERSELF, PORTRAIT, toMap } from './paperMap.js';

const $ = (id) => document.getElementById(id);

const HINTS = {
  move: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk, mouse to look around.<br>Your bed is just there. Press <kbd>E</kbd> beside it to climb on.',
  pedal: 'Hold <kbd>W</kbd> to pedal, <kbd>A</kbd> <kbd>D</kbd> to steer, <kbd>S</kbd> to brake.<br>Follow the lights to Elbow Dairy.',
  sail: 'Her breath is behind you!<br>Hold <kbd>Space</kbd> to raise the sheet and let it carry you.',
  fly: 'She has sighed, and you are flying!<br><kbd>W</kbd> up, <kbd>S</kbd> down, <kbd>A</kbd> <kbd>D</kbd> to turn, <kbd>Space</kbd> to hurry.',
  routes: 'There are often two ways: teal keeps to soft ground, amber cuts across bare skin.<br><kbd>1</kbd> quiet, <kbd>2</kbd> quick, <kbd>M</kbd> for the map.',
};

/** The eye: closed at 0, wide open at 1. */
function drawEye(open) {
  const upper = lerp(78, -14, open);
  $('eye-hole').setAttribute('d', `M14 46 Q80 ${upper} 146 46 Q80 ${lerp(78, 92, open)} 14 46 Z`);
  $('eye-lid').setAttribute('d', `M14 46 Q80 ${upper} 146 46`);
  let lashes = '';
  for (let i = 1; i <= 7; i += 1) {
    const t = i / 8;
    const x = (1 - t) ** 2 * 14 + 2 * t * (1 - t) * 80 + t * t * 146;
    const y = (1 - t) ** 2 * 46 + 2 * t * (1 - t) * upper + t * t * 46;
    const down = lerp(13, -13, open);
    lashes += `M${x.toFixed(1)} ${y.toFixed(1)} l${((t - 0.5) * 16).toFixed(1)} ${down.toFixed(1)} `;
  }
  $('eye-lashes').setAttribute('d', lashes);
}

export function createHud(portrait) {
  const pen = $('minimap-paper').getContext('2d');
  const small = document.createElement('canvas');
  small.width = 640;
  small.height = 406;
  small.getContext('2d').drawImage(portrait, 0, HERSELF.top, PORTRAIT.width, HERSELF.height, 0, 0, 640, 406);
  const scale = 640 / PORTRAIT.width;

  let spokenFor = 0;
  let hintFor = 0;
  let bannerFor = 0;
  let sinceMap = 1;
  let sinceLabels = 1;
  let eye = 0;
  let shownTask = '';
  let shownFinds = '';
  const queue = [];
  const wind = { x: 0, z: 0 };
  const spot = new THREE.Vector3();
  const names = Array.from({ length: 6 }, () => {
    const el = document.createElement('span');
    $('landmark-names').append(el);
    return { el, place: null };
  });
  const set = (id, text) => {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
  };

  const hud = {
    show(on) { $('hud').hidden = !on; },
    away(on) { $('hud').classList.toggle('away', on); },
    say(who, line) {
      $('spoken').hidden = false;
      $('spoken').querySelector('strong').textContent = who;
      $('spoken').querySelector('span').textContent = line;
      spokenFor = 2.6 + line.length * 0.055;
    },
    hint(name) {
      $('hint').hidden = false;
      $('hint').innerHTML = HINTS[name];
      hintFor = 7.5;
    },
    toast(text) {
      const el = document.createElement('div');
      el.textContent = text;
      $('toasts').append(el);
      setTimeout(() => el.remove(), 2600);
    },
    banner(title, line, kind = '') {
      if (bannerFor > 0.8 && kind !== 'warning') queue.push([title, line, kind]);
      else hud.raise(title, line, kind);
    },
    raise(title, line, kind) {
      const el = $('banner');
      el.hidden = true;
      el.className = kind;
      el.querySelector('h1').textContent = title;
      el.querySelector('p').textContent = line;
      void el.offsetWidth;
      el.hidden = false;
      $('hint').hidden = true;
      hintFor = 0;
      bannerFor = kind === 'place' ? 3 : 4.6;
    },
    place(place, count, total) {
      hud.banner(place.name, `${place.line}  Places ${count} of ${total}`, 'place');
    },
    ending(night, { buttons, places, letters }) {
      $('ending').hidden = false;
      $('ending-line').textContent = night.wakings === 0 ? 'She slept right through, and never knew you were there.' : `She turned over ${night.wakings === 1 ? 'once' : `${night.wakings} times`}, and slept again.`;
      const rows = [['The night took', formatClock(night.seconds)], ['Distance covered', `${(night.metres / 1000).toFixed(1)} km`], ['Troubles settled', '5 of 5'], ['Lost buttons', `${night.buttons.size} of ${buttons}`], ['Letters delivered', letters.join(' of ')], ['Places found', `${night.found.size} of ${places}`]];
      $('ending-tally').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
      hud.away(true);
      document.exitPointerLock?.();
    },
  };

  function showTask(game) {
    const trouble = game.tracked();
    const task = trouble.task();
    const { pin } = game;
    const goal = pin ?? task.goal;
    const settled = game.night.settled;
    const key = `${trouble.id}|${settled.size}|${pin ? pin.letter ?? 'pin' : ''}`;
    if (key !== shownTask) {
      shownTask = key;
      $('task-icon').innerHTML = icon(pin ? pin.icon ?? 'pin' : trouble.icon);
      set('task-title', pin ? pin.title ?? 'Your pin' : trouble.title);
      $('five-troubles').innerHTML = game.troubles.five.map((t) => `<li class="${settled.has(t.id) ? 'settled' : t === trouble ? 'now' : ''}" title="${t.title}"></li>`).join('');
    }
    const tally = task.count && !pin ? `  (${task.count.have} of ${task.count.of})` : '';
    set('task-step', (pin ? pin.step ?? `${Math.round(game.nav.left)} metres to go` : task.step) + tally);
    $('task-gauge').hidden = !task.gauge;
    if (task.gauge) {
      set('gauge-label', task.gauge.label);
      set('gauge-value', `${Math.round(task.gauge.value * 100)}%`);
      $('gauge-fill').style.width = `${task.gauge.value * 100}%`;
      $('task-gauge').classList.toggle('warn', Boolean(task.gauge.warn) && task.gauge.value < task.gauge.warn);
    }
    const { nav } = game;
    $('route-choice').hidden = !goal || nav.left < 30 || !nav.quiet;
    if (!$('route-choice').hidden) {
      const other = (route) => (route === nav.chosen() ? Math.round(nav.left) : Math.round(route.length));
      set('quiet-length', `${other(nav.quiet)} m`);
      set('quick-length', nav.quick ? `${other(nav.quick)} m${nav.quick.loud > 24 ? ', loud' : ''}` : 'no short cut');
      $('quiet-route').classList.toggle('chosen', nav.chosen() === nav.quiet);
      $('quick-route').classList.toggle('chosen', nav.chosen() === nav.quick);
    }
  }

  function showMinimap(game, time) {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(small, 0, 0);
    pen.translate(0, -HERSELF.top * scale);
    drawRoutes(pen, game.nav, scale, 5);
    for (const post of game.posts.posts) if (game.night.lamps[post.id]) drawMarker(pen, post.x, post.z, scale, 7, '#ffd27a');
    for (const t of game.troubles.five) if (!game.night.settled.has(t.id)) drawMarker(pen, t.home.x, t.home.z, scale, t === game.tracked() ? 11 : 8, t === game.tracked() ? '#c23a3a' : '#8d5560');
    for (const item of game.buttons.items) if (game.buttons.known(item)) drawMarker(pen, item.x, item.z, scale, 4, '#f2c14e');
    for (const s of game.troubles.byId.sheep.flock) if (game.troubles.byId.sheep.known(s)) drawMarker(pen, s.x, s.z, scale, 6, '#fffaf0');
    for (const letter of game.post.carried()) drawLetter(pen, letter.reader.x, letter.reader.z, scale, 9, '#c23a3a');
    if (game.mode === 'foot') drawMarker(pen, game.bed.x, game.bed.z, scale, 7, '#1f8f84');
    const { goal } = game.nav;
    if (goal) {
      const [u, v] = toMap(goal.x, goal.z);
      pen.beginPath();
      pen.arc(u * scale, v * scale, 13 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
      pen.strokeStyle = '#fff8e6';
      pen.lineWidth = 4;
      pen.stroke();
    }
    drawArrow(pen, game.at.x, game.at.z, game.at.heading, scale, 17);
    let here = null;
    for (const place of PLACES) if (Math.hypot(place.x - game.at.x, place.z - game.at.z) < place.r + 12 && game.night.found.has(place.id)) here = place.name;
    set('place-now', here ?? surfaceAt(game.at.x, game.at.z).label);
    const finds = [['button', game.night.buttons.size, game.buttons.items.length], ['letter', game.post.delivered().length, game.post.letters.length], ['flag', game.night.found.size, PLACES.length]];
    const tally = finds.map(([sign, have, of]) => `<span>${icon(sign)}${have}/${of}</span>`).join('');
    if (tally !== shownFinds) {
      shownFinds = tally;
      $('finds').innerHTML = tally;
    }
  }

  function showBreath(game) {
    const { bed, chase } = game;
    const riding = game.mode === 'bed';
    windAt(game.at.x, game.at.z, wind);
    const force = Math.hypot(wind.x, wind.z);
    const outward = Math.atan2(game.at.x + 474, game.at.z);
    const blowing = breath.phase === 'in' || (breath.phase === 'rest' && breath.fullness < 0.5) ? outward + Math.PI : outward;
    $('breath-arrow').setAttribute('transform', `rotate(${((chase.yaw - blowing) * 180) / Math.PI}) scale(${0.72 + clamp(force, 0, 1) * 0.34})`);
    $('breath-arrow').style.opacity = 0.35 + clamp(force * 1.4, 0, 0.65);
    const whole = breath.phase === 'out' ? 5.2 : breath.phase === 'in' ? 4.6 : 0.9;
    $('breath-ring').style.strokeDasharray = `${clamp(breath.untilTurn / whole, 0, 1) * 100} 100`;
    const fair = riding && Math.cos(bed.heading - blowing) > 0.35;
    $('breath-dial').className = `cloth ${fair && force > 0.25 ? 'fair' : ''} ${breath.phase === 'in' ? 'in' : ''}`;
    set('breath-name', breath.phase === 'out' ? 'Breathing out' : breath.phase === 'in' ? 'Breathing in' : 'A pause');
    set('breath-help', !riding ? 'Wind follows her breath' : force < 0.25 ? 'Wait for the wind' : fair ? (bed.sail > 0.5 ? 'Sail full!' : 'Fair wind: hold Space') : 'Against you: sheet down');
    $('speed').hidden = !(riding || game.mode === 'fly');
    set('speed-value', String(Math.round(Math.abs(game.at.speed) * 3.6)));
    set('surface-name', 'km/h');
  }

  function showStir(dt, game) {
    const { level } = game.stir;
    eye = damp(eye, clamp(level / 100, 0, 1) * (game.night.done ? 0 : 1), 6, dt);
    drawEye(eye);
    $('stir-fill').style.width = `${level}%`;
    set('stir-name', level > 60 ? 'She is stirring!' : level > 26 ? 'Half asleep' : game.night.settled.size >= 4 ? 'Fast asleep' : 'Asleep');
    $('stir-meter').className = `cloth ${level > 60 ? 'restless' : level > 26 ? 'dozing' : ''}`;
  }

  /** Whether a hill stands between the camera and a point. */
  function hidden(eyeAt, to) {
    for (let i = 1; i < 12; i += 1) {
      const t = i / 12;
      if (heightAt(lerp(eyeAt.x, to.x, t), lerp(eyeAt.z, to.z, t)) > lerp(eyeAt.y, to.y, t) + 2) return true;
    }
    return false;
  }

  function pickNames(game) {
    const { eye: camera } = game.chase;
    const goal = game.nav.goal ? { id: 'goal', name: game.nav.goal.name, x: game.nav.goal.x, z: game.nav.goal.z, goal: true, far: Math.hypot(game.nav.goal.x - game.at.x, game.nav.goal.z - game.at.z) } : null;
    const near = PLACES.filter((p) => game.night.found.has(p.id) && !(goal && Math.hypot(p.x - goal.x, p.z - goal.z) < 34)).map((p) => ({ ...p, far: Math.hypot(p.x - game.at.x, p.z - game.at.z) }))
      .filter((p) => p.far > 50 && p.far < 900).sort((a, b) => a.far - b.far);
    const chosen = goal && goal.far > 14 ? [goal] : [];
    for (const p of near) {
      if (chosen.length >= names.length) break;
      spot.set(p.x, heightAt(p.x, p.z) + (p.id.includes('East') || p.id.includes('West') ? 128 : 16), p.z);
      if (!hidden(camera.position, spot)) chosen.push(p);
    }
    names.forEach((n, i) => { n.place = chosen[i] ?? null; });
  }

  function placeNames(game) {
    const { eye: camera } = game.chase;
    const [midX, midY] = [window.innerWidth / 2, window.innerHeight / 2];
    const taken = [];
    for (const n of names) {
      const { place, el } = n;
      if (!place) {
        el.style.display = 'none';
        continue;
      }
      // Where her face is just behind it, a name hangs below and beside its place instead of standing over it.
      const hangs = place.goal && underHerFace(place.x, place.z) && place.far > 90;
      const tall = place.id.includes('East') || place.id.includes('West') ? 128 : hangs ? 0 : place.goal ? 7 : 16;
      spot.set(place.x, heightAt(place.x, place.z) + tall, place.z).project(camera);
      const x = (spot.x * 0.5 + 0.5) * window.innerWidth;
      const y = (0.5 - spot.y * 0.5) * window.innerHeight;
      const inCorner = (x < 500 && y < 270) || (x > window.innerWidth - 460 && y < 330) || (x < 520 && y > window.innerHeight - 170) || (x > window.innerWidth - 330 && y > window.innerHeight - 190);
      const clash = taken.some(([a, b]) => Math.abs(a - x) < 170 && Math.abs(b - y) < 44) || (!place.goal && Math.abs(x - midX) < 130 && Math.abs(y - midY) < 120);
      const underWords = (bannerFor > 0 && y < window.innerHeight * 0.4) || ($('toasts').childElementCount > 0 && Math.abs(x - midX) < 340 && y > 150 && y < 280);
      const cutOff = x < 100 || x > window.innerWidth - 100;
      if (spot.z > 1 || cutOff || Math.abs(spot.y) > 0.95 || inCorner || clash || underWords) {
        el.style.display = 'none';
        continue;
      }
      taken.push([x, y]);
      el.style.display = '';
      const far = Math.round(Math.hypot(place.x - game.at.x, place.z - game.at.z));
      const text = `${place.name}|${place.goal ? `${far} m` : ''}`;
      if (n.text !== text) {
        n.text = text;
        el.replaceChildren(place.name);
        if (place.goal) {
          const small = document.createElement('small');
          small.textContent = `${far} m`;
          el.append(small);
        }
      }
      el.style.transform = `translate(${hangs ? '8%, 0' : '-50%, -100%'}) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  hud.step = (dt, game, time) => {
    spokenFor -= dt;
    if (spokenFor <= 0) $('spoken').hidden = true;
    hintFor -= dt;
    if (hintFor <= 0) $('hint').hidden = true;
    bannerFor -= dt;
    if (bannerFor <= 0) {
      $('banner').hidden = true;
      if (queue.length > 0) hud.raise(...queue.shift());
    }
    const { offer } = game;
    $('prompt').hidden = !offer || (offer.quiet && game.night.told.climbed);
    if (offer) {
      $('prompt').className = offer.off ? 'off' : offer.quiet ? 'quiet' : '';
      const span = $('prompt').querySelector('span');
      if (span.textContent !== offer.label) span.textContent = offer.label;
    }
    showBreath(game);
    showStir(dt, game);
    sinceMap += dt;
    if (sinceMap > 0.06) {
      sinceMap = 0;
      showTask(game);
      showMinimap(game, time);
    }
    sinceLabels += dt;
    if (sinceLabels > 0.3) {
      sinceLabels = 0;
      pickNames(game);
    }
    placeNames(game);
  };
  return hud;
}
