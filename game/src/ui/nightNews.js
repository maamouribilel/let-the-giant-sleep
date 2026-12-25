// The latest news of the night, beside her sleep and for as long as it is news: which road is shut, which is
// open, what was settled, and what it did to her moons.
import { lastLines } from '../play/nightSoFar.js';

const LINES = 2;
const STAYS = 45;

export function createNightNews(list) {
  let said = '';
  return {
    step({ night }) {
      const now = lastLines(night, LINES, STAYS);
      if (now === said) return;
      said = now;
      list.innerHTML = now;
    },
  };
}
