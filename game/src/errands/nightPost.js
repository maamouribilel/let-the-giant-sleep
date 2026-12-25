// The night post. Everyone still awake has written to somebody on the far side of her, and nobody
// wants to cross a sleeping giant to deliver it. Take the letters in any order and carry as many as
// you like. Each one handed over ties a pennant to the sail-bed, and whoever reads it returns the
// favour: they mark on your map the lost button they have been walking past for years.
import { writeDown } from '../play/nightSoFar.js';

/** Who has written to whom. `take` is said as it goes into your satchel, `read` as it is opened. */
export const LETTERS = [
  { from: 'nan', to: 'spy', color: '#d4504a', take: 'This is for the Captain, up on the knee. You may say it is from nobody.', read: '"Your scarf is finished. It is eleven metres long, because you never told me when to stop."' },
  { from: 'spy', to: 'mitt', color: '#e3a93c', take: 'To the toes, at the double. That is an order. Please.', read: '"I can see your feet from up here. Somebody ought to cover them."' },
  { from: 'mitt', to: 'curd', color: '#2f8f95', take: 'If the writing wobbles, that is the shivering.', read: '"Send anything hot. We have been using the kettle as a pillow."' },
  { from: 'curd', to: 'pip', color: '#f4efe2', take: 'For the small one, out on her finger. It is about some boots.', read: '"You left your boots in the churn again. The cheese is asking after you."' },
  { from: 'pip', to: 'fir', color: '#5f9150', take: 'I wrote it all by myself! It has to go right up there, to the eyelashes.', read: '"Can you really hear her dreams from up there? Am I in any?"' },
  { from: 'fir', to: 'tuppence', color: '#e08a9b', take: 'Round behind her head, to the fence. Softly, please.', read: '"Last night she dreamed of sheep. One of them was wearing your hat."' },
  { from: 'tuppence', to: 'nan', color: '#7d5a9c', take: 'To Palmstead. No hurry. It has only taken me thirty years to write.', read: '"I have counted everything on this bed, and there is still only one of you."' },
];

export function createNightPost(game) {
  const { people } = game.villagers;
  const person = (id) => people.find((who) => who.id === id);
  const letters = LETTERS.map((letter) => ({ ...letter, id: letter.from, sender: person(letter.from), reader: person(letter.to) }));
  const are = (state) => letters.filter((letter) => game.night.post[letter.id] === state);

  /** The lost button nearest to whoever has just read a letter, now known to you. */
  function returnTheFavour(reader) {
    const [button] = game.buttons.items.filter((item) => !game.night.buttons.has(item.id) && !game.buttons.known(item))
      .sort((a, b) => Math.hypot(a.x - reader.x, a.z - reader.z) - Math.hypot(b.x - reader.x, b.z - reader.z));
    if (button) game.night.tips.add(button.id);
    return Boolean(button);
  }

  const post = {
    letters,
    carried: () => are('carried'),
    delivered: () => are('delivered'),

    /** Follow a letter to whoever it is for. */
    follow(letter) {
      const { reader } = letter;
      game.setPin(reader.x, reader.z, { name: reader.name, letter: letter.id, title: 'The Night Post', icon: 'letter', step: `Carry ${letter.sender.name}'s letter to ${reader.name}` });
    },

    /** What there is to do with one of the small folk besides talk: a letter to hand over, or one to take. */
    businessWith(who) {
      const arrived = post.carried().find((letter) => letter.reader === who);
      if (arrived) return { label: `Hand over ${arrived.sender.name}'s letter`, act: () => handOver(arrived) };
      const waiting = letters.find((letter) => letter.sender === who && !game.night.post[letter.id]);
      // They have something to say first; the letter is an afterthought.
      return waiting && who.told > 0 ? { label: `Take a letter for ${waiting.reader.name}`, act: () => take(waiting) } : null;
    },
  };

  function take(letter) {
    game.night.post[letter.id] = 'carried';
    letter.sender.talk = 1;
    game.sound.play('paper');
    game.say(letter.sender.name, letter.take);
    game.hud.toast(`A letter for ${letter.reader.name}: open the map to follow it`);
    game.autosave();
  }

  function handOver(letter) {
    game.night.post[letter.id] = 'delivered';
    letter.reader.talk = 1;
    if (game.pin?.letter === letter.id) game.clearPin();
    game.bed.trim();
    game.sound.play('paper');
    game.sound.play('button', { step: post.delivered().length });
    game.motes.burst(letter.reader.x, game.at.y + 2.2, letter.reader.z, letter.color, 26, 4.5);
    game.say(`${letter.reader.name} reads`, letter.read);
    const tip = returnTheFavour(letter.reader);
    writeDown(game.night, `Letter to ${letter.reader.name}`, 0, tip ? 'a button shown' : '');
    if (post.delivered().length === letters.length) game.hud.banner('The night post is in', 'Seven letters, and seven pennants flying from your bed.', 'gear');
    else game.hud.toast(`Letter ${post.delivered().length} of ${letters.length}${tip ? ': they mark a lost button on your map' : ''}`);
    game.autosave();
  }
  return post;
}
