// Every way of getting about: on foot, on the bed, thrown through the air, in one leap, on the back of her
// hand, up a pulley, or flying. One of them holds at a time, and each moves you by its own rules.
import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { heightAt, surfaceAt } from '../world/land.js';
import { floorAt } from '../world/landmarks.js';

export function createGettingAbout(game) {
  const { input, chase, sound, hud, night, pim, bed, stir, hand } = game;
  /** Under way through the air, in a leap, and the bed coming down after a whistle: or nothing. */
  let flight = null;
  let leap = null;
  let floatDown = null;
  const move = { x: 0, z: 0 };
  const seat = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), motion: { x: 0, z: 0 }, sail: 0, lean: 0, roll: 0, look: 0 };

  /** Send Pim through the air to a spot, over `seconds`, `peak` metres up. */
  game.throwTo = (x, z, seconds, peak) => {
    flight = { ax: pim.x, ay: pim.y, az: pim.z, bx: x, bz: z, t: 0, seconds, peak };
    if (game.mode === 'bed') dismount(true);
    game.mode = 'thrown';
    pim.grounded = false;
    pim.airTime = 1;
    chase.yaw = Math.atan2(x - pim.x, z - pim.z);
    chase.pitch = 0.3;
  };

  /** A leap of a second or two, on foot or with the bed, up onto something or down off it. `bedToo`: it hops along behind. */
  game.leapTo = (x, z, bedToo = false) => {
    const mine = game.mode === 'bed' ? bed : pim;
    const far = Math.hypot(x - mine.x, z - mine.z);
    leap = { mine, bedToo: bedToo && mine === pim, back: game.mode, ax: mine.x, ay: mine.y, az: mine.z, bx: x, bz: z, t: 0, seconds: 0.7 + far / 90, peak: 5 + far * 0.12 };
    game.mode = 'leap';
    sound.play('boing');
  };

  game.takeOff = () => {
    game.mode = 'fly';
    bed.flying = true;
    bed.vy = 20;
    bed.speed = Math.max(bed.speed, 24);
    if (!night.told.fly) {
      night.told.fly = true;
      hud.hint('fly');
    }
  };
  /** If the bed is still coming down out of the sky, let it be down. */
  game.settleBed = () => {
    if (!floatDown) return;
    floatDown = null;
    bed.placeAt(bed.x, bed.z, bed.heading);
  };

  function mount() {
    game.mode = 'bed';
    pim.vx = 0;
    pim.vz = 0;
    sound.play('creak');
    chase.idle = 9;
  }
  function dismount(silent = false) {
    const side = [Math.cos(bed.heading), -Math.sin(bed.heading)];
    pim.placeAt(bed.x + side[0] * 2.2, bed.z + side[1] * 2.2, bed.heading);
    game.mode = 'foot';
    if (!silent) sound.play('creak');
  }

  /** Whistle: the bed comes down out of the sky on its sheet, beside you. */
  function whistle(unasked = false) {
    if (game.mode !== 'foot') return;
    if (!unasked) sound.play('whistle');
    if (Math.hypot(bed.x - pim.x, bed.z - pim.z) < 9 || pim.y > heightAt(pim.x, pim.z) + 20) return;
    let best = null;
    for (let i = 0; i < 12; i += 1) {
      const a = chase.yaw + 0.5 + i * 0.52;
      const x = pim.x + Math.sin(a) * 6;
      const z = pim.z + Math.cos(a) * 6;
      const rough = Math.abs(heightAt(x + 2, z) - heightAt(x - 2, z)) + Math.abs(heightAt(x, z + 2) - heightAt(x, z - 2)) + i * 0.1;
      if (!best || rough < best.rough) best = { x, z, rough };
    }
    bed.placeAt(best.x, best.z, chase.yaw);
    bed.y = heightAt(best.x, best.z) + 34;
    bed.grounded = false;
    floatDown = { t: 0 };
  }

  /** One for each `game.mode`. `side` and `ahead` are what the keys ask for, -1 to 1. */
  const by = {
    foot(dt, side, ahead) {
      const fx = Math.sin(chase.yaw);
      const fz = Math.cos(chase.yaw);
      const long = Math.hypot(ahead, side) || 1;
      move.x = (fx * ahead - fz * side) / long;
      move.z = (fz * ahead + fx * side) / long;
      const tiptoe = input.held('soft');
      const events = pim.walk(dt, move, { tiptoe, jump: !game.held && input.take('jump'), hum: game.humming, glide: input.held('sail') });
      const surface = surfaceAt(pim.x, pim.z);
      if (events.step) sound.play('step', { surface: surface.name, soft: tiptoe });
      if (events.landed > 9) {
        sound.play('thud');
        stir.jolt(surface.loud * events.landed * 0.45);
        chase.shake = Math.max(chase.shake, clamp(events.landed / 50, 0, 0.6));
      }
      if (events.bounced) sound.play('boing');
      if (pim.gliding && !night.told.seed) {
        night.told.seed = true;
        hud.banner('A dandelion seed', 'It makes no noise, and from up here you see what is lost.', 'lamp');
      }
      const speed = Math.hypot(pim.vx, pim.vz);
      night.metres += speed * dt;
      Object.assign(game.at, { x: pim.x, y: pim.y, z: pim.z, heading: pim.heading, speed });
      if (!floatDown) bed.rest(dt);
    },
    bed(dt, side, ahead) {
      const events = bed.roll(dt, { throttle: ahead, steer: side, sail: !game.held && input.held('sail'), hop: input.take('hop') });
      for (const t of game.troubles.five) t.bump?.(events);
      if (events.crashed) {
        sound.play('crash');
        chase.shake = Math.max(chase.shake, clamp(events.crashed / 26, 0.2, 0.9));
        stir.jolt(surfaceAt(bed.x, bed.z).loud * 9);
      }
      if (events.landed > 3) {
        sound.play('thud');
        chase.shake = Math.max(chase.shake, clamp(events.landed / 30, 0, 0.8));
        stir.jolt(surfaceAt(bed.x, bed.z).loud * events.landed * 0.9);
      }
      if (events.hopped) sound.play('boing');
      night.metres += Math.abs(bed.speed) * dt;
      Object.assign(game.at, { x: bed.x, y: bed.y, z: bed.z, heading: bed.heading, speed: bed.speed });
    },
    fly(dt, side, ahead) {
      bed.fly(dt, { steer: side, lift: ahead, sail: input.held('sail') });
      night.metres += bed.speed * dt;
      Object.assign(game.at, { x: bed.x, y: bed.y, z: bed.z, heading: bed.heading, speed: bed.speed });
      if (bed.y < heightAt(bed.x, bed.z) + 7 && input.take('use')) {
        game.mode = 'bed';
        bed.flying = false;
      }
    },
    thrown(dt) {
      if (!flight) return;
      flight.t = Math.min(1, flight.t + dt / flight.seconds);
      const { t } = flight;
      const ground = heightAt(flight.bx, flight.bz);
      const x = lerp(flight.ax, flight.bx, t);
      const z = lerp(flight.az, flight.bz, t);
      const y = lerp(flight.ay, ground, t) + 4 * flight.peak * t * (1 - t);
      Object.assign(pim, { vx: (x - pim.x) / dt, vz: (z - pim.z) / dt, x, z, y: Math.max(y, heightAt(x, z) + 0.2), heading: Math.atan2(flight.bx - flight.ax, flight.bz - flight.az), airTime: 1 + t });
      Object.assign(game.at, { x, y: pim.y, z, heading: pim.heading, speed: 20 });
      if (t >= 1) {
        flight = null;
        game.mode = 'foot';
        pim.vy = 6;
        pim.vx *= 0.3;
        pim.vz *= 0.3;
        pim.grounded = false;
        chase.shake = 0.7;
        sound.play('boing');
        game.motes.burst(x, ground + 1, z, '#ffffff', 40, 6);
        if (!night.told.whistle) {
          night.told.whistle = true;
          game.say('', 'Soft landing. Your bed is miles off: whistle for it with Q.');
        }
      }
    },
    leap(dt) {
      const { mine, back, ax, ay, az, bx, bz, seconds, peak } = leap;
      leap.t = Math.min(1, leap.t + dt / seconds);
      const { t } = leap;
      const x = lerp(ax, bx, t);
      const z = lerp(az, bz, t);
      const y = Math.max(lerp(ay, heightAt(bx, bz), t) + 4 * peak * t * (1 - t), heightAt(x, z) + 0.2);
      Object.assign(mine, { x, y, z, heading: Math.atan2(bx - ax, bz - az), grounded: false });
      if (mine === pim) Object.assign(pim, { vx: (bx - ax) / seconds, vz: (bz - az) / seconds, airTime: 0.4 + t });
      Object.assign(game.at, { x, y, z, heading: mine.heading, speed: 0 });
      if (t >= 1) {
        game.mode = back;
        mine.placeAt(bx, bz, mine.heading);
        chase.shake = Math.max(chase.shake, 0.35);
        sound.play('thud');
        game.motes.burst(bx, y, bz, '#fff1dc', 12, 4);
        if (leap.bedToo) whistle(true);
        leap = null;
      }
    },
    carried() {
      const mine = game.carriedAs === 'bed' ? bed : pim;
      mine.speed = 0;
      pim.humming = game.humming;
      // The sheet goes up for the trip, so that everybody can see who is coming.
      bed.sail = hand.carries(bed) ? 1 : bed.sail;
      bed.fill = 0.7;
      pim.vx = 0;
      pim.vz = 0;
      pim.grounded = true;
      Object.assign(game.at, { x: mine.x, y: mine.y, z: mine.z, heading: mine.heading, speed: 0 });
    },
    lift() {
      Object.assign(game.at, { x: pim.x, y: pim.y, z: pim.z, heading: pim.heading, speed: 0 });
    },
  };

  function sinkBed(dt) {
    floatDown.t += dt;
    bed.sail = 1;
    bed.fill = 0.6;
    bed.y = Math.max(floorAt(bed.x, bed.z, -1e4), bed.y - 15 * dt);
    bed.speed = 0;
    bed.model.root.position.set(bed.x, bed.y, bed.z);
    if (bed.y <= floorAt(bed.x, bed.z, -1e4) + 0.05) {
      floatDown = null;
      bed.placeAt(bed.x, bed.z, bed.heading);
      sound.play('thud', { x: bed.x, z: bed.z });
    }
  }

  const onTheBed = () => game.mode === 'bed' || game.mode === 'fly' || (game.mode === 'carried' && game.carriedAs === 'bed') || (game.mode === 'leap' && leap.back === 'bed');

  return {
    mount,
    dismount,
    whistle,
    /** Whether the bed stands on the ground, and is not still on its way down out of the sky. */
    get parked() { return !floatDown; },
    /** Where a throw will put you down, while you are in the air. */
    get bound() { return game.mode === 'thrown' && flight ? { x: flight.bx, z: flight.bz, heading: pim.heading } : null; },
    /** How the camera should look at it. */
    get shot() { return pim.gliding && game.mode === 'foot' ? 'glide' : { thrown: 'air', leap: leap?.back, still: 'foot' }[game.mode] ?? game.mode; },
    step(dt) {
      const side = game.held ? 0 : input.axis('left', 'right');
      const ahead = game.held ? 0 : input.axis('back', 'forward');
      game.humming = !game.held && input.held('hum') && (game.mode === 'bed' || game.mode === 'carried' || (game.mode === 'foot' && pim.grounded));
      if (floatDown) sinkBed(dt);
      by[game.mode]?.(dt, side, ahead);
    },
    /** Stand the two of them as they are moving, Pim on the bed if that is where they are. `dusk` lights its lamp. */
    pose(dt, time, dusk) {
      bed.pose(dt, time, dusk);
      if (!onTheBed()) {
        pim.pose(dt, time);
        return;
      }
      bed.seat(seat);
      seat.motion.x = bed.vx;
      seat.motion.z = bed.vz;
      seat.sail = bed.sail;
      seat.lean = bed.lean;
      seat.roll = bed.steer * 0.3;
      seat.look = -bed.steer;
      pim.x = bed.x;
      pim.y = bed.y;
      pim.z = bed.z;
      pim.pose(dt, time, seat);
    },
  };
}
