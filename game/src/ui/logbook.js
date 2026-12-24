// The warden's logbook, down the side of the map: everything there is on her besides the five troubles.
// What the lost buttons have bought for the bed, the letters in your satchel, the lamps and the places,
// each a row of small signs that fill in as the night goes on.
import { GEAR } from '../finds/lostButtons.js';
import { PLACES } from '../world/landmarks.js';
import { icon } from './icons.js';

const section = (title, have, of, body) => `<section><h2>${title}<b>${have} of ${of}</b></h2>${body}</section>`;
const sign = (name, state, title) => `<span class="${state}" title="${title}">${icon(name)}</span>`;

/** Write the logbook into `host`. `follow(letter)` is called when a letter in the satchel is picked. */
export function writeLogbook(host, game, follow) {
  const { night, post, posts, buttons, bed } = game;
  const gear = GEAR.map((g) => `<div class="${bed.gear[g.id] ? 'have' : ''}" title="${g.line}">${icon(g.id)}<span>${g.name}</span><small>${bed.gear[g.id] ? 'fitted' : `${g.at} buttons`}</small></div>`).join('');
  const letters = post.letters.map((letter) => {
    const state = night.post[letter.id] ?? 'waiting';
    return sign('letter', { waiting: '', carried: 'now', delivered: 'have' }[state], state === 'waiting' ? `${letter.sender.name} has something for the post` : `From ${letter.sender.name} to ${letter.reader.name}`);
  }).join('');
  const satchel = post.carried().map((letter) => {
    const far = Math.round(Math.hypot(letter.reader.x - game.at.x, letter.reader.z - game.at.z));
    return `<button type="button" data-letter="${letter.id}" class="${game.pin?.letter === letter.id ? 'now' : ''}">For ${letter.reader.name}<em>${far} m</em></button>`;
  }).join('');
  const lamps = posts.posts.map((p) => sign('lamp', night.lamps[p.id] ? 'have' : '', p.name)).join('');
  const places = PLACES.map((p) => `<i class="${night.found.has(p.id) ? 'have' : ''}" title="${night.found.has(p.id) ? p.name : 'Not found yet'}"></i>`).join('');

  host.innerHTML = section('Lost buttons', night.buttons.size, buttons.items.length, `<div class="gear">${gear}</div>`)
    + section('Night post', post.delivered().length, post.letters.length, `<div class="signs">${letters}</div>${satchel}`)
    + section('Bedpost lamps', Object.values(night.lamps).filter(Boolean).length, posts.posts.length, `<div class="signs">${lamps}</div>`)
    + section('Places', night.found.size, PLACES.length, `<div class="dots">${places}</div>`);
  for (const button of host.querySelectorAll('[data-letter]')) button.addEventListener('click', () => follow(post.letters.find((l) => l.id === button.dataset.letter)));
}
