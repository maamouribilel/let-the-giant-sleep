// Every sound in the game is made here, from noise and simple tones: her breath, the wheels, the
// crickets, and one short recipe for each thing that happens. Nothing is loaded.
import breath, { MOUTH } from '../giant/herBreath.js';
import { clamp, smoothstep } from '../util/math.js';
import { surfaceAt } from '../world/land.js';
import { createLullaby } from './lullaby.js';

const PREFERENCE = 'let-the-giant-sleep/quiet';

export function createSound() {
  let context = null;
  let desk = null;
  let ears = { x: 0, z: 0, yaw: 0 };
  let muted = false;
  try {
    muted = localStorage.getItem(PREFERENCE) === '1';
  } catch {
    // No storage: start with the sound on.
  }

  /** Wire everything up. Browsers only allow this after a click or a key. */
  function wake() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    context = new Context();
    const rate = context.sampleRate;
    const noise = context.createBuffer(1, rate * 3, rate);
    const white = noise.getChannelData(0);
    for (let i = 0; i < white.length; i += 1) white[i] = Math.random() * 2 - 1;
    const room = context.createBuffer(2, rate * 2.4, rate);
    for (let c = 0; c < 2; c += 1) {
      const wall = room.getChannelData(c);
      for (let i = 0; i < wall.length; i += 1) wall[i] = (Math.random() * 2 - 1) * (1 - i / wall.length) ** 3.4;
    }
    const master = context.createGain();
    const squeeze = context.createDynamicsCompressor();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(squeeze).connect(context.destination);
    const hall = context.createConvolver();
    hall.buffer = room;
    const hallLevel = context.createGain();
    hallLevel.gain.value = 0.24;
    hall.connect(hallLevel).connect(master);
    const effects = context.createGain();
    effects.connect(master);
    effects.connect(hall);
    const music = context.createGain();
    music.gain.value = 0.5;
    music.connect(master);
    music.connect(hall);

    const loop = (type, frequency, q) => {
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      source.start(0, Math.random() * 2);
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(master);
      return { filter, gain };
    };
    const crickets = context.createGain();
    crickets.gain.value = 0;
    crickets.connect(master);
    for (const [pitch, beat] of [[4180, 17], [4460, 13.4], [3900, 21]]) {
      const osc = context.createOscillator();
      const chirp = context.createOscillator();
      const gate = context.createGain();
      const level = context.createGain();
      osc.frequency.value = pitch;
      chirp.type = 'square';
      chirp.frequency.value = beat / 10;
      gate.gain.value = 0.5;
      level.gain.value = 0.006;
      chirp.connect(gate.gain);
      osc.connect(gate).connect(level).connect(crickets);
      osc.start();
      chirp.start();
    }
    desk = { master, effects, music, noise, crickets, breath: loop('bandpass', 420, 0.8), wheels: loop('bandpass', 180, 1.1), rush: loop('highpass', 1400, 0.4), lullaby: createLullaby(context, music, effects) };
  }

  // ---- the recipes' two ingredients ----

  /** A tone that glides from one pitch to another and fades. */
  function tone(out, { from, to = from, time = 0.3, level = 0.2, type = 'sine', delay = 0, attack = 0.005, wobble = 0 }) {
    const t = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + time);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + time);
    osc.connect(gain).connect(out);
    if (wobble > 0) {
      const lfo = context.createOscillator();
      const depth = context.createGain();
      lfo.frequency.value = wobble;
      depth.gain.value = from * 0.09;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + time);
    }
    osc.start(t);
    osc.stop(t + time + 0.05);
  }
  /** A puff of filtered noise whose colour slides. */
  function puff(out, { from, to = from, time = 0.3, level = 0.3, delay = 0, attack = 0.01, q = 1, type = 'bandpass' }) {
    const t = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = desk.noise;
    source.loop = true;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + time);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + time);
    source.connect(filter).connect(gain).connect(out);
    source.start(t, Math.random() * 2);
    source.stop(t + time + 0.05);
  }
  const chime = (out, notes, gap, level = 0.16) => notes.forEach((n, i) => {
    tone(out, { from: n, time: 1.3, level, delay: i * gap });
    tone(out, { from: n * 2.76, time: 0.4, level: level * 0.2, delay: i * gap });
  });

  const recipes = {
    tick: (o) => tone(o, { from: 1300, to: 900, time: 0.05, level: 0.12, type: 'triangle' }),
    paper: (o) => { puff(o, { from: 2600, to: 1200, time: 0.22, level: 0.16 }); puff(o, { from: 3400, to: 1900, time: 0.16, level: 0.12, delay: 0.09 }); },
    step: (o, { surface, soft }) => {
      const [f, l] = { skin: [260, 0.2], shirt: [900, 0.08], felt: [380, 0.08], quilt: [320, 0.1], pillow: [240, 0.1], hair: [1600, 0.08], cold: [700, 0.16], plush: [260, 0.08], meadow: [1900, 0.07] }[surface];
      puff(o, { from: f, to: f * 0.6, time: 0.11, level: l * (soft ? 0.25 : 1), q: 1.4 });
    },
    creak: (o) => { tone(o, { from: 240, to: 330, time: 0.16, level: 0.06, type: 'sawtooth' }); tone(o, { from: 310, to: 220, time: 0.2, level: 0.05, type: 'sawtooth', delay: 0.13 }); puff(o, { from: 300, time: 0.18, level: 0.16 }); },
    thud: (o) => { tone(o, { from: 120, to: 45, time: 0.26, level: 0.42 }); puff(o, { from: 380, to: 160, time: 0.2, level: 0.26 }); },
    crash: (o) => { tone(o, { from: 150, to: 50, time: 0.3, level: 0.4 }); puff(o, { from: 900, to: 260, time: 0.3, level: 0.34 }); tone(o, { from: 1240, time: 0.5, level: 0.06, type: 'triangle' }); tone(o, { from: 1810, time: 0.4, level: 0.04, type: 'triangle' }); },
    boing: (o) => { tone(o, { from: 130, to: 420, time: 0.34, level: 0.24, wobble: 22 }); },
    whistle: (o) => { tone(o, { from: 1250, to: 1900, time: 0.22, level: 0.12, attack: 0.03 }); tone(o, { from: 1900, to: 1500, time: 0.4, level: 0.12, attack: 0.03, delay: 0.24, wobble: 7 }); },
    clank: (o) => { for (const f of [520, 790, 1370]) tone(o, { from: f, to: f * 0.98, time: 0.5, level: 0.09, type: 'triangle' }); puff(o, { from: 1500, to: 500, time: 0.12, level: 0.25 }); },
    slosh: (o) => puff(o, { from: 500, to: 1300, time: 0.3, level: 0.2, q: 3 }),
    pour: (o) => { for (let i = 0; i < 12; i += 1) tone(o, { from: 380 + i * 34, to: 460 + i * 42, time: 0.16, level: 0.07, delay: i * 0.17 }); puff(o, { from: 900, to: 1500, time: 2.2, level: 0.09 }); },
    rustle: (o) => { for (let i = 0; i < 4; i += 1) puff(o, { from: 3800, to: 2200, time: 0.12, level: 0.15, delay: i * 0.07 }); },
    gasp: (o) => puff(o, { from: 260, to: 1100, time: 1.5, level: 0.7, attack: 1.2, q: 1.6 }),
    sneeze: (o) => { puff(o, { from: 2600, to: 240, time: 1.5, level: 1.2, q: 0.6 }); tone(o, { from: 330, to: 70, time: 0.9, level: 0.45, type: 'sawtooth' }); tone(o, { from: 90, to: 32, time: 1.2, level: 0.6 }); },
    ring: (o) => { tone(o, { from: 2050, time: 0.1, level: 0.09, type: 'square' }); tone(o, { from: 2730, time: 0.12, level: 0.07 }); },
    alarm: (o) => { for (let i = 0; i < 9; i += 1) tone(o, { from: i % 2 ? 2050 : 2300, time: 0.07, level: 0.13, type: 'square', delay: i * 0.06 }); },
    wind: (o) => { for (let i = 0; i < 9; i += 1) puff(o, { from: 1900 - i * 130, time: 0.04, level: 0.24, q: 4, delay: i * i * 0.012 + i * 0.05 }); tone(o, { from: 1900, to: 500, time: 1.2, level: 0.08, type: 'triangle' }); },
    bleat: (o) => { tone(o, { from: 470, to: 390, time: 0.62, level: 0.16, type: 'sawtooth', attack: 0.05, wobble: 9 }); puff(o, { from: 1100, to: 800, time: 0.55, level: 0.07, q: 3 }); },
    count: (o, { step }) => chime(o, [[523, 587, 659, 784, 1046][step - 1]], 0, 0.22),
    button: (o, { step }) => chime(o, [659, 988, 1318 * (step % 4 === 0 ? 1.26 : 1)], 0.075, 0.13),
    lamp: (o) => { puff(o, { from: 700, to: 1700, time: 0.7, level: 0.3 }); chime(o, [349, 523, 698, 1046], 0.12, 0.13); },
    winch: (o) => { for (let i = 0; i < 34; i += 1) puff(o, { from: 1200 + (i % 2) * 300, time: 0.03, level: 0.13, q: 5, delay: i * 0.155 }); },
    place: (o) => chime(o, [523, 784], 0.14, 0.1),
    notice: (o) => chime(o, [988, 1175], 0.06, 0.045),
    settled: (o, { step }) => chime(o, [349, 440, 523, 698, 880, 1046].slice(0, 3 + Math.min(step, 3)), 0.17, 0.2),
    mumble: (o) => { tone(o, { from: 92, to: 74, time: 0.8, level: 0.34, type: 'triangle', attack: 0.15, wobble: 3 }); puff(o, { from: 240, to: 180, time: 0.8, level: 0.3, attack: 0.2, q: 2 }); },
reach: (o) => { tone(o, { from: 74, to: 48, time: 2.4, level: 0.4, attack: 0.5, wobble: 3 }); puff(o, { from: 220, to: 620, time: 2.2, level: 0.5, attack: 1.1, q: 0.8 }); puff(o, { from: 1300, to: 300, time: 1.6, level: 0.16, delay: 1.6 }); },
    handFalls: (o) => { tone(o, { from: 86, to: 24, time: 1.3, level: 0.75 }); puff(o, { from: 300, to: 70, time: 1.1, level: 0.9, q: 0.7 }); puff(o, { from: 2400, to: 900, time: 1.4, level: 0.14, delay: 0.12 }); },
    bell: (o) => { for (const [f, l] of [[622, 0.2], [1244, 0.11], [1866, 0.07], [3110, 0.04]]) tone(o, { from: f, to: f * 0.995, time: 1.9, level: l, type: 'triangle' }); },
    strike: (o, { times }) => { for (let i = 0; i < times; i += 1) for (const [f, l] of [[98, 0.2], [196, 0.12], [311, 0.05], [466, 0.03]]) tone(o, { from: f, to: f * 0.99, time: 2.8, level: l * (i === 0 ? 1 : 0.7), type: 'triangle', delay: i * 1.25 }); },
    fall: (o) => tone(o, { from: 900, to: 160, time: 0.9, level: 0.13 }),
    longSigh: (o) => { puff(o, { from: 900, to: 240, time: 6, level: 1.1, attack: 1.1, q: 0.6 }); tone(o, { from: 208, to: 116, time: 4.2, level: 0.22, type: 'triangle', attack: 0.7, wobble: 2 }); chime(o, [349, 440, 523, 698, 880, 1046, 1397], 0.38, 0.15); },
  };

  return {
    wake,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      try {
        localStorage.setItem(PREFERENCE, muted ? '1' : '0');
      } catch {
        // Not kept.
      }
      if (context) desk.master.gain.setTargetAtTime(muted ? 0 : 0.8, context.currentTime, 0.05);
      return muted;
    },
    /** Hush while the page is paused or hidden. */
    rest(on) {
      if (!context) return;
      if (on) context.suspend();
      else context.resume();
    },
    /** Play a recipe. With `x` and `z` in the detail it comes from that spot and fades with distance. */
    play(name, detail = {}) {
      if (!context || context.state !== 'running') return;
      let out = desk.effects;
      if (detail.x !== undefined) {
        const dx = detail.x - ears.x;
        const dz = detail.z - ears.z;
        const far = Math.hypot(dx, dz);
        if (far > 130) return;
        const gain = context.createGain();
        const pan = context.createStereoPanner();
        gain.gain.value = 1 / (1 + (far / 16) ** 1.5);
        pan.pan.value = far < 1 ? 0 : clamp(((-Math.cos(ears.yaw) * dx + Math.sin(ears.yaw) * dz) / far) * 0.8, -0.8, 0.8);
        gain.connect(pan).connect(desk.effects);
        out = gain;
      }
      recipes[name](out, detail);
    },
    step(dt, { game }) {
      if (!context || context.state !== 'running') return;
      const now = context.currentTime;
      const { at, bed, mode } = game;
      ears = { x: at.x, z: at.z, yaw: game.chase.yaw };
      const set = (param, value, ease = 0.08) => param.setTargetAtTime(value, now, ease);
      const near = 1 - clamp(Math.hypot(at.x - MOUTH.x, at.z - MOUTH.z) / 1100, 0, 0.72);
      const force = Math.abs(breath.flow) * (1 + breath.gust * 0.6);
      set(desk.breath.gain.gain, force * 0.2 * near, 0.25);
      set(desk.breath.filter.frequency, breath.flow > 0 ? 300 + 220 * force : 520 + 260 * force, 0.3);
      const rolling = mode === 'bed' && bed.grounded ? Math.abs(bed.speed) : 0;
      const loud = surfaceAt(at.x, at.z).loud;
      set(desk.wheels.gain.gain, smoothstep(0.5, 30, rolling) * (0.16 + loud * 0.3 * game.stir.hush));
      set(desk.wheels.filter.frequency, 110 + rolling * 11 + loud * 120);
      const rush = mode === 'thrown' ? 0.3 : mode === 'fly' ? 0.12 : smoothstep(14, 40, Math.abs(at.speed)) * 0.12 + (game.pim.gliding ? 0.1 : 0);
      set(desk.rush.gain.gain, rush, 0.2);
      set(desk.crickets.gain, smoothstep(1.5, 4, game.world.evening.position) * (0.4 + 0.6 * Math.abs(Math.sin(now * 0.4))), 0.6);
      desk.lullaby.step(game.humming, game.night.settled.size);
      set(desk.music.gain, game.humming ? 0.75 : 0.42, 0.4);
    },
  };
}
