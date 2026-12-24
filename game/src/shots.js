// The four pictures the game is shown by, each a real moment of play set up from ?shot=<name>:
// the same world, the same interface, at a fixed spot, breath and hour. tools/capture.mjs takes them.
import { setBreath } from './giant/breath.js';

const found = (...ids) => new Set(ids);

export const SCENES = {
  cover: {
    night: () => ({ tracked: 'tickle', settled: new Set(['milk']), found: found('palmstead', 'dairy', 'lips', 'nose', 'kneecap', 'tarn', 'heartbeat'), buttons: new Set([0, 1, 2, 3, 4]), told: { mount: true, pedal: true, sail: true, routes: true } }),
    pose({ game, chase }) {
      setBreath(0.62);
      game.bed.placeAt(120, 40, -1.6);
      game.mode = 'bed';
      chase.cut(-1.7, 0.24);
      return 60;
    },
  },
};
