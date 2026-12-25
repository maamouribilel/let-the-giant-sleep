// Where the bed ends there are only clouds. They are soft: they catch you, and put you back.
import { BED } from '../giant/anatomy.js';
import { roundedBoxDistance, smoothstep } from '../util/math.js';

export function createEdge(game) {
  const { chase, sound, pim, bed } = game;
  let falling = 0;
  return {
    get over() { return falling > 0; },
    /** How much of the picture is left meanwhile, 0 to 1. */
    get fade() { return falling > 0 ? 1 - smoothstep(0.25, 0.65, falling) + smoothstep(0.85, 1.45, falling) : 1; },
    step(dt) {
      const outside = roundedBoxDistance(game.at.x, game.at.z, BED.halfX, BED.halfZ, BED.corner);
      if ((game.mode === 'foot' || game.mode === 'bed') && outside > 0 && game.at.y < -14 && falling === 0) {
        falling = 0.01;
        sound.play('fall');
      }
      if (falling > 0) {
        falling += dt;
        if (falling > 0.7 && falling - dt <= 0.7) {
          const back = Math.min(1, (Math.hypot(game.at.x, game.at.z) - outside - 46) / Math.hypot(game.at.x, game.at.z));
          const x = game.at.x * back;
          const z = game.at.z * back;
          const home = Math.atan2(-x, -z);
          if (game.mode === 'bed') bed.placeAt(x, z, home);
          else pim.placeAt(x, z, home);
          chase.cut(home);
          game.say('', 'The clouds catch you, and put you back.');
        }
        if (falling > 1.5) falling = 0;
      }
    },
  };
}
