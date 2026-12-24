// The night warden's map. It is drawn from the land itself, height by height and patch by patch, so
// what you see on paper is exactly what is out there: a portrait of her, seen from above.
import { BED } from '../giant/anatomy.js';
import { clamp, lerp, roundedBoxDistance, smoothstep, valueNoise } from '../util/math.js';
import { COLD, FELT, HAIR, heightAtRest, kindAt, MEADOW, PILLOW, PLUSH, QUILT, SHIRT, SKIN } from '../world/land.js';
import { patchColorAt } from '../world/groundPaint.js';
import { PLACES } from '../world/landmarks.js';
import { QUICK_COLOR, QUIET_COLOR } from '../route/trail.js';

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

/** Paint the portrait once. Takes about a fifth of a second. */
export function paintPortrait() {
  const canvas = document.createElement('canvas');
  canvas.width = PORTRAIT.width;
  canvas.height = PORTRAIT.height;
  const pen = canvas.getContext('2d');
  const image = pen.createImageData(PORTRAIT.width, PORTRAIT.height);
  const { data } = image;
  for (let v = 0; v < PORTRAIT.height; v += 1) {
    for (let u = 0; u < PORTRAIT.width; u += 1) {
      const [x, z] = fromMap(u + 0.5, v + 0.5);
      const k = (v * PORTRAIT.width + u) * 4;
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
        const wash = kind === FELT ? 0.92 : 0.84;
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
  pen.putImageData(image, 0, 0);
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

/** Both ways to the goal: the chosen one bold, the other thin. */
export function drawRoutes(pen, nav, scale, weight) {
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  for (const route of [nav.preferQuick ? nav.quiet : nav.quick, nav.chosen()]) {
    if (!route) continue;
    const chosen = route === nav.chosen();
    pen.setLineDash(chosen ? [] : [weight * 1.6, weight * 2]);
    pen.strokeStyle = 'rgba(40, 24, 40, 0.75)';
    pen.lineWidth = weight * (chosen ? 1.9 : 1.1);
    strokeLine(pen, route.points, scale);
    pen.strokeStyle = route.quick ? QUICK_COLOR : QUIET_COLOR;
    pen.lineWidth = weight * (chosen ? 1.15 : 0.6);
    strokeLine(pen, route.points, scale);
  }
  pen.setLineDash([]);
}

/** Which way Pim is facing: a cream arrowhead with a dark edge. */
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

/** The lettering: names for the parts of her in sweeping capitals, and the places you have found. `busy` is spots already taken, as [x, z, radius on paper]: a name that will not fit is left off. */
export function letterMap(pen, scale, found, busy = []) {
  const boxes = busy.map(([x, z, r]) => {
    const [u, v] = toMap(x, z);
    return [(u - r) * scale, (v - r) * scale, (u + r) * scale, (v + r) * scale];
  });
  const free = (a) => boxes.every((b) => a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const regions = [['THE HAIR', -716, 26, -Math.PI / 2, 23], ['THE GREAT QUILT', 260, 44, 0, 34], ['NIGHTSHIRT', -262, -70, 0, 21], ['LEFT KNEE', 330, -40, 0, 0], ['SOUTH MEADOW', 330, 412, 0, 21], ['NORTH MEADOW', -80, -424, 0, 21], ['THE FOOT', 664, 116, Math.PI / 2, 20]];
  for (const [text, x, z, turn, size] of regions) {
    if (size === 0) continue;
    const [u, v] = toMap(x, z);
    pen.save();
    pen.translate(u * scale, v * scale);
    pen.rotate(turn);
    pen.font = `italic ${Math.round(size * scale)}px Georgia, serif`;
    if ('letterSpacing' in pen) pen.letterSpacing = `${Math.round(size * 0.28 * scale)}px`;
    pen.fillStyle = 'rgba(48, 30, 44, 0.5)';
    pen.fillText(text, 0, 0);
    if ('letterSpacing' in pen) pen.letterSpacing = '0px';
    pen.restore();
  }
  for (const place of PLACES) {
    const known = found.has(place.id);
    const [u, v] = toMap(place.x, place.z);
    pen.beginPath();
    pen.arc(u * scale, v * scale, 4.2 * scale, 0, Math.PI * 2);
    pen.fillStyle = known ? '#fff8e6' : 'rgba(255, 248, 230, 0.45)';
    pen.strokeStyle = INK;
    pen.lineWidth = 1.8 * scale;
    pen.fill();
    pen.stroke();
    if (!known) continue;
    const size = Math.round(20 * scale);
    pen.font = `700 ${size}px "Iowan Old Style", Palatino, Georgia, serif`;
    const label = place.name;
    const below = place.z < -400 || place.id === 'kneecap' ? 1 : -1;
    pen.lineWidth = 4.5 * scale;
    pen.lineJoin = 'round';
    pen.strokeStyle = 'rgba(250, 240, 216, 0.9)';
    const half = pen.measureText(label).width / 2;
    const at = clamp(u * scale, half + 8, PORTRAIT.width * scale - half - 8);
    const side = place.z > 400 ? -1 : below;
    const around = (drop) => [at - half, drop - size * 0.45, at + half, drop + size * 0.45];
    const drop = [side * 15, side * -15, side * 34, side * -34].map((d) => (v + d) * scale).find((d) => free(around(d)));
    if (drop === undefined) continue;
    boxes.push(around(drop));
    pen.strokeText(label, at, drop);
    pen.fillStyle = INK;
    pen.fillText(label, at, drop);
  }
}

/** Compass, scale bar and title: the furniture of a proper map. */
export function furnishMap(pen, scale) {
  const s = scale;
  pen.fillStyle = INK;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `700 ${Math.round(50 * s)}px "Iowan Old Style", Palatino, Georgia, serif`;
  pen.fillText('The Sleeping Giant', 700 * s, 60 * s);
  pen.font = `italic ${Math.round(24 * s)}px "Iowan Old Style", Palatino, Georgia, serif`;
  pen.fillText('and all that is built on her, as surveyed by the night watch', 700 * s, 106 * s);
  pen.font = `italic ${Math.round(25 * s)}px Georgia, serif`;
  if ('letterSpacing' in pen) pen.letterSpacing = `${Math.round(13 * s)}px`;
  pen.fillStyle = 'rgba(48, 30, 44, 0.55)';
  pen.fillText('THE CLOUD SEA', 720 * s, 1072 * s);
  if ('letterSpacing' in pen) pen.letterSpacing = '0px';
  // Clouds, drawn the way old maps draw whales.
  pen.strokeStyle = 'rgba(48, 30, 44, 0.6)';
  pen.lineWidth = 2.2 * s;
  for (const [u, v, k] of [[380, 1070, 1], [1040, 1082, 0.8], [1240, 1056, 1.2], [180, 66, 0.9], [1230, 78, 1.1]]) {
    pen.beginPath();
    pen.arc((u - 26 * k) * s, v * s, 13 * k * s, Math.PI * 0.75, Math.PI * 1.75);
    pen.arc(u * s, (v - 10 * k) * s, 19 * k * s, Math.PI * 1.15, Math.PI * 1.95);
    pen.arc((u + 27 * k) * s, v * s, 12 * k * s, Math.PI * 1.3, Math.PI * 0.3);
    pen.closePath();
    pen.stroke();
  }
  pen.save();
  pen.translate(78 * s, 1066 * s);
  pen.strokeStyle = INK;
  pen.fillStyle = INK;
  pen.lineWidth = 1.6 * s;
  for (let i = 0; i < 4; i += 1) {
    pen.rotate(Math.PI / 2);
    pen.beginPath();
    pen.moveTo(0, -34 * s);
    pen.lineTo(6 * s, -6 * s);
    pen.lineTo(0, 0);
    pen.closePath();
    pen.fill();
    pen.beginPath();
    pen.moveTo(0, -34 * s);
    pen.lineTo(-6 * s, -6 * s);
    pen.lineTo(0, 0);
    pen.closePath();
    pen.stroke();
  }
  pen.font = `700 ${Math.round(17 * s)}px Georgia, serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('N', 0, -46 * s);
  pen.restore();

  pen.save();
  pen.translate(146 * s, 1086 * s);
  pen.fillStyle = INK;
  pen.font = `italic ${Math.round(15 * s)}px Georgia, serif`;
  pen.textAlign = 'left';
  pen.fillText('200 metres', 0, -10 * s);
  pen.fillRect(0, 0, 160 * s, 4 * s);
  for (const x of [0, 80, 158.4]) pen.fillRect(x * s, -4 * s, 1.8 * s, 12 * s);
  pen.restore();
}
