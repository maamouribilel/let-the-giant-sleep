// The latest news of the night, at the foot of the glass for a little while: which road is shut, which is
// open, what was settled, and what it did to her sleep.
import { lastLines } from '../play/nightSoFar.js';

const LINES = 1;
const STAYS = 12;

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
