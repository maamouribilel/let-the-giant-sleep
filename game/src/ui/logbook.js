// The warden's logbook, a page that slides over the map: the five troubles, and everything else there is
// on her. What the lost buttons have bought for the bed, the letters in your satchel, the lamps and the
// places, each a row of small signs that fill in as the night goes on.
import { GEAR } from '../finds/lostButtons.js';
import { PLACES } from '../world/landmarks.js';
import { icon } from './icons.js';

const section = (title, have, of, body) => `<section><h2>${title}<b>${have} of ${of}</b></h2>${body}</section>`;
const sign = (name, state, title) => `<span class="${state}" title="${title}">${icon(name)}</span>`;

/** Write the logbook into `host`. `track(trouble)` and `follow(letter)` are called when one is picked. */
export function writeLogbook(host, game, { track, follow }) {
  const { night, post, posts, buttons, bed, troubles } = game;
  const tracked = game.tracked();
  const list = troubles.five.map((t) => {
    const settled = night.settled.has(t.id);
    return `<button type="button" data-trouble="${t.id}" class="${settled ? 'settled' : t === tracked && !game.pin ? 'now' : ''}" ${settled ? 'disabled' : ''}>${icon(t.icon)}<span>${t.title}<em>${settled ? 'Settled' : t.pitch}</em></span></button>`;
  }).join('');
  const gear = GEAR.map((g) => `<div class="${bed.gear[g.id] ? 'have' : ''}" title="${g.line}">${icon(g.id)}<span>${g.name}</span>${bed.gear[g.id] ? '' : `<small>${g.at} buttons</small>`}</div>`).join('');
  const waiting = post.waiting();
  const letters = post.letters.map((letter) => {
    const state = night.post[letter.id] ?? (waiting.includes(letter) ? 'waiting' : 'unwritten');
    const about = { waiting: `${letter.sender.name} has something for the post`, unwritten: 'Nobody has written this one yet' };
    return sign('letter', { waiting: '', unwritten: 'faint', carried: 'now', delivered: 'have' }[state], about[state] ?? `From ${letter.sender.name} to ${letter.reader.name}`);
  }).join('');
  const satchel = post.carried().map((letter) => {
    const far = Math.round(Math.hypot(letter.reader.x - game.at.x, letter.reader.z - game.at.z));
    return `<button type="button" data-letter="${letter.id}" class="${game.pin?.letter === letter.id ? 'now' : ''}">For ${letter.reader.name}<em>${far} m</em></button>`;
  }).join('');
  const lamps = posts.posts.map((p) => sign('lamp', night.lamps[p.id] ? 'have' : '', p.name)).join('');
  const places = PLACES.map((p) => `<i class="${night.found.has(p.id) ? 'have' : ''}" title="${night.found.has(p.id) ? p.name : night.seen.has(p.id) ? `${p.name}: seen from afar` : 'Not found yet'}"></i>`).join('');

  host.innerHTML = section('Troubles', night.settled.size, troubles.five.length, `<div class="troubles">${list}</div>`)
    + section('Lost buttons', night.buttons.size, buttons.items.length, `<div class="gear">${gear}</div>`)
    + section('Night post', post.delivered().length, post.letters.length, `<div class="signs">${letters}</div>${satchel}`)
    + section('Bedpost lamps', Object.values(night.lamps).filter(Boolean).length, posts.posts.length, `<div class="signs">${lamps}</div>`)
    + section('Places', night.found.size, PLACES.length, `<div class="dots">${places}</div>`);
  for (const button of host.querySelectorAll('[data-letter]')) button.addEventListener('click', () => follow(post.letters.find((l) => l.id === button.dataset.letter)));
  for (const button of host.querySelectorAll('[data-trouble]')) button.addEventListener('click', () => track(troubles.byId[button.dataset.trouble]));
}
