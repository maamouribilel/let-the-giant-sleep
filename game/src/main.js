// Let the Giant Sleep: an open world on a sleeping giant. This file only opens the page: it builds the
// world, the game and the screens around it, and runs the frame loop. The world is in world/ (the
// giant's own body in giant/), who moves on it in actors/, the ways across it in route/, what there is
// to do in troubles/, errands/ and finds/, and the rules of the night in play/rulesOfTheNight.js.
import { createGame } from './play/rulesOfTheNight.js';
import { WAYS } from './route/threeWays.js';
import breath, { stepBreath } from './giant/herBreath.js';
import * as THREE from 'three';
import { buildOpenWorld } from './world/openWorld.js';
import { HOURS } from './world/evening.js';
import { createMapScreen } from './ui/mapScreen.js';
import { createHud } from './ui/hud.js';
import { paintPortrait } from './ui/paperMap.js';
import { createLens } from './render/lens.js';
import { createChaseCamera } from './play/chaseCamera.js';
import { createInput } from './play/input.js';
import { createSound } from './audio/sound.js';
import { forgetNight, loadNight, newNight } from './play/savedNight.js';
import { SCENES } from './shots.js';

const $ = (id) => document.getElementById(id);
const canvas = $('open-world');
const shot = SCENES[new URLSearchParams(window.location.search).get('shot')] ?? null;

function openRenderer() {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    $('loading').textContent = 'This game needs WebGL 2. Turn on hardware acceleration in your browser, then reload the page.';
    return null;
  }
}

async function open(renderer) {
  renderer.shadowMap.enabled = true;
  const lens = createLens(renderer);
  const chase = createChaseCamera();
  const saved = shot ? null : loadNight();
  const night = shot ? Object.assign(newNight(), shot.night()) : saved ?? newNight();
  $('title-screen').classList.add('waiting');
  const world = await buildOpenWorld(Math.min(night.settled.size, HOURS.length - 1), (p) => { $('loading-fill').style.width = `${p * 100}%`; });
  $('loading-words').textContent = 'Drawing the map';
  await new Promise((resolve) => setTimeout(resolve, 0));
  const portrait = paintPortrait();
  const input = createInput(canvas);
  const sound = createSound();
  const hud = createHud(portrait, (way) => game.nav.choose(way));
  const game = createGame({ world, input, chase, sound, hud, night });
  const map = createMapScreen(portrait, game);
  game.onMapMoved = (boxes) => {
    for (const box of boxes) paintPortrait(portrait, box);
    hud.hoop.redraw();
  };
  game.begin(saved);
  if (!shot) game.nav.hide();

  // How sharply to draw: start at the screen's own sharpness, up to so many pixels, and ease off if
  // frames come slowly.
  const MOST_PIXELS = 2.4e6;
  let sharpness = Math.min(window.devicePixelRatio, 1.5, Math.max(0.75, Math.sqrt(MOST_PIXELS / (window.innerWidth * window.innerHeight))));
  const resize = () => {
    const { innerWidth: w, innerHeight: h } = window;
    renderer.setPixelRatio(sharpness);
    renderer.setSize(w, h, false);
    lens.resize(Math.round(w * sharpness), Math.round(h * sharpness));
    chase.resize(w, h);
  };
  window.addEventListener('resize', resize);
  resize();

  /** How long the camera takes to come down from over her to over your shoulder. */
  const FLY_IN = 3.6;
  /** Whether the ending stands on the screen. Stay up, and the night goes on, map and all. */
  const over = () => game.ended && !$('ending').hidden;
  /** title, playing, or paused. */
  let state = 'title';
  let last = performance.now();
  let titleTime = 0;
  let slow = 0;

  const start = () => {
    if (state !== 'title') return;
    state = 'playing';
    sound.wake();
    $('title-screen').classList.add('leaving');
    setTimeout(() => { $('title-screen').hidden = true; }, 900);
    hud.show(true);
    hud.opening(true);
    hud.headline(11);
    chase.swoop(FLY_IN);
    canvas.focus();
    input.settle();
    input.catchPointer();
    if (!saved) game.say('', 'Evening, warden. She is restless tonight.');
  };
  const pause = (on) => {
    if (state === 'title') return;
    state = on ? 'paused' : 'playing';
    $('pause-screen').hidden = !on;
    sound.rest(on);
    if (on) input.freePointer();
    else input.catchPointer();
  };
  const startOver = () => {
    forgetNight();
    window.onbeforeunload = null;
    window.location.reload();
  };
  $('begin-night').addEventListener('click', () => {
    if (saved) {
      sessionStorage.setItem('begin', '1');
      startOver();
    } else start();
  });
  $('continue-night').addEventListener('click', start);
  $('resume').addEventListener('click', () => pause(false));
  $('start-over').addEventListener('click', startOver);
  $('new-night').addEventListener('click', startOver);
  $('stay-up').addEventListener('click', () => {
    $('ending').hidden = true;
    hud.away(false);
    input.catchPointer();
    game.say('', 'The night is yours. Fly low and press E to land.');
  });
  map.onFold = () => {
    map.toggle(false);
    input.catchPointer();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing' && !shot) pause(true);
  });
  window.addEventListener('pagehide', () => { if (state !== 'title' && !shot) game.autosave(); });

  /** The world by itself behind the title: a slow drift over the quilt, with her face clear of the words. */
  function drift(dt) {
    titleTime += dt;
    const a = Math.sin(titleTime * 0.045);
    chase.eye.position.set(70 + a * 34, 116 + Math.sin(titleTime * 0.21) * 3, -96 + a * 40);
    chase.eye.lookAt(-470, 92, 118 + a * 16);
    if (chase.eye.fov !== 50) {
      chase.eye.fov = 50;
      chase.eye.updateProjectionMatrix();
    }
    stepBreath(dt);
    game.bed.pose(dt, titleTime, 0);
    game.pim.pose(dt, titleTime);
    world.step(dt, { focus: { x: -60, y: 50, z: 10 }, camera: chase.eye, night });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (state === 'title') drift(dt);
    else {
      if (input.take('sound')) hud.toast(sound.toggle() ? 'Sound off' : 'Sound on');
      if (input.take('map') && state === 'playing' && !over()) {
        map.toggle();
        if (map.open) input.freePointer();
        else input.catchPointer();
      }
      if (input.take('pause')) {
        if (map.open) map.onFold();
        else pause(state === 'playing');
      }
      if (map.open) {
        for (const way of WAYS) {
          if (!input.take(way)) continue;
          game.nav.choose(way);
          map.refresh();
        }
        if (input.take('logbook')) map.toggleLogbook();
        input.settle();
        input.takeLook();
        return;
      }
      if (state === 'paused') {
        input.settle();
        return;
      }
      if (input.takeClick() && !input.caught && !over()) input.catchPointer();
      game.step(dt, window.innerHeight * sharpness);
      hud.opening(chase.swooping);
      lens.fade.value = game.fade;
      input.settle();
      // Two slow seconds in a row, and the picture gets a little softer instead of the game slower.
      slow = dt > 1 / 38 ? slow + dt : Math.max(0, slow - dt * 2);
      if (slow > 2 && sharpness > 0.75 && !shot) {
        sharpness = Math.max(0.75, sharpness - 0.25);
        slow = 0;
        resize();
      }
    }
    lens.render(world.scene, chase.eye);
  }

  $('title-screen').classList.remove('waiting');
  $('loading').hidden = true;
  $('title-buttons').hidden = false;
  $('continue-night').hidden = !saved;
  if (saved) $('begin-night').textContent = 'Start a new night';
  const draw = () => {
    game.step(1e-4, window.innerHeight * sharpness);
    lens.render(world.scene, chase.eye);
  };
  window.giant = { game, map, start, draw, get state() { return state; } };
  if (shot) {
    $('title-screen').hidden = true;
    document.body.classList.add('posed');
    hud.show(true);
    state = 'posed';
    const settleFrames = shot.pose({ game, map, hud, chase, breath, input, world });
    for (let i = 0; i < settleFrames; i += 1) game.step(1 / 60, window.innerHeight * sharpness);
    shot.after?.({ game, map, hud, chase, breath, input, world });
    draw();
    draw();
    window.__shotReady = true;
    return;
  }
  requestAnimationFrame(frame);
  if (sessionStorage.getItem('begin')) {
    sessionStorage.removeItem('begin');
    start();
  }
}

const renderer = openRenderer();
if (renderer) open(renderer);
