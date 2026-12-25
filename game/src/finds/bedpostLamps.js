// Four bedposts, a lamp on each, and a rope and pulley up to it. Lighting one shows everything lost in
// that quarter of the bed on the map. Getting down is up to you: the rope, or a long glide.
import { writeDown } from '../play/nightSoFar.js';

const CLIMB_SECONDS = 5.5;

export function createBedpostLamps(game) {
  const posts = game.world.bedposts.map((post) => {
    const far = Math.hypot(post.x, post.z);
    return { ...post, ropeX: post.x - (post.x / far) * 11.2, ropeZ: post.z - (post.z / far) * 11.2, top: post.ground + post.balcony + 0.4 };
  });
  let ride = null;

  const start = (post, up) => {
    ride = { post, up, t: 0 };
    game.mode = 'lift';
    game.sound.play('winch');
  };

  return {
    posts,
    * offers() {
      if (ride) return;
      for (const post of posts) {
        if (Math.hypot(post.x - game.at.x, post.z - game.at.z) > 40) continue;
        const aloft = game.at.y > post.top - 3;
        if (!aloft) yield { x: post.ropeX, z: post.ropeZ, r: 4.5, from: 'foot', label: 'Ride the pulley up to the lamp', act: () => start(post, true) };
        else if (!game.night.lamps[post.id]) {
          yield { x: post.x, z: post.z, r: 14, from: 'foot', label: 'Light the lamp', act: () => {
            game.night.lamps[post.id] = true;
            const before = game.buttons.items.filter((item) => game.buttons.known(item)).length;
            const shown = game.buttons.items.filter((item) => game.buttons.known(item)).length - before;
            writeDown(game.night, `${post.name} lit`, 0, shown ? `${shown} buttons shown` : '');
            const lit = Object.values(game.night.lamps).filter(Boolean).length;
            game.sound.play('lamp');
            game.hud.banner(post.name, `Lit, ${lit} of 4. Everything lost in this quarter is on your map.`, 'lamp');
            game.autosave();
          } };
        } else yield { x: post.ropeX, z: post.ropeZ, r: 5, from: 'foot', label: 'Slide down, or jump and hold Space', act: () => start(post, false) };
      }
    },
    step(dt) {
      if (!ride) return;
      const { post, up } = ride;
      ride.t = Math.min(1, ride.t + dt / (up ? CLIMB_SECONDS : 2.6));
      const t = ride.t * ride.t * (3 - 2 * ride.t);
      const y = up ? post.ground + (post.top - post.ground) * t : post.top + (post.ground - post.top) * t;
      game.pim.placeAt(post.ropeX, post.ropeZ, Math.atan2(-post.x, -post.z), y);
      if (ride.t >= 1) {
        const { pim } = game;
        ride = null;
        game.mode = 'foot';
        pim.grounded = true;
        if (up && !game.night.told.lamp) {
          game.night.told.lamp = true;
          game.say('', 'The whole of her, from hair to toes. Light the lamp with E.');
        }
      }
    },
  };
}
