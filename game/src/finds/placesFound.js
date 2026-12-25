// Forty places are worth a name, and each is found by going there. And all that is still to be found on her,
// letters, buttons, lamps and places, for the ways to be told apart by.
import { PLACES } from '../world/landmarks.js';

/** Look about: is this a place you had not found yet? */
export function findPlaces(game) {
  const { night, hud, sound } = game;
  for (const place of PLACES) {
    if (night.found.has(place.id) || Math.hypot(place.x - game.at.x, place.z - game.at.z) > place.r) continue;
    if (game.mode === 'thrown') continue;
    night.found.add(place.id);
    hud.place(place, night.found.size, PLACES.length);
    sound.play('place');
  }
  // A letter's pin stays put until the letter has changed hands.
  if (game.pin && !game.pin.letter && Math.hypot(game.pin.x - game.at.x, game.pin.z - game.at.z) < 9) {
    game.clearPin();
    hud.toast('You have reached your pin', 'pin');
  }
}

/** Everything there is left to find, as { x, z, kind }. */
export function stillToFind({ night, post, buttons, posts }) {
  const as = (kind) => ({ x, z }) => ({ x, z, kind });
  const letters = [...post.waiting().map((letter) => letter.sender), ...post.carried().map((letter) => letter.reader)];
  return [
    ...letters.map(as('letter')),
    ...buttons.items.filter((item) => !night.buttons.has(item.id)).map(as('button')),
    ...posts.posts.filter((lamp) => !night.lamps[lamp.id]).map(as('lamp')),
    ...PLACES.filter((place) => !night.found.has(place.id)).map(as('place')),
  ];
}
