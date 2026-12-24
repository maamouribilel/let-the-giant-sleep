// The evening. Night does not fall on a clock here: it deepens one step each time a trouble is
// settled, from a low gold sun to a sky full of stars. This file holds the six skies and blends
// between them, and it owns the one light that is the sun, and later the moon.
import * as THREE from 'three';
import { air } from '../render/dress.js';
import { clamp, damp, lerp, smoothstep } from '../util/math.js';

const hour = (o) => ({
  ...o,
  light: new THREE.Vector3(...o.light).normalize(),
  colors: Object.fromEntries(Object.entries(o.colors).map(([k, hex]) => [k, new THREE.Color(hex)])),
});

/** `light` points toward the sun or moon. Strengths are in the renderer's linear units. */
export const HOURS = [
  hour({ name: 'Golden hour', light: [-0.72, 0.36, 0.56], sun: 4.6, sky: 1.15, stars: 0, moon: 0, fog: 0.00046,
    colors: { sun: '#ffbf78', high: '#2f6fb8', mid: '#86b4cf', low: '#ffc79c', glow: '#ff9d62', sky: '#8fb0de', bounce: '#c0935c', fog: '#a9b1cf', fogSun: '#ffbf86', cloud: '#fff1e0', cloudShade: '#a98bb4' } }),
  hour({ name: 'Last light', light: [-0.82, 0.26, 0.48], sun: 4.3, sky: 1.1, stars: 0, moon: 0, fog: 0.00052,
    colors: { sun: '#ffa055', high: '#3560a8', mid: '#b99cbd', low: '#ffb07c', glow: '#ff7f48', sky: '#969dd2', bounce: '#c08660', fog: '#ab99c0', fogSun: '#ffa672', cloud: '#ffd9bd', cloudShade: '#9a74a4' } }),
  hour({ name: 'Rose dusk', light: [-0.88, 0.15, 0.3], sun: 2.9, sky: 1.2, stars: 0.12, moon: 0, fog: 0.00092,
    colors: { sun: '#ff7f62', high: '#3d4f93', mid: '#a878a8', low: '#ff9a86', glow: '#ff6f5a', sky: '#9a8bc6', bounce: '#a9707c', fog: '#a57fa8', fogSun: '#ff9c80', cloud: '#ffb9a8', cloudShade: '#85609a' } }),
  hour({ name: 'Violet hour', light: [0.42, 0.52, 0.5], sun: 1.0, sky: 1.15, stars: 0.5, moon: 0.7, fog: 0.00094,
    colors: { sun: '#b9b4ff', high: '#23296b', mid: '#5b4b94', low: '#c07a9e', glow: '#e58a8a', sky: '#7f7cc8', bounce: '#6b5a92', fog: '#6c5f9c', fogSun: '#b58ab4', cloud: '#a78cc4', cloudShade: '#4c4180' } }),
  hour({ name: 'Moonrise', light: [0.4, 0.62, 0.52], sun: 1.35, sky: 1.0, stars: 0.85, moon: 1, fog: 0.0009,
    colors: { sun: '#a9c4ff', high: '#101a48', mid: '#2b3a7c', low: '#6a6fae', glow: '#7f7fc0', sky: '#6379c0', bounce: '#46508a', fog: '#46558f', fogSun: '#6d7cba', cloud: '#8597cf', cloudShade: '#2c3568' } }),
  hour({ name: 'Deep night', light: [0.34, 0.7, 0.5], sun: 1.6, sky: 0.98, stars: 1, moon: 1, fog: 0.00082,
    colors: { sun: '#a4c9ff', high: '#0a1236', mid: '#1c3468', low: '#3f7391', glow: '#5fa3a8', sky: '#5478bd', bounce: '#3a5686', fog: '#33527f', fogSun: '#5c8fae', cloud: '#7ea3cc', cloudShade: '#223462' } }),
];

const now = {
  sunDir: new THREE.Vector3(),
  colors: Object.fromEntries(Object.keys(HOURS[0].colors).map((k) => [k, new THREE.Color()])),
  stars: 0,
  moon: 0,
};

export function createEvening(scene) {
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.35;
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 2.2;
  const box = sun.shadow.camera;
  box.left = -85;
  box.right = 85;
  box.top = 85;
  box.bottom = -85;
  box.near = 20;
  box.far = 700;
  scene.add(sun, sun.target);
  const sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(sky);

  const evening = { now, sun, position: 0, target: 0, from: 0 };

  /** How far along the evening is: 0 golden hour, 5 deep night. `instant` skips the slow change. */
  evening.settle = (hourIndex, instant = false) => {
    evening.target = clamp(hourIndex, 0, HOURS.length - 1);
    if (instant) evening.position = evening.target;
  };

  evening.step = (dt, focus) => {
    if (evening.position !== evening.target) {
      const next = damp(evening.position, evening.target, 0.55, dt);
      evening.position = Math.abs(next - evening.target) < 0.004 ? evening.target : next;
    }
    const i = Math.min(HOURS.length - 2, Math.floor(evening.position));
    const t = evening.position - i;
    const a = HOURS[i];
    const b = HOURS[i + 1];
    for (const key of Object.keys(now.colors)) now.colors[key].lerpColors(a.colors[key], b.colors[key], t);
    now.stars = lerp(a.stars, b.stars, t);
    now.moon = lerp(a.moon, b.moon, t);

    // When the light changes from sun to moon it must not swing across the sky: it fades out, moves, fades in.
    const swap = a.light.dot(b.light) < 0.5;
    if (swap) now.sunDir.copy(t < 0.5 ? a.light : b.light);
    else now.sunDir.lerpVectors(a.light, b.light, t).normalize();
    const dip = swap ? smoothstep(0, 0.5, Math.abs(t - 0.5)) : 1;

    air.uSunDir.value.copy(now.sunDir);
    air.uFogColor.value.copy(now.colors.fog);
    air.uFogSun.value.copy(now.colors.fogSun);
    air.uFog.value.x = lerp(a.fog, b.fog, t);
    air.uNight.value = smoothstep(2, 4.2, evening.position);
    const strength = lerp(a.sun, b.sun, t) * dip;
    sun.color.copy(now.colors.sun);
    sun.intensity = strength;
    air.uSunColor.value.copy(now.colors.sun).multiplyScalar(strength * 0.3);
    sky.color.copy(now.colors.sky);
    sky.groundColor.copy(now.colors.bounce);
    sky.intensity = lerp(a.sky, b.sky, t);

    // The shadow box follows whoever is playing, in whole texels so edges do not crawl.
    const texel = 170 / 2048;
    const cx = Math.round(focus.x / texel / 4) * texel * 4;
    const cz = Math.round(focus.z / texel / 4) * texel * 4;
    sun.target.position.set(cx, focus.y, cz);
    sun.position.set(cx, focus.y, cz).addScaledVector(now.sunDir, 330);
  };

  return evening;
}
