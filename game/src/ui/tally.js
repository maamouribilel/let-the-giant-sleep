// What there is to do tonight, and how much of it is done, counted in six small signs: troubles, letters, buttons,
// places, lamps and gear for the bed. They stand under the little map and at the head of the big one.
import { GEAR } from '../finds/lostButtons.js';
import { PLACES } from '../world/landmarks.js';
import { icon } from './icons.js';

export function tallyOf(game) {
  const { night, post, buttons, posts, bed } = game;
  const counts = [['moon', night.settled.size, 5, 'troubles'], ['letter', post.delivered().length, post.letters.length, 'letters'], ['button', night.buttons.size, buttons.items.length, 'buttons'], ['flag', night.found.size, PLACES.length, 'places'], ['lamp', posts.posts.filter((p) => night.lamps[p.id]).length, posts.posts.length, 'lamps'], ['springs', GEAR.filter((g) => bed.gear[g.id]).length, GEAR.length, 'gear']];
  return counts.map(([sign, have, of, name]) => `<span>${icon(sign)}${have}/${of} <small>${name}</small></span>`).join('');
}
