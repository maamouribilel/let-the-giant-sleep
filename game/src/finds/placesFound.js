// Forty places are worth a name, and each is found by going there. A pin of your own is taken out once you reach it.
import { PLACES } from '../world/landmarks.js';

/** Look about: is this a place you had not been to yet? */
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
