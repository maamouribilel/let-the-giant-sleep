// What there is to do tonight, and how much of it is done, counted in four small signs: troubles, letters,
// buttons, places. The same line stands under the hoop map and on the big one.
import { PLACES } from '../world/landmarks.js';
import { icon } from './icons.js';

export function tallyOf(game) {
  const { night, post, buttons } = game;
  const counts = [['moon', night.settled.size, 5, 'troubles'], ['letter', post.delivered().length, post.letters.length, 'letters'], ['button', night.buttons.size, buttons.items.length, 'buttons'], ['flag', night.found.size, PLACES.length, 'places']];
  return counts.map(([sign, have, of, name]) => `<span>${icon(sign)}${have}/${of} <small>${name}</small></span>`).join('');
}
