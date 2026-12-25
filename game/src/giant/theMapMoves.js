// Wake her, and the map moves. When she has had enough her free hand lets go of the land, comes for the itch
// and stays there: what lay under it is open again, what lies under it now is shut, and the ground, the
// roads, the planner and the paper map all follow. With too few moons of sleep left she turns right over.
import { REACH_COSTS } from './noiseStirsHer.js';
import { palmOf, roadOf } from './handShutsRoads.js';

const sentence = (words) => words[0].toUpperCase() + words.slice(1);

/** `land` is the ground as it lies at this moment, `home` where everyone comes down when she turns over. */
export function createMapMoves(game, { planner, land, home }) {
  const { armUnderfoot, heightAt } = land;
  const { night, hand, stir, chase, sound, hud, pim, bed } = game;
  let reachCost = REACH_COSTS;
  /** Parts of the map still to be drawn again. */
  let remap = 0;

  /**
   * She has had enough: her free hand lets go of the land and comes for the itch. It costs her some of her
   * moons, and with too few of them left she turns right over instead.
   */
  game.reach = (cost = REACH_COSTS, rest = undefined) => {
    if (night.moons < cost) {
      turnOver();
      return;
    }
    if (!hand.reach(rest)) return;
    night.wakings += 1;
    night.moons -= cost;
    reachCost = cost;
    chase.shake = 1;
    planner.keepFromUnder(hand.lies);
    if (game.nav.goal) game.nav.plan(game.at.x, game.at.z);
    sound.play('reach');
    // What the wardens say at such a moment.
    hud.headline(6);
    if (hand.carries(pim) || (game.mode === 'bed' && hand.carries(bed))) {
      game.carriedAs = game.mode;
      game.mode = 'carried';
      if (!night.told.carried) {
        night.told.carried = true;
        game.say('', 'You are on the back of her hand, and it is taking you with it. Hold on!');
      }
    } else {
      const [x, z] = palmOf(hand.going);
      chase.glance({ x, y: heightAt(x, z) + 60, z }, 5);
    }
    if (game.mode !== 'carried' && !night.told.reach) {
      night.told.reach = true;
      game.say('', `She itches ${hand.going.itches}! Her hand will come down where the red one is, and stay there.`);
    }
  };

  /** No moons left: she turns right over, and everything that was on her starts again from Palmstead. */
  function turnOver() {
    night.turns += 1;
    game.writeDown('She turned right over', 2 - night.moons);
    night.moons = 2;
    stir.level = 12;
    chase.shake = 2;
    sound.play('reach');
    sound.play('handFalls');
    for (const t of game.troubles.five) t.shaken?.(9);
    bed.placeAt(home.x, home.z, home.heading);
    if (game.mode === 'bed') game.mode = 'foot';
    pim.y = Math.max(pim.y, heightAt(pim.x, pim.z));
    game.throwTo(home.x + 8, home.z - 9, 5.4, 150);
    hud.banner('She turned right over', 'Too few moons left. Everyone on her is back at Palmstead.', 'warning');
  }

  /** Down it comes. Whatever was on the ground there is somewhere else now, and so are the roads. */
  function handLands() {
    chase.shake = 1.5;
    stir.level = 6;
    hand.landedAt = night.seconds;
    sound.play('handFalls');
    const [px, pz] = [hand.rest.wrist[0], hand.rest.wrist[1]];
    for (const [dx, dz] of [[0, 0], [40, 24], [-30, 30], [46, -26], [90, 0]]) game.motes.burst(px + dx, heightAt(px + dx, pz + dz) + 2, pz + dz, '#fff1dc', 26, 13);
    const near = Math.hypot(px - game.at.x, pz - game.at.z) < 170;
    for (const t of game.troubles.five) t.shaken?.(game.mode === 'carried' ? 0.6 : near ? 1 : 0.3);
    game.writeDown(`${roadOf(hand.rest)} shut`, -reachCost, hand.left === hand.rest ? '' : `${roadOf(hand.left)} open`);
    if (game.mode === 'carried') {
      game.mode = game.carriedAs;
      const mine = game.carriedAs === 'bed' ? bed : pim;
      mine.placeAt(mine.x, mine.z, mine.heading);
      game.ride.landed();
    } else if ((game.mode === 'foot' || game.mode === 'bed') && armUnderfoot(game.at.x, game.at.z) > 3) {
      const [x, z] = hand.clearOf(game.at.x, game.at.z);
      const riding = game.mode === 'bed';
      game.throwTo(x, z, 1.7, 24);
      if (riding) bed.placeAt(x + 5, z + 5, bed.heading);
      game.say('', 'Her hand came down right on top of you, and flicked you off again.');
    } else if (game.mode === 'bed') {
      bed.vy = 9;
      bed.grounded = false;
    } else if (game.mode === 'foot') {
      pim.vy = 7;
      pim.grounded = false;
    }
    if (!hand.carries(bed) && game.mode !== 'bed' && armUnderfoot(bed.x, bed.z) > 3) bed.placeAt(...hand.clearOf(bed.x, bed.z), bed.heading);
    else if (hand.carries(bed) && game.mode !== 'bed') bed.placeAt(bed.x, bed.z, bed.heading);
    hand.riders = [];
    remap = 3;
  }

  /** The map after her: roads, planner and paper, one a frame, so that nobody sees the ink dry. */
  function redrawMap() {
    remap -= 1;
    if (remap === 2) {
      planner.keepFromUnder(null);
      for (const box of hand.changed) planner.preparePlanner(box);
    }
    else if (remap === 1) {
      if (game.nav.goal) game.nav.plan(game.at.x, game.at.z);
      hud.banner('The map has moved', `Her hand lies ${hand.rest.on} now. ${sentence(hand.rest.shuts)} is shut, ${hand.left.shuts} is open.`, 'hand');
    } else {
      game.onMapMoved(hand.changed);
      hand.changed = [];
      game.autosave();
    }
  }

  /** The warden's bell. On the back of her hand it asks for a ride; anywhere else she itches where you are looking. */
  function ringBell() {
    if (hand.going || (game.mode !== 'foot' && game.mode !== 'bed')) return;
    if (game.ride.aboard()) {
      game.ride.ring();
      return;
    }
    hand.itch.x = game.at.x + Math.sin(chase.yaw) * 130;
    hand.itch.z = game.at.z + Math.cos(chase.yaw) * 130;
    stir.jolt(36);
    sound.play('bell');
    game.motes.burst(game.at.x, game.at.y + 2.4, game.at.z, '#ffd27a', 12, 5);
  }

  return {
    lands: handLands,
    ringBell,
    step() {
      if (remap > 0) redrawMap();
    },
  };
}
