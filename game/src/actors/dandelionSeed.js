// A dandelion seed, kept from last summer. Held up by its stem it opens like an umbrella and lets Pim
// down gently, wherever the wind and Pim agree to go.
import { ball, bar, cone, piece } from '../render/shapes.js';

const STEM = 1.5;
const DOWN = '#fffdf6';
/** Rings of rays, from the rim to the middle: how many, how far out, how high above the stem. */
const RINGS = [[20, 1.85, 0.45], [14, 1.3, 0.92], [8, 0.65, 1.2]];

/** The seed as one mesh, its stem starting in Pim's hand. `part` makes a mesh out of pieces. */
export function buildSeed(part) {
  const pieces = [bar([0, -0.3, 0], [0, STEM, 0], 0.032, '#dfe9b4', 6), piece(cone(0.075, 0.34, 7), '#8a5a34', { at: [0, -0.42, 0], turn: [Math.PI, 0, 0] })];
  for (const [ring, [many, out, up]] of RINGS.entries()) {
    for (let i = 0; i < many; i += 1) {
      const a = ((i + ring * 0.4) / many) * Math.PI * 2;
      const tip = [Math.cos(a) * out, STEM + up, Math.sin(a) * out];
      pieces.push(bar([0, STEM, 0], tip, 0.024, DOWN, 4), piece(ball(0.09, 1), DOWN, { at: tip }));
      // The tuft: fine hairs that spread from the end of the ray.
      for (let k = 0; k < 7; k += 1) {
        const b = a + (k - 3) * 0.5;
        pieces.push(bar(tip, [tip[0] + Math.cos(b) * 0.42, tip[1] + 0.26 - Math.abs(k - 3) * 0.05, tip[2] + Math.sin(b) * 0.42], 0.02, DOWN, 3));
      }
    }
  }
  const seed = part(pieces);
  seed.visible = false;
  return seed;
}

/** `open` runs from 0, folded away, to 1, spread; it leans back from where Pim is going. */
export function holdSeed(seed, open, { time, ahead }) {
  seed.visible = open > 0.04;
  if (!seed.visible) return;
  seed.position.set(-0.2, 1.62, 0.16);
  seed.scale.set(0.12 + 0.88 * open, 0.6 + 0.4 * open, 0.12 + 0.88 * open);
  seed.rotation.set(-0.16 * ahead + Math.sin(time * 1.9) * 0.05, time * 0.12, Math.sin(time * 1.3 + 1) * 0.07);
}
