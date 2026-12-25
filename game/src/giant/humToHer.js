// Face to face. With somebody aboard, she stops her hand right before her own face for one long breath. Hum to her
// then: as long as you hum, a moon fills. Let go just as it is full, and she gives back one of the moons the ride
// has cost her. Too soon or too late, and she only sniffs.
import { FACE_TO_FACE } from './handShutsRoads.js';
import { MOONS } from './noiseStirsHer.js';

/** Seconds of humming that fill the moon, how near to full is near enough, and how far over it can run. */
const FILLS = 2.3;
const NEAR_ENOUGH = 0.12;
const OVERFULL = 1.32;
/** How long she waits for you to begin, and how long she lies there once it is over. */
const PATIENCE = 3.2;
const AFTER = 1.3;

export function createHumToHer(game) {
  const { hand, night, stir, sound, chase } = game;
  const tune = {
    /** null while there is nothing to hum for; then 'waits', 'hums', and in the end 'hushed', 'soon', 'late' or 'none'. */
    state: null,
    /** How full the moon is: 1 is full. */
    full: 0,
  };
  let since = 0;

  /** What came of it. */
  function end(state) {
    tune.state = state;
    since = 0;
    if (state === 'none') return;
    if (state !== 'hushed') {
      chase.shake = Math.max(chase.shake, 0.5);
      sound.play('mumble');
      return;
    }
    night.moons = Math.min(MOONS, night.moons + 1);
    night.hushes += 1;
    stir.level = 0;
    game.writeDown('Hummed to her face', 1);
    sound.play('settled', { step: 2 });
    const { x, y, z } = game.at;
    for (const up of [2, 5, 9]) game.motes.burst(x, y + up, z, '#ffd27a', 12, 6, 1);
  }

  const by = {
    waits() {
      if (game.humming) tune.state = 'hums';
      else if (since > PATIENCE) end('none');
    },
    hums(dt) {
      tune.full += dt / FILLS;
      if (tune.full > OVERFULL) end('late');
      else if (!game.humming) end(Math.abs(tune.full - 1) <= NEAR_ENOUGH ? 'hushed' : tune.full < 1 ? 'soon' : 'late');
    },
  };

  /** One step of it. While it lasts, her hand waits where it is. */
  tune.step = (dt) => {
    if (!hand.going || game.mode !== 'carried') {
      tune.state = null;
      return;
    }
    if (tune.state === null && hand.time >= FACE_TO_FACE) {
      Object.assign(tune, { state: 'waits', full: 0 });
      since = 0;
    }
    since += dt;
    by[tune.state]?.(dt);
    hand.waits = tune.state === 'waits' || tune.state === 'hums' || (tune.state !== null && tune.state !== 'none' && since < AFTER);
  };
  return tune;
}
