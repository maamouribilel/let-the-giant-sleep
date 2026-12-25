// The night warden's map. It is drawn from the land itself, height by height and patch by patch, so
// what you see on paper is exactly what is out there: a portrait of her, seen from above.
import { BED } from '../giant/anatomy.js';
import { clamp, lerp, roundedBoxDistance, smoothstep, valueNoise } from '../util/math.js';
import { COLD, FELT, HAIR, heightAtRest, kindAt, MEADOW, PILLOW, PLUSH, QUILT, SHIRT, SKIN } from '../world/land.js';
import { COUNTIES, patchColorAt } from '../world/groundPaint.js';
import { PLACES } from '../world/landmarks.js';
import { WAYS } from '../route/threeWays.js';
import { QUICK_COLOR, QUIET_COLOR, RIDE_COLOR } from '../route/trail.js';
import { handToPlan, OUTLINE } from '../giant/handShutsRoads.js';

const SCALE = 0.8;
const LEFT = -875;
const TOP = -715;
export const PORTRAIT = { width: 1400, height: 1144 };
/** The part of the portrait that is her, without the wide margins of cloud: what the little map shows. */
export const HERSELF = { top: 128, height: 888 };
export const toMap = (x, z) => [(x - LEFT) * SCALE, (z - TOP) * SCALE];
export const fromMap = (u, v) => [u / SCALE + LEFT, v / SCALE + TOP];

const INK = '#3b2a35';
const COLORS = { [MEADOW]: [150, 170, 98], [SKIN]: [226, 163, 120], [HAIR]: [156, 74, 42], [PILLOW]: [240, 230, 212], [FELT]: [178, 58, 54], [COLD]: [196, 212, 236], [SHIRT]: [142, 172, 204], [PLUSH]: [158, 112, 72] };

/** Paint the portrait, about a fifth of a second for the whole of it, or paint again the part of it that has changed: `box` on the plan. */
export function paintPortrait(canvas = null, box = null) {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = PORTRAIT.width;
    canvas.height = PORTRAIT.height;
  }
  const [left, top] = box ? toMap(box[0] - 4, box[1] - 4).map((n) => Math.max(0, Math.floor(n))) : [0, 0];
  const [right, foot] = box ? toMap(box[2] + 4, box[3] + 4).map(Math.ceil) : [PORTRAIT.width, PORTRAIT.height];
  const [wide, tall] = [Math.min(PORTRAIT.width, right) - left, Math.min(PORTRAIT.height, foot) - top];
  const pen = canvas.getContext('2d');
  const image = pen.createImageData(wide, tall);
  const { data } = image;
  for (let v = top; v < top + tall; v += 1) {
    for (let u = left; u < left + wide; u += 1) {
      const [x, z] = fromMap(u + 0.5, v + 0.5);
      const k = ((v - top) * wide + u - left) * 4;
      const inside = -roundedBoxDistance(x, z, BED.halfX, BED.halfZ, BED.corner);
      const grain = valueNoise(u * 0.35, v * 0.35) * 0.06 + valueNoise(u * 0.02, v * 0.02) * 0.08;
      let r = 236;
      let g = 222;
      let b = 194;
      if (inside > -4) {
        const kind = kindAt(x, z);
        const base = kind === QUILT ? patchColorAt(x, z) : COLORS[kind];
        const h = heightAtRest(x, z);
        const dx = heightAtRest(x + 3, z) - heightAtRest(x - 3, z);
        const dz = heightAtRest(x, z + 3) - heightAtRest(x, z - 3);
        const light = clamp(0.98 + (dz * 0.5 - dx * 0.55) * 0.085, 0.5, 1.32);
        const line = Math.abs(h / 14 - Math.round(h / 14)) * 14;
        const steep = Math.hypot(dx, dz) / 6;
        const contour = smoothstep(0.55 * steep + 0.12, 0.1 * steep, line) * smoothstep(0.08, 0.3, steep) * 0.22;
        const tone = light * (1 - contour);
        const wash = kind === FELT ? 0.94 : 0.7;
        r = lerp(r, base[0], wash) * tone;
        g = lerp(g, base[1], wash) * tone;
        b = lerp(b, base[2], wash) * (tone * 0.94 + 0.06);
        const rim = smoothstep(3.4, 0, Math.abs(inside));
        r = lerp(r, 59, rim);
        g = lerp(g, 42, rim);
        b = lerp(b, 53, rim);
      } else {
        // The cloud sea: engraved ripples that follow the shore.
        const wave = Math.abs(((-inside + 5 * valueNoise(x * 0.03, z * 0.03)) / 11) % 1 - 0.5) * 2;
        const ripple = smoothstep(0.82, 0.97, wave) * smoothstep(-75, -8, inside) * 0.32;
        r *= 1 - ripple * 0.75;
        g *= 1 - ripple * 0.6;
        b *= 1 - ripple * 0.3;
      }
      const worn = 1 - grain;
      data[k] = r * worn;
      data[k + 1] = g * worn;
      data[k + 2] = b * worn;
      data[k + 3] = 255;
    }
  }
  pen.putImageData(image, left, top);
  return canvas;
}

function strokeLine(pen, points, scale) {
  pen.beginPath();
  points.forEach((p, i) => {
    const [u, v] = toMap(p.x ?? p[0], p.z ?? p[1]);
    if (i === 0) pen.moveTo(u * scale, v * scale);
    else pen.lineTo(u * scale, v * scale);
  });
  pen.stroke();
}

/** The part of a ride that goes through the air, as a bow over the map. */
function strokeLeap(pen, { up, down }, scale) {
  const [au, av] = toMap(...up);
  const [bu, bv] = toMap(...down);
  pen.beginPath();
  pen.moveTo(au * scale, av * scale);
  pen.quadraticCurveTo(((au + bu) / 2) * scale, ((av + bv) / 2 - Math.hypot(bu - au, bv - av) * 0.42) * scale, bu * scale, bv * scale);
  pen.stroke();
}

const WAY_COLORS = { quiet: QUIET_COLOR, quick: QUICK_COLOR, ride: RIDE_COLOR };

/** Every way to the goal: the chosen one bold, the others thin. */
export function drawRoutes(pen, nav, scale, weight) {
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  const chosen = nav.chosen();
  for (const way of WAYS.filter((w) => nav[w]).sort((a, b) => (nav[a] === chosen) - (nav[b] === chosen))) {
    const route = nav[way];
    const bold = route === chosen;
    pen.setLineDash(bold ? [] : [weight * 1.6, weight * 2]);
    for (const [ink, wide] of [['rgba(40, 24, 40, 0.75)', bold ? 1.9 : 1.1], [WAY_COLORS[way], bold ? 1.15 : 0.6]]) {
      pen.strokeStyle = ink;
      pen.lineWidth = weight * wide;
      strokeLine(pen, route.points, scale);
      if (!route.ride) continue;
      strokeLeap(pen, route, scale);
      strokeLine(pen, route.after, scale);
    }
  }
  pen.setLineDash([]);
}

/** The outline of her hand at a place where it could lie, in running stitch, and filled if `fill` is given. */
export function drawHand(pen, rest, scale, weight, color, fill = null) {
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.beginPath();
  for (const [x, z] of OUTLINE) {
    const [u, v] = toMap(...handToPlan(rest, x, z));
    pen.lineTo(u * scale, v * scale);
  }
  if (fill) {
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
  }
  for (const [ink, wide] of [['rgba(40, 24, 40, 0.7)', 1.8], [color, 1]]) {
    pen.setLineDash([weight * 1.3, weight * 2.1]);
    pen.strokeStyle = ink;
    pen.lineWidth = weight * wide;
    pen.stroke();
  }
  pen.setLineDash([]);
}

/** A corner of her whose bedpost lamp is not lit yet: the night comes in over it from the post, and hides what is lost there. */
export function shadeQuarter(pen, post, scale) {
  const [mu, mv] = toMap(0, 0);
  const [wide, tall] = [post.x > 0 ? PORTRAIT.width - mu : mu, post.z > 0 ? PORTRAIT.height - mv : mv];
  const [u, v] = [post.x > 0 ? PORTRAIT.width : 0, post.z > 0 ? PORTRAIT.height : 0].map((n) => n * scale);
  const night = pen.createRadialGradient(u, v, 0, u, v, Math.min(wide, tall) * scale);
  [[0, '#5a5499'], [0.55, '#a7a1d8'], [1, '#ffffff']].forEach((stop) => night.addColorStop(...stop));
  pen.save();
  pen.globalCompositeOperation = 'multiply';
  pen.fillStyle = night;
  pen.fillRect(post.x > 0 ? mu * scale : 0, post.z > 0 ? mv * scale : 0, wide * scale, tall * scale);
  pen.restore();
}

/** Your own footprints. */
export function drawTracks(pen, tracks, scale) {
  for (const [ink, r] of [['rgba(40, 24, 40, 0.8)', 5.4], ['#fff3d0', 3.4]]) {
    pen.fillStyle = ink;
    pen.beginPath();
    for (const [x, z] of tracks) {
      const [u, v] = toMap(x, z);
      pen.moveTo((u + r) * scale, v * scale);
      pen.arc(u * scale, v * scale, r * scale, 0, Math.PI * 2);
    }
    pen.fill();
  }
}

/** An arrow from where her hand lay to where it lies now. */
export function drawMove(pen, from, to, scale) {
  const [a, b] = [from, to].map((rest) => toMap(...handToPlan(rest, 20, 0)).map((n) => n * scale));
  const [du, dv] = [b[0] - a[0], b[1] - a[1]];
  const [cu, cv] = [(a[0] + b[0]) / 2 - dv * 0.35, (a[1] + b[1]) / 2 + du * 0.35];
  const turn = Math.atan2(b[1] - cv, b[0] - cu);
  const size = 26 * scale;
  for (const [ink, wide] of [['rgba(40, 24, 40, 0.85)', 15], ['#fff3d0', 8]]) {
    pen.strokeStyle = pen.fillStyle = ink;
    pen.lineWidth = wide * scale;
    pen.beginPath();
    pen.moveTo(...a);
    pen.quadraticCurveTo(cu, cv, b[0] - Math.cos(turn) * size * 0.7, b[1] - Math.sin(turn) * size * 0.7);
    pen.stroke();
    const tip = size * (wide === 15 ? 1.2 : 0.95);
    pen.beginPath();
    pen.moveTo(b[0] + Math.cos(turn) * (tip - size * 0.95) , b[1] + Math.sin(turn) * (tip - size * 0.95));
    for (const side of [-1, 1]) pen.lineTo(b[0] - Math.cos(turn + side * 0.55) * tip * 1.15, b[1] - Math.sin(turn + side * 0.55) * tip * 1.15);
    pen.fill();
  }
}

export function drawArrow(pen, x, z, heading, scale, size) {
  const [u, v] = toMap(x, z);
  pen.save();
  pen.translate(u * scale, v * scale);
  pen.rotate(Math.PI - heading);
  pen.beginPath();
  pen.moveTo(0, -size);
  pen.lineTo(size * 0.72, size * 0.8);
  pen.lineTo(0, size * 0.4);
  pen.lineTo(-size * 0.72, size * 0.8);
  pen.closePath();
  pen.fillStyle = '#fff6dd';
  pen.strokeStyle = '#241626';
  pen.lineWidth = Math.max(2, size * 0.24);
  pen.stroke();
  pen.fill();
  pen.restore();
}

/** A round marker with a letter or sign in it. */
export function drawMarker(pen, x, z, scale, size, fill, text = '', ink = '#fff8e6') {
  const [u, v] = toMap(x, z);
  pen.beginPath();
  pen.arc(u * scale, v * scale, size, 0, Math.PI * 2);
  pen.fillStyle = fill;
  pen.fill();
  pen.lineWidth = Math.max(1.5, size * 0.18);
  pen.strokeStyle = '#2b1a2b';
  pen.stroke();
  if (text) {
    pen.fillStyle = ink;
    pen.font = `700 ${Math.round(size * 1.25)}px Georgia, serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(text, u * scale, v * scale + size * 0.06);
  }
}

/** A little envelope: someone here is waiting for a letter you are carrying. */
export function drawLetter(pen, x, z, scale, size, fill) {
  const [u, v] = toMap(x, z).map((n) => n * scale);
  pen.beginPath();
  pen.rect(u - size, v - size * 0.7, size * 2, size * 1.4);
  pen.fillStyle = '#fff8e6';
  pen.strokeStyle = fill;
  pen.lineWidth = Math.max(1.5, size * 0.2);
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(u - size, v - size * 0.7);
  pen.lineTo(u, v + size * 0.15);
  pen.lineTo(u + size, v - size * 0.7);
  pen.stroke();
}

const LETTERING = '"Gill Sans", "Gill Sans MT", "Avenir Next", "Trebuchet MS", sans-serif';

/** A few words with a pale edge, so that they read on any patch. */
function letter(pen, text, u, v, size, ink, edge = 'rgba(255, 248, 230, 0.95)') {
  pen.font = `700 ${Math.round(size)}px ${LETTERING}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  pen.lineWidth = size * 0.3;
  pen.strokeStyle = edge;
  pen.strokeText(text, u, v);
  pen.fillStyle = ink;
  pen.fillText(text, u, v);
}

/**
 * A round marker with a drawing in it, and its name beside it wherever there is room. With `size` 0 it is only the name, if there is room. Returns the box it takes
 * up on paper. `taken` is the boxes that are in use already.
 */
export function nameSpot(pen, x, z, scale, { size, fill, name, path, taken, below = false }) {
  const [u, v] = toMap(x, z).map((n) => n * scale);
  const r = size * scale;
  if (r > 0) {
    pen.beginPath();
    pen.arc(u, v, r, 0, Math.PI * 2);
    pen.fillStyle = fill;
    pen.fill();
    pen.lineWidth = r * 0.17;
    pen.strokeStyle = '#fff8e6';
    pen.stroke();
    pen.save();
    pen.translate(u - r * 0.72, v - r * 0.72);
    pen.scale((r * 1.44) / 24, (r * 1.44) / 24);
    pen.lineWidth = 2.6;
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.strokeStyle = '#fff8e6';
    pen.stroke(path);
    pen.restore();
  }
  const tall = (r > 0 ? size : 27) * scale;
  pen.font = `700 ${Math.round(tall)}px ${LETTERING}`;
  const half = pen.measureText(name).width / 2 + 3;
  const wide = PORTRAIT.width * scale;
  const gap = (r > 0 ? r * 1.2 : 17 * scale) + tall * 0.62;
  const spots = [[0, -gap], [0, gap], [half + r * 1.3, 0], [-half - r * 1.3, 0]];
  if (below) spots.reverse().unshift([0, gap]);
  const box = ([du, dv]) => [u + du - half, v + dv - tall * 0.55, u + du + half, v + dv + tall * 0.55];
  const free = (b) => b[0] > 6 && b[2] < wide - 6 && taken.every((o) => b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]);
  const at = spots.find((spot) => free(box(spot))) ?? (r > 0 ? spots[0] : null);
  if (!at) return [u - 20 * scale, v - 14 * scale, u + 20 * scale, v + 14 * scale];
  letter(pen, name, u + at[0], v + at[1], tall, INK);
  const [a, b, c, d] = box(at);
  return [Math.min(a, u - r), Math.min(b, v - r), Math.max(c, u + r), Math.max(d, v + r)];
}

/** Where a tag may move to when something else is in its place: down, up, or further off. */
const SHIFTS = [[0, 0], [0, 46], [0, -46], [70, 0], [-70, 0], [60, 60], [-60, 60], [60, -60], [-60, -60], [0, 92], [0, -92]];

/** What her hand would do there, sewn on a tag over the back of it, or `at` another point in its own frame, clear of the boxes in `taken`. Returns the box it takes up on paper. */
export function nameHand(pen, rest, scale, words, fill, taken, at = [34, 0]) {
  let [u, v] = toMap(...handToPlan(rest, ...at)).map((n) => n * scale);
  const size = 36 * scale;
  pen.font = `700 ${Math.round(size)}px ${LETTERING}`;
  const half = pen.measureText(words).width / 2 + size * 0.5;
  const clear = ([x, y]) => taken.every((o) => u + x * scale + half < o[0] || u + x * scale - half > o[2] || v + y * scale + size < o[1] || v + y * scale - size > o[3]);
  const [x, y] = SHIFTS.find(clear) ?? SHIFTS[0];
  u += x * scale;
  v += y * scale;
  pen.beginPath();
  pen.roundRect(u - half, v - size * 0.75, half * 2, size * 1.5, size * 0.5);
  pen.fillStyle = fill.replace(/[\d.]+\)$/, '1)'); // solid, whatever the hand is filled with
  pen.fill();
  pen.lineWidth = 2.4 * scale;
  pen.strokeStyle = '#fff8e6';
  pen.stroke();
  pen.fillStyle = '#fff8e6';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, u, v + size * 0.05);
  return [u - half, v - size, u + half, v + size];
}

/** How many places are named at once, the biggest of them first, and the room each name keeps round it. */
const NAMED = 7;
const BIGGEST_FIRST = [...PLACES].sort((a, b) => (b.r ?? 0) - (a.r ?? 0));
const ROOM = 9;

/** The lettering: names for the parts of her in sweeping capitals, the places you have been to, and in a paler ink those you have only seen from afar. `taken` is the boxes in use on paper: a name that will not fit is left off. */
export function letterMap(pen, scale, { found, seen }, taken = []) {
  const boxes = [...taken];
  const free = (a) => boxes.every((b) => a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const regions = [['THE HAIR', -716, 26, -Math.PI / 2, 30], ...COUNTIES.map(({ name, x, z }) => [name, x, z, 0, 24, true]), ['NIGHTSHIRT', -262, -70, 0, 26], ['SOUTH MEADOW', 330, 412, 0, 28], ['NORTH MEADOW', -80, -424, 0, 28], ['THE FOOT', 664, 116, Math.PI / 2, 28]];
  for (const [text, x, z, turn, size, onQuilt] of regions) {
    const [u, v] = toMap(x, z);
    pen.save();
    pen.translate(u * scale, v * scale);
    pen.rotate(turn);
    pen.font = `italic ${Math.round(size * scale)}px Georgia, serif`;
    if ('letterSpacing' in pen) pen.letterSpacing = `${Math.round(size * 0.28 * scale)}px`;
    pen.fillStyle = onQuilt ? 'rgba(255, 246, 226, 0.5)' : 'rgba(48, 30, 44, 0.42)';
    pen.fillText(text, 0, 0);
    if ('letterSpacing' in pen) pen.letterSpacing = '0px';
    pen.restore();
  }
  let named = 0;
  for (const place of BIGGEST_FIRST) {
    const beenTo = found.has(place.id);
    const known = beenTo || seen.has(place.id);
    const [u, v] = toMap(place.x, place.z);
    pen.beginPath();
    pen.arc(u * scale, v * scale, 4.2 * scale, 0, Math.PI * 2);
    pen.fillStyle = beenTo ? '#fff8e6' : 'rgba(255, 248, 230, 0.45)';
    pen.strokeStyle = INK;
    pen.lineWidth = 1.8 * scale;
    pen.fill();
    pen.stroke();
    if (!known || named >= NAMED) continue;
    const size = 27 * scale;
    pen.font = `700 ${Math.round(size)}px ${LETTERING}`;
    const label = place.name;
    const below = place.z < -400 || place.id === 'kneecap' ? 1 : -1;
    const half = pen.measureText(label).width / 2;
    const at = clamp(u * scale, half + 8, PORTRAIT.width * scale - half - 8);
    const side = place.z > 400 ? -1 : below;
    const around = (drop) => [at - half - ROOM * scale, drop - size * 0.45 - ROOM * scale, at + half + ROOM * scale, drop + size * 0.45 + ROOM * scale];
    const drop = [side * 19, side * -19].map((d) => (v + d) * scale).find((d) => free(around(d)));
    if (drop === undefined) continue;
    named += 1;
    boxes.push(around(drop));
    letter(pen, label, at, drop, size, beenTo ? '#5a4250' : '#957f8b', 'rgba(250, 240, 216, 0.85)');
  }
}
