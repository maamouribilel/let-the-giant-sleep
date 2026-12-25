// The nap of the land close to you: meadow grass, quilt fuzz, stray hairs. One patch of tufts follows
// the player; the shader asks the ground what colour it is there and how long its nap should be, and
// leans every blade with her breath. Watching the grass is how you see the wind turn.
import * as THREE from 'three';
import { cloth } from '../render/dress.js';
import { seededRandom } from '../util/math.js';
import land, { GRID } from './land.js';
import { PAINT_GLSL } from './groundPaint.js';

const SPAN = 96;
const TUFTS = 34000;

function tuftGeometry() {
  const position = [];
  const blades = 4;
  for (let i = 0; i < blades; i += 1) {
    const a = (i / blades) * Math.PI * 2 + 0.4;
    const ox = Math.cos(a) * 0.13;
    const oz = Math.sin(a) * 0.13;
    const wx = -Math.sin(a) * 0.05;
    const wz = Math.cos(a) * 0.05;
    const h = 0.72 + 0.28 * ((i * 37) % 10) / 10;
    const lx = Math.cos(a) * 0.2;
    const lz = Math.sin(a) * 0.2;
    const left = [ox - wx, 0, oz - wz];
    const right = [ox + wx, 0, oz + wz];
    const midL = [ox - wx * 0.7 + lx * 0.3, h * 0.55, oz - wz * 0.7 + lz * 0.3];
    const midR = [ox + wx * 0.7 + lx * 0.3, h * 0.55, oz + wz * 0.7 + lz * 0.3];
    const tip = [ox + lx, h, oz + lz];
    position.push(...left, ...right, ...midR, ...left, ...midR, ...midL, ...midL, ...midR, ...tip);
  }
  return new Float32Array(position);
}

export function createGrass(scene, paint) {
  const geometry = new THREE.InstancedBufferGeometry();
  const blades = tuftGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(blades, 3));
  const up = new Float32Array(blades.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  geometry.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  const random = seededRandom(5);
  const seats = new Float32Array(TUFTS * 4);
  for (let i = 0; i < seats.length; i += 1) seats[i] = random();
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(seats, 4));
  geometry.instanceCount = TUFTS;

  const heightMap = new THREE.DataTexture(land.heights, GRID.cols, GRID.rows, THREE.RedFormat, THREE.FloatType);
  heightMap.needsUpdate = true;
  const centre = { value: new THREE.Vector2() };

  const material = cloth(
    { side: THREE.DoubleSide },
    {
      still: true,
      backlit: 0.75,
      uniforms: { ...paint, uHeights: { value: heightMap }, uCentre: centre },
      vertexHeader: /* glsl */ `
        attribute vec4 seat;
        uniform highp sampler2D uHeights;
        uniform vec2 uCentre;
        varying vec3 vTint;
        varying float vTip;
        ${PAINT_GLSL}
        float landHeight(vec2 p) {
          vec2 g = (p - GRID_MIN) / ${GRID.cell.toFixed(1)};
          ivec2 i = ivec2(floor(g));
          vec2 f = g - vec2(i);
          float a = texelFetch(uHeights, i, 0).r, b = texelFetch(uHeights, i + ivec2(1, 0), 0).r;
          float c = texelFetch(uHeights, i + ivec2(0, 1), 0).r, d = texelFetch(uHeights, i + ivec2(1, 1), 0).r;
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }`,
      shape: /* glsl */ `
        vec2 home = seat.xy * ${SPAN.toFixed(1)};
        home += ${SPAN.toFixed(1)} * floor((uCentre - home) / ${SPAN.toFixed(1)} + 0.5);
        float away = length(home - uCentre) / ${(SPAN / 2).toFixed(1)};
        Ground ground = paintGround(home, gridUv(home), 0.05, 0.15);
        vec4 kinds = texture2D(uSharesA, gridUv(home));
        float fur = texture2D(uSharesC, gridUv(home)).b;
        float nap = mix(0.72, 0.24, kinds.r) * mix(1.0, 1.6, kinds.b) * mix(1.0, 0.75, fur);
        float size = nap * ground.grass * (0.65 + 0.7 * seat.z) * smoothstep(1.0, 0.72, away);
        size *= step(0.16, ground.grass) * step(seat.w, 0.35 + ground.grass);
        float ca = cos(seat.z * 40.0), sa = sin(seat.z * 40.0);
        vec3 blade = vec3(transformed.x * ca - transformed.z * sa, transformed.y, transformed.x * sa + transformed.z * ca) * vec3(1.15, 1.0, 1.15);
        vTip = blade.y;
        float gustiness = sin(uTime * 2.6 + home.x * 0.22 + home.y * 0.18) * 0.22 + sin(uTime * 4.7 + home.x * 0.6) * 0.1;
        vec2 push = windFrom(home) * (0.95 + gustiness) + gustiness * 0.4;
        blade.xz += push * blade.y * blade.y * 0.85;
        blade.y *= 1.0 - 0.28 * dot(push, push) * blade.y;
        transformed = blade * size;
        transformed += vec3(home.x, landHeight(home) + chestLift(home) - 0.03, home.y);
        vTint = ground.color;`,
      header: 'varying vec3 vTint;\nvarying float vTip;',
      color: 'diffuseColor.rgb = vTint * mix(0.62, 1.42, vTip);',
    },
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return {
    mesh,
    /** The land has changed: read its heights again. */
    regrow() {
      heightMap.needsUpdate = true;
    },
    step(focus) {
      centre.value.set(focus.x, focus.z);
    },
  };
}
