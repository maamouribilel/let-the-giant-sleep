// What there is to do right here: the one thing the E key means at this moment, out of all that the troubles,
// the lamps, the letters, her hand and the neighbours have to offer.
export function createWithinReach(game, about) {
  const { night, bed } = game;

  function* everyOffer() {
    const t = game.tracked();
    for (const trouble of night.settled.size === 5 ? [game.troubles.sigh] : [t, ...game.troubles.five]) {
      if (!night.settled.has(trouble.id)) yield* trouble.offers();
    }
    yield* game.posts.offers();
    yield* game.ride.offers();
    if (game.mode === 'foot') {
      if (about.parked) yield { x: bed.x, z: bed.z, r: 3.6, from: 'foot', label: 'Climb onto the sail-bed', act: about.mount };
      for (const who of game.villagers.people) {
        const talk = { label: `Talk to ${who.name}`, act: () => game.say(who.name, game.villagers.nextLine(who, night)) };
        yield { x: who.x, z: who.z, r: 4.2, from: 'foot', ...(game.post.businessWith(who) ?? talk) };
      }
    }
  }

  /** { label, act }: the nearest of them, or nothing. */
  function nearest() {
    let best = null;
    if (game.mode !== 'foot' && game.mode !== 'bed') return null;
    for (const offer of everyOffer()) {
      const far = Math.hypot(offer.x - game.at.x, offer.z - game.at.z);
      if (far > offer.r) continue;
      if (offer.from !== 'any' && offer.from !== game.mode) {
        // Close, but in the wrong seat: say so, once nothing better is on offer.
        if (!best && offer.from === 'bed' && game.mode === 'foot') best = { label: `${offer.label}: bring the sail-bed (Q)`, off: true, score: 90 };
        else if (!best && offer.from === 'foot' && game.mode === 'bed' && Math.abs(bed.speed) < 3) best = { label: 'Climb off', act: () => about.dismount(), score: 90 };
        continue;
      }
      const score = far;
      if (!best || score < best.score) best = { ...offer, score };
    }
    if (!best && game.mode === 'bed' && Math.abs(bed.speed) < 1.5) best = { label: 'Climb off', act: () => about.dismount(), quiet: true };
    return best;
  }

  return { nearest };
}
