// Trouble five: the sheep she counts have wandered off, and she cannot get past a hundred. Find five,
// hum to each so it comes along, and send them all over the Counting Fence.
import * as THREE from 'three';
import { createSheep } from '../actors/sheep.js';
import { heightAt } from '../world/land.js';
import { placeById } from '../world/landmarks.js';

export const PASTURES = [
  { x: 96, z: 350, where: 'between her finger and thumb' },
  { x: 246, z: -152, where: 'under the kneecap' },
  { x: 6, z: 34, where: 'by the tarn' },
  { x: 636, z: 236, where: 'in the draught by the toes' },
  { x: -436, z: 386, where: 'on the braid' },
];
/** Seats in the heap on the bed, in the bed's own space. */
const SEATS = [[-0.5, 1.45, 0.75], [0.5, 1.45, 0.75], [-0.45, 1.45, -0.2], [0.45, 1.45, -0.2], [0, 2.35, 0.35]];

export function createLostSheep(game) {
  const { scene } = game.world;
  const flock = PASTURES.map((p, i) => Object.assign(createSheep(scene, p.x, p.z, i * 1.7), { home: p, id: i, charmed: 0 }));
  const fence = placeById('fence');
  const seat = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  let counting = 0;
  let counted = 0;
  const settled = () => game.night.settled.has('sheep');
  const lost = () => flock.filter((s) => s.state === 'lost');
  const aboard = () => flock.filter((s) => s.state === 'aboard' || s.state === 'boarding' || s.state === 'coming');

  const penned = (s) => {
    s.state = 'counted';
    const a = s.id * 1.2;
    s.x = fence.x - 9 - Math.cos(a) * 5;
    s.z = fence.z + Math.sin(a) * 7;
  };

  return {
    id: 'sheep',
    title: 'Lost Sheep',
    pitch: 'Five of the sheep she counts have wandered off.',
    home: { x: fence.x, z: fence.z },
    icon: 'sheep',
    flock,
    get riding() { return aboard().length; },
    /** Lost sheep that a lit bedpost lamp, or a nearby bleat, has given away. */
    known(sheep) {
      const lamp = `${sheep.z > 0 ? 'south' : 'north'}${sheep.x > 0 ? 'East' : 'West'}`;
      return sheep.state === 'lost' && (game.night.lamps[lamp] || game.night.heard.has(sheep.id));
    },

    task() {
      if (counting > 0) return { step: 'Over they go...', goal: null, count: { have: counted, of: 5 } };
      const [next] = lost().sort((a, b) => Math.hypot(a.x - game.at.x, a.z - game.at.z) - Math.hypot(b.x - game.at.x, b.z - game.at.z));
      if (!next) return { step: 'All five aboard. Take them to the Counting Fence', goal: { x: fence.x + 9, z: fence.z, name: 'The Counting Fence' }, count: { have: 5, of: 5 } };
      const near = Math.hypot(next.x - game.at.x, next.z - game.at.z) < 26;
      return { step: near ? 'Stand still and hum to it: hold F' : `One was seen ${next.home.where}. Hum (F) to win it over`, goal: { x: next.x, z: next.z, name: 'a lost sheep' }, count: { have: aboard().length, of: 5 } };
    },

    * offers() {
      if (counting === 0 && lost().length === 0 && !settled()) {
        yield { x: fence.x + 9, z: fence.z, r: 16, from: 'bed', label: 'Send them over the fence', act: () => {
          counting = 0.01;
          counted = 0;
        } };
      }
    },

    step(dt, time) {
      const { bed, pim } = game;
      bed.model.hull.updateWorldMatrix(true, false);
      bed.model.hull.getWorldQuaternion(turn);
      let index = 0;
      for (const s of flock) {
        const far = Math.hypot(s.x - game.at.x, s.z - game.at.z);
        if (s.state === 'lost') {
          const listening = far < 26 && game.humming;
          s.graze(dt, time, listening);
          if (far < 90 && Math.random() < dt * 0.16) {
            game.sound.play('bleat', s);
            game.night.heard.add(s.id);
          }
          s.charmed = listening ? (s.charmed ?? 0) + dt : 0;
          if (s.charmed > 1.1) {
            s.state = 'coming';
            game.sound.play('bleat', s);
            game.motes.burst(s.x, s.y + 2, s.z, '#ff9db0', 12, 2.4);
            const n = aboard().length;
            game.say('', n === 5 ? 'That is all five. To the Counting Fence!' : `${['One', 'Two', 'Three', 'Four'][n - 1]} found. ${['Four', 'Three', 'Two', 'One'][n - 1]} to go.`);
            game.autosave();
          }
        } else if (s.state === 'coming') {
          const byBed = Math.hypot(s.x - bed.x, s.z - bed.z) < 6;
          const goal = game.mode === 'bed' || Math.hypot(bed.x - pim.x, bed.z - pim.z) < 40 ? bed : pim;
          if (Math.hypot(s.x - goal.x, s.z - goal.z) > 120) {
            s.x = goal.x - 20;
            s.z = goal.z + 14;
          }
          s.trot(dt, goal.x + (goal === pim ? Math.sin(s.id * 2) * 3 : 0), goal.z + (goal === pim ? Math.cos(s.id * 2) * 3 : 0), 11 + Math.abs(bed.speed) * 0.9);
          if (byBed && goal === bed) {
            s.state = 'boarding';
            s.leap();
          }
        }
        if (s.state === 'boarding' || s.state === 'aboard') {
          s.seat = index;
          seat.set(...SEATS[index]).applyMatrix4(bed.model.hull.matrixWorld);
          index += 1;
          if (s.state === 'boarding') {
            if (s.arc(dt, seat.x, seat.y, seat.z, 0.55, 2.4)) {
              s.state = 'aboard';
              game.sound.play('boing');
            }
          } else s.ride(time, seat, turn);
        } else if (s.state === 'over') {
          if (s.arc(dt, fence.x - 8, heightAt(fence.x - 8, s.id * 2 - 4 + fence.z), s.id * 2 - 4 + fence.z, 1.25, 5.5)) {
            penned(s);
            counted += 1;
            game.sound.play('count', { step: counted });
            game.say('Old Tuppence', ['One...', 'Two...', 'Three...', 'Four...', 'Five... and she is yawning.'][counted - 1]);
            if (counted === 5) {
              counting = 0;
              game.settle('sheep', 'Ninety-eight, ninety-nine, a hundred. At last.');
            }
          }
        } else if (s.state === 'counted') s.graze(dt, time, false);
      }
      if (counting > 0) {
        counting += dt;
        const next = flock.find((s) => s.state === 'aboard');
        if (next && counting > (5 - aboard().length) * 1.5 + 0.4) {
          next.state = 'over';
          next.leap();
          next.root.rotation.set(0, -Math.PI / 2, 0);
          game.sound.play('bleat', next);
        }
      }
    },
    save: () => ({ states: flock.map((s) => (s.state === 'lost' ? 'lost' : s.state === 'counted' || settled() ? 'counted' : 'aboard')) }),
    load(saved) {
      flock.forEach((s, i) => {
        s.state = settled() ? 'counted' : saved?.states?.[i] ?? 'lost';
        if (s.state === 'counted') penned(s);
      });
    },
  };
}
