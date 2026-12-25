// The night post. Everyone still awake has written to somebody on the far side of her, and nobody
// wants to cross a sleeping giant to deliver it. Take the letters in any order and carry as many as
// you like. Whoever reads one writes an answer. Each letter handed over ties a pennant to the sail-bed, and
// its reader returns the favour: they mark on your map two lost buttons they have been walking past for years.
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
  // The answers: each can be fetched once the letter it answers has been read.
  { from: 'spy', to: 'nan', answers: 'nan', color: '#e8745a', take: 'An answer, for Palmstead. You may say I am not wearing it. I am wearing it.', read: '"Eleven metres is exactly right. It goes round the knee twice, and then round me."' },
  { from: 'mitt', to: 'spy', answers: 'spy', color: '#f0c05a', take: 'Back up to the knee with this. Stand well clear when it is opened.', read: '"Those are not our feet, Captain. They are hers. We are sitting on them."' },
  { from: 'curd', to: 'mitt', answers: 'mitt', color: '#55b5ae', take: 'To the toes again. Keep it level, there is gravy on it.', read: '"There is soup in the green churn. Do not sleep on that one."' },
  { from: 'pip', to: 'curd', answers: 'curd', color: '#fff8e6', take: 'I did the stamp myself. It is a potato!', read: '"Tell the cheese I am on an adventure. Do not tell it where the boots are."' },
  { from: 'fir', to: 'pip', answers: 'pip', color: '#86b56a', take: 'For the small one on the finger. It ought to be read before bed.', read: '"You are in nearly all of them. You are generally up a ladder."' },
  { from: 'tuppence', to: 'fir', answers: 'fir', color: '#f0a8b6', take: 'Back up to the lashes. Do not shake it, there is a sheep in there. A drawing of one.', read: '"Kindly ask that sheep for my hat. It knows who it is."' },
  { from: 'nan', to: 'tuppence', answers: 'tuppence', color: '#a583c4', take: 'Straight round to the fence with this. I have waited long enough.', read: '"Thirty years, you old goose, and you still cannot count to two."' },
];
/** What people call them: "Pip, up past bedtime" is only ever Pip. */
const called = (who) => who.name.split(',')[0];
/** How many lost buttons a reader has been walking past. */
const FAVOUR = 2;

export function createNightPost(game) {
  const { people } = game.villagers;
  const person = (id) => people.find((who) => who.id === id);
  const letters = LETTERS.map((letter) => ({ ...letter, id: letter.answers ? `to-${letter.answers}` : letter.from, sender: person(letter.from), reader: person(letter.to) }));
  const are = (state) => letters.filter((letter) => game.night.post[letter.id] === state);

  /** The lost buttons nearest to whoever has just read a letter, now known to you. Returns how many. */
  function returnTheFavour(reader) {
    const near = game.buttons.items.filter((item) => !game.night.buttons.has(item.id) && !game.buttons.known(item))
      .sort((a, b) => Math.hypot(a.x - reader.x, a.z - reader.z) - Math.hypot(b.x - reader.x, b.z - reader.z)).slice(0, FAVOUR);
    for (const button of near) game.night.tips.add(button.id);
    return near.length;
  }

  const post = {
    letters,
    carried: () => are('carried'),
    delivered: () => are('delivered'),
    /** Written, and still with whoever wrote it. */
    waiting: () => letters.filter((letter) => !game.night.post[letter.id] && (!letter.answers || game.night.post[letter.answers] === 'delivered')),

    /** Follow a letter to whoever it is for. */
    follow(letter) {
      const { reader } = letter;
      game.setPin(reader.x, reader.z, { name: reader.name, letter: letter.id, title: 'The Night Post', icon: 'letter', step: `Carry ${called(letter.sender)}'s letter to ${called(reader)}` });
    },

    /** What there is to do with one of the small folk besides talk: a letter to hand over, or one to take. */
    businessWith(who) {
      const arrived = post.carried().find((letter) => letter.reader === who);
      if (arrived) return { label: `Hand over ${called(arrived.sender)}'s letter`, act: () => handOver(arrived) };
      const waiting = post.waiting().find((letter) => letter.sender === who);
      // They have something to say first; the letter is an afterthought.
      return waiting && who.told > 0 ? { label: `Take a letter for ${called(waiting.reader)}`, act: () => take(waiting) } : null;
    },
  };

  function take(letter) {
    game.night.post[letter.id] = 'carried';
    letter.sender.talk = 1;
    game.sound.play('paper');
    game.say(letter.sender.name, letter.take);
    game.hud.toast(`A letter for ${called(letter.reader)}: open the map to follow it`);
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
    game.say(`${called(letter.reader)} reads`, letter.read);
    const tip = returnTheFavour(letter.reader);
    writeDown(game.night, `Letter to ${called(letter.reader)}`, 0, tip ? `${tip} button${tip > 1 ? 's' : ''} shown` : '');
    if (post.delivered().length === letters.length) game.hud.banner('The night post is in', 'Fourteen letters, and fourteen pennants flying from your bed.', 'gear');
    else game.hud.toast(`Letter ${post.delivered().length} of ${letters.length}${tip ? `: they mark ${tip > 1 ? 'two lost buttons' : 'a lost button'} on your map` : ''}`);
    game.autosave();
  }
  return post;
}
