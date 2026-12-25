// What colour the land is. The quilt's patches are dealt once, here, into two tiny textures that the
// ground shader, the grass and the paper map all read, so the map really is the world seen from above.
import * as THREE from 'three';
import { CROWN, PATCH } from '../giant/anatomy.js';
import { seededRandom } from '../util/math.js';
import land, { GRID } from './land.js';

const TABLE = 64;
const HALF = TABLE / 2;

/** The quilt was sewn a county at a time, by different hands with different scraps: from any hill you can tell by its colours where you are. Each has a middle, and its cloths: a ground colour and the thread or print on it. */
export const COUNTIES = [
  { name: 'BUTTERMILK', x: -96, z: 0, cloths: [['#f0e2c4', '#e3cfa6'], ['#f0d0a2', '#e5bb84'], ['#eacdb6', '#dcb59b'], ['#f6ead6', '#e6d5b6']] },
  { name: 'SKYLARK', x: -6, z: -216, cloths: [['#8fc2c6', '#abd4d5'], ['#a9cfd6', '#c4e0e3'], ['#7db0be', '#98c4ce'], ['#c8ded8', '#b1cfc9']] },
  { name: 'THE BLUES', x: 236, z: -128, cloths: [['#2f4d74', '#40628d'], ['#3d6a94', '#5280a9'], ['#28406a', '#39557f'], ['#5474a0', '#6b89b2']] },
  { name: 'PLUMSIDE', x: -40, z: 206, cloths: [['#7d4b7c', '#90608e'], ['#5f3a66', '#724d79'], ['#93608a', '#a6769c'], ['#6b4a7d', '#7e5e90']] },
  { name: 'FERNY DIP', x: 226, z: 142, cloths: [['#7f8f3f', '#93a256'], ['#5f8a5a', '#75a16d'], ['#8db072', '#a3c189'], ['#3f7a66', '#56907b']] },
  { name: 'ROSY END', x: 474, z: 60, cloths: [['#c4553c', '#d36f54'], ['#e39090', '#eeaaa8'], ['#d9705c', '#e58a75'], ['#b5475a', '#c6616f']] },
  { name: 'GOLDEN HEM', x: 420, z: -226, cloths: [['#e0a63a', '#ebb95c'], ['#d9c27a', '#e5d196'], ['#c98420', '#da9c40'], ['#e8bd62', '#f1cd82']] },
];
/** Plain, furrows one way, furrows the other, diagonals, spots, gingham, zigzag, flowers. */
const PRINTS = 8;

const cells = [];
function deal() {
  const random = seededRandom(20261224);
  const a = new Uint8Array(TABLE * TABLE * 4);
  const b = new Uint8Array(TABLE * TABLE * 4);
  for (let r = 0; r < TABLE; r += 1) {
    for (let c = 0; c < TABLE; c += 1) {
      const k = r * TABLE + c;
      const [x, z] = [(c - HALF + 0.5) * PATCH, (r - HALF + 0.5) * PATCH];
      // Borders are ragged by a patch or so, and here and there a scrap from next door has crept in.
      const near = COUNTIES.map((county, i) => ({ county, i, far: Math.hypot(county.x - x, county.z - z) + random() * 40 })).sort((p, q) => p.far - q.far);
      const { county, i } = near[random() < 0.08 ? 1 : 0];
      let cloth;
      let tries = 0;
      do {
        cloth = i * 10 + Math.floor(random() * county.cloths.length);
        tries += 1;
      } while (tries < 12 && ((c > 0 && cells[k - 1].cloth === cloth) || (r > 0 && cells[k - TABLE].cloth === cloth)));
      let print;
      do print = random() < 0.3 ? 0 : Math.floor(random() * PRINTS);
      while (c > 0 && print > 0 && cells[k - 1].print === print);
      const base = new THREE.Color(county.cloths[cloth % 10][0]).getRGB({}, THREE.SRGBColorSpace);
      const thread = new THREE.Color(county.cloths[cloth % 10][1]).getRGB({}, THREE.SRGBColorSpace);
      cells.push({ cloth, print, base: [base.r * 255, base.g * 255, base.b * 255], thread: [thread.r * 255, thread.g * 255, thread.b * 255] });
      a.set([...cells[k].base, print * 30], k * 4);
      b.set([...cells[k].thread, Math.floor(random() * 255)], k * 4);
    }
  }
  return [a, b];
}
const [tableA, tableB] = deal();

function tableTexture(data) {
  const texture = new THREE.DataTexture(data, TABLE, TABLE);
  texture.needsUpdate = true;
  return texture;
}

/** The land has changed: send the shares of each surface to the graphics card again. */
export function repaintGround(paint) {
  for (const key of ['uSharesA', 'uSharesB', 'uSharesC']) paint[key].value.needsUpdate = true;
}

/** Uniforms for PAINT_GLSL. Built after the survey, when the surface shares are known. */
export function paintUniforms() {
  const shares = (data) => {
    const texture = new THREE.DataTexture(data, GRID.cols, GRID.rows);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  };
  return {
    uPatchA: { value: tableTexture(tableA) },
    uPatchB: { value: tableTexture(tableB) },
    uSharesA: { value: shares(land.sharesA) },
    uSharesB: { value: shares(land.sharesB) },
    uSharesC: { value: shares(land.sharesC) },
    uCover: { value: 0 },
  };
}

export const PAINT_GLSL = /* glsl */ `
uniform sampler2D uPatchA, uPatchB, uSharesA, uSharesB, uSharesC;
uniform float uCover;
vec3 dye(vec3 c) { return pow(c, vec3(2.2)); }
float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
float mottle(vec2 p) { return grain(p) * 0.6 + grain(p * 2.7 + 11.0) * 0.4; }
// A band of width duty * period, softened to its average once it is finer than a pixel (w metres wide).
float band(float x, float period, float duty, float w) {
  float s = abs(fract(x / period) - 0.5) * 2.0;
  float e = max(w * 1.6 / period, 0.04);
  return mix(smoothstep(1.0 - duty - e, 1.0 - duty + e, s), duty, clamp(e * 1.6 - 0.35, 0.0, 1.0));
}
float spots(vec2 p, float period, float radius, float w) {
  vec2 c = (fract(p / period) - 0.5) * period;
  return mix(1.0 - smoothstep(radius - w, radius + w, length(c)), 3.14 * radius * radius / (period * period), clamp(w / period * 2.4 - 0.4, 0.0, 1.0));
}
vec3 quiltPaint(vec2 p, float w) {
  vec2 q = p / ${PATCH.toFixed(1)};
  vec2 id = floor(q);
  vec2 f = (q - id) * ${PATCH.toFixed(1)};
  ivec2 at = ivec2(id) + ${HALF};
  vec4 A = texelFetch(uPatchA, at, 0);
  vec4 B = texelFetch(uPatchB, at, 0);
  float print = floor(A.a * 255.0 / 30.0 + 0.5);
  float t = 0.0;
  if (print < 0.5) t = smoothstep(0.35, 0.75, mottle(p * 0.12)) * 0.5;
  else if (print < 1.5) t = band(f.x, 4.4, 0.42, w);
  else if (print < 2.5) t = band(f.y, 4.4, 0.42, w);
  else if (print < 3.5) t = band(f.x + f.y, 8.8, 0.4, w);
  else if (print < 4.5) t = spots(f, 8.8, 2.3, w);
  else if (print < 5.5) t = (band(f.x, 11.0, 0.5, w) + band(f.y, 11.0, 0.5, w)) * 0.5;
  else if (print < 6.5) t = band(f.y + abs(fract(f.x / 11.0) - 0.5) * 11.0, 7.3, 0.4, w);
  else t = max(spots(f, 11.0, 2.6, w) * 0.9, spots(f + 5.5, 11.0, 1.5, w));
  vec3 c = mix(dye(A.rgb), dye(B.rgb), t);
  c *= 0.88 + 0.24 * mottle(p * 0.35 + B.a * 40.0);
  // Close to, it is woven: a knit you can see, and lint on it.
  float close = clamp(1.25 - w * 13.0, 0.0, 1.0);
  c *= 1.0 + close * (0.11 * sin(p.x * 15.0 + sin(p.y * 30.0) * 0.5) * sin(p.y * 15.0) + 0.34 * (mottle(p * 4.0) - 0.5));
  vec2 e2 = min(f, ${PATCH.toFixed(1)} - f);
  float e = min(e2.x, e2.y);
  float run = e2.x < e2.y ? f.y : f.x;
  c *= mix(0.5, 1.0, smoothstep(0.1, 1.5 + w, e));
  float stitch = (1.0 - smoothstep(0.28, 0.42 + w * 0.6, abs(e - 2.5))) * step(0.42, fract(run / 2.75)) * clamp(1.6 - w * 1.4, 0.0, 1.0);
  return mix(c, vec3(0.93, 0.86, 0.7), stitch * 0.9);
}
struct Ground { vec3 color; float grass; float snow; float warm; };
// The whole land at p, seen at w metres to the pixel. rough is a little noise that frays the borders.
Ground paintGround(vec2 p, vec2 uv, float w, float slope) {
  float fray = (mottle(p * 0.5) - 0.5) * 0.36;
  vec4 a = texture2D(uSharesA, uv);
  vec4 b = texture2D(uSharesB, uv);
  float m = mottle(p * 0.045), fine = mottle(p * 0.8);
  Ground g;
  vec3 meadow = mix(vec3(0.17, 0.30, 0.075), vec3(0.42, 0.47, 0.11), smoothstep(0.3, 0.75, m));
  meadow = mix(meadow, vec3(0.62, 0.50, 0.16), smoothstep(0.6, 0.85, mottle(p * 0.021 + 7.0)) * 0.75);
  g.color = meadow * (0.78 + 0.44 * fine);
  g.grass = 1.0;
  g.snow = 0.0;
  g.warm = 0.0;

  float pillow = smoothstep(0.42, 0.58, a.a + fray * 0.5);
  vec3 linen = vec3(0.86, 0.79, 0.68) * (0.9 + 0.16 * fine);
  linen = mix(linen, vec3(0.42, 0.55, 0.72), band(p.y, 15.0, 0.11, w) * 0.6);
  g.color = mix(g.color, linen, pillow);
  g.grass = mix(g.grass, 0.35, pillow);

  float skin = smoothstep(0.4, 0.6, a.g + fray * 0.35);
  vec3 bare = mix(vec3(0.74, 0.40, 0.25), vec3(0.86, 0.54, 0.37), m);
  bare *= 0.9 + 0.2 * fine;
  bare = mix(bare, vec3(0.36, 0.15, 0.08), spots(p + 9.0 * vec2(mottle(p * 0.03), mottle(p * 0.03 + 5.0)), 17.0, 1.1, w) * 0.55);
  // Her closed lids are a shade rosier, so that her eyes can be read from the far end of the bed.
  float lid = smoothstep(1.0, 0.72, length(vec2(p.x + 566.0, abs(p.y) - 43.0) / vec2(18.0, 25.0)));
  bare = mix(bare, vec3(0.62, 0.24, 0.19), lid * 0.5);
  bare = mix(bare, vec3(0.70, 0.115, 0.105), b.a * 0.85);
  float moss = smoothstep(0.62, 0.68, mottle(p * 0.028 + 3.0) + fray * 0.35) * (1.0 - smoothstep(0.3, 0.6, slope)) * (1.0 - b.a);
  bare = mix(bare, vec3(0.20, 0.28, 0.07) * (0.7 + 0.6 * fine), moss * 0.9);
  vec4 c = texture2D(uSharesC, uv);
  bare = mix(bare, vec3(0.05, 0.02, 0.015), smoothstep(0.3, 0.6, c.g) * 0.9);
  // Where grass meets her, it grows thick and dark in the crease.
  g.color = mix(g.color, vec3(0.085, 0.15, 0.045), smoothstep(0.02, 0.45, a.g) * (1.0 - pillow) * 0.8);
  g.color = mix(g.color, bare, skin);
  g.warm = skin * (0.6 + 0.8 * b.a);
  g.grass = mix(g.grass, 0.18 + moss * 0.7, skin);

  float shirt = smoothstep(0.42, 0.58, c.r);
  vec3 lawn = mix(vec3(0.30, 0.45, 0.62), vec3(0.42, 0.56, 0.70), m) * (0.9 + 0.18 * fine);
  lawn = mix(lawn, vec3(0.88, 0.88, 0.84), max(spots(p, 9.0, 1.5, w), spots(p + 4.5, 9.0, 0.8, w)) * 0.85);
  lawn = mix(vec3(0.88, 0.84, 0.74), lawn, smoothstep(0.62, 0.9, c.r + fray * 0.4));
  g.color = mix(g.color, lawn, shirt);
  g.grass = mix(g.grass, 0.12, shirt);

  float hair = smoothstep(0.35, 0.65, a.b + fray);
  vec2 crown = p - vec2(${CROWN.x.toFixed(1)}, ${CROWN.z.toFixed(1)});
  float strand = sin(atan(crown.y, -crown.x) * 90.0 + sin(length(crown) * 0.05) * 2.0 + fine * 2.0) * 0.5 + 0.5;
  vec3 lock = mix(vec3(0.33, 0.060, 0.018), vec3(0.64, 0.175, 0.036), strand * 0.7 + m * 0.3);
  g.color = mix(g.color, lock, hair);
  g.warm *= 1.0 - hair;
  g.grass = mix(g.grass, 1.0, hair);

  float quilt = smoothstep(0.42, 0.58, a.r);
  g.color = mix(g.color, quiltPaint(p, w), quilt);
  g.warm *= 1.0 - max(quilt, shirt);
  g.grass = mix(g.grass, 0.55, quilt);

  float sheet = smoothstep(0.4, 0.6, b.g);
  vec3 cotton = vec3(0.90, 0.85, 0.76) * (0.92 + 0.12 * fine);
  cotton = mix(cotton, vec3(0.62, 0.16, 0.14), band(p.y, 9.0, 0.22, w) * 0.55 * smoothstep(0.75, 0.95, b.g));
  g.color = mix(g.color, cotton, sheet);
  g.grass = mix(g.grass, 0.2, sheet);

  // The slipped corner: frozen skin until uCover (0 to 1, west to east) has passed over it.
  float open = smoothstep(0.4, 0.6, b.b) * smoothstep(-3.0, 3.0, p.x - mix(505.0, 690.0, uCover));
  vec3 numb = mix(vec3(0.44, 0.52, 0.72), vec3(0.62, 0.66, 0.80), m) * (0.9 + 0.2 * fine);
  float frost = smoothstep(0.42, 0.6, mottle(p * 0.06 + 2.0) + 0.2 - slope * 0.35);
  numb = mix(numb, vec3(0.88, 0.93, 1.0), frost);
  g.color = mix(g.color, numb, open);
  g.grass = mix(g.grass, 0.0, open);
  g.snow = open * frost;

  float plush = smoothstep(0.4, 0.6, c.b + fray * 0.3);
  vec3 fur = mix(vec3(0.33, 0.17, 0.075), vec3(0.56, 0.33, 0.16), fine * 0.6 + m * 0.4);
  fur = mix(fur, vec3(0.80, 0.62, 0.40), smoothstep(23.0, 21.0, length((p - vec2(138.0, -418.0)) * vec2(0.8, 1.0))));
  fur = mix(fur, vec3(0.80, 0.62, 0.40), smoothstep(12.0, 11.0, length(p - vec2(195.0, -420.0))));
  g.color = mix(g.color, fur, plush);
  g.grass = mix(g.grass, 0.8, plush);

  float felt = b.r;
  float edge = 0.012 + w * 0.1;
  float fuzz = (mottle(p * 5.0) - 0.5) * 0.022 * clamp(1.4 - w * 4.0, 0.0, 1.0);
  vec3 runner = mix(vec3(0.32, 0.055, 0.07), vec3(0.42, 0.10, 0.09), band(p.x + p.y, 3.2, 0.5, w)) * (0.8 + 0.4 * mix(fine, mottle(p * 9.0), clamp(1.0 - w * 6.0, 0.0, 0.7)));
  runner = mix(vec3(0.80, 0.63, 0.38) * (0.88 + 0.24 * mottle(p * 6.0)), runner, smoothstep(0.62 - edge, 0.62 + edge, felt + fuzz));
  // Big cream stitches hold the edging down.
  float tack = (1.0 - smoothstep(0.012, 0.02 + w * 0.12, abs(felt - 0.56))) * step(0.45, fract((p.x - p.y) / 1.3)) * clamp(1.3 - w * 3.0, 0.0, 1.0);
  runner = mix(runner, vec3(0.42, 0.05, 0.06), tack * 0.8);
  float laid = smoothstep(0.34 - edge, 0.34 + edge, felt + fuzz);
  g.color = mix(g.color, runner, laid);
  g.grass *= 1.0 - smoothstep(0.1, 0.4, felt);
  g.snow *= 1.0 - laid;
  return g;
}
`;

/** The same quilt for the paper map: the average colour of one print at a point, as [r, g, b] in 0-255. */
export function patchColorAt(x, z) {
  const c = Math.floor(x / PATCH) + HALF;
  const r = Math.floor(z / PATCH) + HALF;
  const cell = cells[r * TABLE + c];
  const fx = x - (c - HALF) * PATCH;
  const fz = z - (r - HALF) * PATCH;
  const seam = Math.min(fx, PATCH - fx, fz, PATCH - fz);
  let t = 0.25;
  if (cell.print === 1) t = (fx / 8.8) % 1 > 0.5 ? 0.9 : 0;
  else if (cell.print === 2) t = (fz / 8.8) % 1 > 0.5 ? 0.9 : 0;
  else if (cell.print === 3) t = ((fx + fz) / 11) % 1 > 0.5 ? 0.9 : 0;
  else if (cell.print === 5) t = ((fx / 14.66) % 1 > 0.5 ? 0.5 : 0) + ((fz / 14.66) % 1 > 0.5 ? 0.5 : 0);
  else if (cell.print === 4 || cell.print === 7) t = Math.hypot(((fx / 14.66) % 1) - 0.5, ((fz / 14.66) % 1) - 0.5) < 0.24 ? 1 : 0;
  const shade = seam < 1.4 ? 0.6 : 1;
  return cell.base.map((v, i) => (v + (cell.thread[i] - v) * t) * shade);
}
