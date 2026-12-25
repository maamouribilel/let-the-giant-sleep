// The end of the night. With all five troubles settled she gives one long sigh, and anyone waiting on
// her lips with a sheet raised goes up with it: the sail-bed flies.
import breath, { setBreath, sigh } from '../giant/herBreath.js';

const LIPS = { x: -458, z: 38 };

export function createLongSigh(game) {
  let waiting = 0;
  let aloft = 0;

  return {
    id: 'sigh',
    title: 'The Long Sigh',
    pitch: 'She is nearly asleep. One long sigh, and she is gone.',
    home: LIPS,
    icon: 'moon',

    task() {
      if (game.night.done) return { step: game.mode === 'fly' ? 'She is fast asleep. Fly wherever you like; E lands you when you are low' : 'She is fast asleep. Sail fast on a breath out and press Space to fly again', goal: null };
      return { step: waiting > 0 ? 'Hold on...' : 'Sail up to Lip Landing and raise your sheet', goal: waiting > 0 ? null : { ...LIPS, name: 'Lip Landing' } };
    },

    * offers() {
      if (game.night.done || waiting > 0 || game.night.settled.size < 5) return;
      yield { ...LIPS, r: 14, from: 'bed', label: 'Raise the sheet and wait for the sigh', act: () => {
        waiting = 0.01;
        game.hold(true);
        game.bed.heading = Math.PI / 2;
        game.sound.play('gasp');
        game.say('', 'She breathes in. And in. And in...');
      } };
    },

    step(dt) {
      if (waiting > 0) {
        waiting += dt;
        game.bed.sail = Math.min(1, waiting / 2);
        if (breath.phase !== 'in') setBreath(0.6);
        game.chase.shake = Math.max(game.chase.shake, waiting * 0.16);
        if (waiting > 3.6) {
          waiting = 0;
          aloft = 0.01;
          sigh(2.2);
          game.sound.play('longSigh');
          game.hold(false);
          game.night.done = true;
          game.takeOff();
          game.say('', '...and out.');
        }
      }
      if (aloft > 0) {
        aloft += dt;
        game.world.aurora = Math.min(1, aloft / 7);
        if (aloft > 24) {
          aloft = 0;
          game.finish();
        }
      } else if (game.night.done) game.world.aurora = 1;
    },
    save: () => ({}),
    load() {},
  };
}
