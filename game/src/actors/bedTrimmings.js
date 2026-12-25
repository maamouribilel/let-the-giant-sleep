// What you have earned, fitted to the sail-bed where everyone can see it: a pennant for each letter
// delivered, felt on the wheels, springs under the mattress, and an eiderdown stuffed with goose.
import * as THREE from 'three';
import { cloth } from '../render/dress.js';
import { ball, bar, piece, ring, tube } from '../render/shapes.js';

const FELT = '#c8453c';
const STEEL = '#b9c2cc';
const DOWN = '#fffaf0';
/** Two lines run from the masthead to the posts behind Pim, with the pennants pegged along them. */
const MASTHEAD = [0, 5.62, 0.98];
const POSTS = [[-0.92, 1.72, -1.72], [0.92, 1.72, -1.72]];

function coil(x, z) {
  const parts = [];
  const at = (i) => [x + Math.cos(i * 0.785) * 0.15, 0.34 + i * 0.0125, z + Math.sin(i * 0.785) * 0.15];
  for (let i = 0; i < 24; i += 1) parts.push(bar(at(i), at(i + 1), 0.026, STEEL, 5));
  return parts;
}

function eiderdown() {
  const parts = [];
  for (let c = -1; c <= 1; c += 1) for (let r = 0; r < 2; r += 1) parts.push(piece(ball(0.36, 2), DOWN, { at: [c * 0.56, 1.0, 1.36 - r * 0.46], size: [0.98, 0.5, 0.78], shade: 0.18 }));
  for (const side of [-1, 1]) for (let i = 0; i < 3; i += 1) parts.push(piece(ball(0.2, 1), DOWN, { at: [side * 0.98, 0.82, 1.4 - i * 0.36], size: [0.5, 1.15, 0.95], shade: 0.25 }));
  return parts;
}

export function createTrimmings({ hull, wheels }, part) {
  const lines = part(POSTS.map((post) => bar(MASTHEAD, post, 0.014, '#e9e0cf', 4)));
  const springs = part([[-0.68, 1.15], [0.68, 1.15], [-0.68, -1.15], [0.68, -1.15]].flatMap(([x, z]) => coil(x, z)));
  const down = part(eiderdown());
  // A pair of bed socks pegged out on the foot rail, and a pat of butter on every hub.
  const socks = part([-0.34, 0.3].flatMap((x) => [
    piece(tube(0.1, 0.09, 0.42, 9), '#5f9150', { at: [x, 0.82, -1.86] }), piece(ball(0.12, 1), '#e3a93c', { at: [x, 0.6, -1.92], size: [0.85, 0.75, 1.5] }),
    ...[0.94, 0.8].map((y) => piece(ring(0.1, 0.025, 5, 12), '#fbf1da', { at: [x, y, -1.86], turn: [Math.PI / 2, 0, 0] })),
  ]));
  hull.add(lines, springs, down, socks);
  const pats = wheels.map(({ wheel }) => {
    const pat = part([-1, 1].map((side) => piece(ball(0.13, 1), '#ffd95a', { at: [side * 0.08, 0, 0], size: [0.6, 1, 1] })));
    wheel.add(pat);
    return pat;
  });

  const tyres = wheels.map(({ wheel }) => {
    const tyre = part([piece(ring(0.45, 0.085, 8, 24), FELT, { turn: [0, Math.PI / 2, 0] })]);
    wheel.add(tyre);
    return tyre;
  });

  const pennants = Array.from({ length: 14 }, (_, i) => {
    const pennant = part([piece(tube(0.3, 0.3, 0.02, 3), '#ffffff', { at: [0, -0.16, 0], turn: [Math.PI / 2, 0, 0] })], cloth({ side: THREE.DoubleSide }, { still: true, backlit: 0.6 }));
    // Alternate sides, spaced down the line.
    const t = 0.13 + Math.floor(i / 2) * 0.125;
    pennant.position.set(...MASTHEAD.map((from, axis) => from + (POSTS[i % 2][axis] - from) * t));
    hull.add(pennant);
    return pennant;
  });

  return {
    /** `gear` is what the buttons have bought, `colors` one for each letter delivered. */
    show(gear, colors) {
      springs.visible = gear.springs;
      down.visible = gear.down;
      socks.visible = gear.socks;
      for (const tyre of tyres) tyre.visible = gear.tyres;
      for (const pat of pats) pat.visible = gear.butter;
      lines.visible = colors.length > 0;
      pennants.forEach((pennant, i) => {
        pennant.visible = i < colors.length;
        if (pennant.visible) pennant.material.color.set(colors[i]);
      });
    },
    /** Pennants stream back as the bed goes, and flutter. */
    flutter(time, speed) {
      const stream = Math.min(1, Math.abs(speed) / 22);
      pennants.forEach((pennant, i) => { pennant.rotation.set(stream * 0.75 + Math.sin(time * 9 + i * 1.3) * 0.16, Math.sin(time * 7 + i * 2.1) * 0.3, 0); });
    },
  };
}
