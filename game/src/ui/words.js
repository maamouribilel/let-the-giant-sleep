// Words that come and go: what somebody says, a hint about the keys, a line about something found, a
// banner for the moments that matter, and the name of the night as it begins.
const $ = (id) => document.getElementById(id);

const HINTS = {
  move: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk, mouse to look around.<br>Your bed is just there. Press <kbd>E</kbd> beside it to climb on.',
  pedal: 'Hold <kbd>W</kbd> to pedal, <kbd>A</kbd> <kbd>D</kbd> to steer, <kbd>S</kbd> to brake.<br>Follow the stitches of light.',
  sail: 'Her breath is behind you!<br>Hold <kbd>Space</kbd> to raise the sheet and let it carry you.',
  fly: 'She has sighed, and you are flying!<br><kbd>W</kbd> up, <kbd>S</kbd> down, <kbd>A</kbd> <kbd>D</kbd> to turn, <kbd>Space</kbd> to hurry.',
  routes: 'Teal keeps to soft ground. Amber cuts across bare skin.<br>Lilac goes over the top, on the back of her hand.<br><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> to choose, <kbd>M</kbd> for the map.',
};

export function createWords() {
  let spokenFor = 0;
  let hintFor = 0;
  let bannerFor = 0;
  let headlineFor = 0;
  const queue = [];
  /** The name of the night has its moment first: a place you have just found can wait for it. */
  const waits = (kind) => kind === 'place' && headlineFor > 0;

  const words = {
    /** Whether a banner is up: names in the world keep out of its way. */
    get loud() { return bannerFor > 0; },
    say(who, line) {
      $('spoken').hidden = false;
      $('spoken').querySelector('strong').textContent = who;
      $('spoken').querySelector('span').textContent = line;
      spokenFor = 2.6 + line.length * 0.055;
    },
    /** One of the hints above, or nothing to take the last one back. */
    hint(name) {
      $('hint').hidden = !name;
      if (!name) return;
      $('hint').innerHTML = HINTS[name];
      hintFor = 7.5;
    },
    toast(text) {
      const el = document.createElement('div');
      el.textContent = text;
      $('toasts').append(el);
      setTimeout(() => el.remove(), 2600);
    },
    banner(title, line, kind = '') {
      if ((bannerFor > 0.8 || waits(kind)) && kind !== 'warning') queue.push([title, line, kind]);
      else words.raise(title, line, kind);
    },
    raise(title, line, kind) {
      const el = $('banner');
      el.hidden = true;
      el.className = kind;
      el.querySelector('h1').textContent = title;
      el.querySelector('p').textContent = line;
      void el.offsetWidth;
      el.hidden = false;
      $('hint').hidden = true;
      hintFor = 0;
      headlineFor = Math.min(headlineFor, 0.01);
      bannerFor = kind === 'place' ? 3 : 4.6;
    },
    /** The name of the night, in the sky, for as long as the first look takes. */
    headline(seconds) {
      headlineFor = seconds;
      $('headline').hidden = false;
    },
    step(dt) {
      spokenFor -= dt;
      if (spokenFor <= 0) $('spoken').hidden = true;
      hintFor -= dt;
      if (hintFor <= 0) $('hint').hidden = true;
      if (headlineFor > 0) {
        headlineFor -= dt;
        $('headline').classList.toggle('leaving', headlineFor < 0.8);
        if (headlineFor <= 0) $('headline').hidden = true;
      }
      bannerFor -= dt;
      if (bannerFor <= 0) {
        $('banner').hidden = true;
        if (queue.length > 0 && !waits(queue[0][2])) words.raise(...queue.shift());
      }
    },
  };
  return words;
}
