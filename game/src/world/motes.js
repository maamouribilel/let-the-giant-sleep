// Small things in the air. Most of them ride her breath, so you can see which way it runs from
// anywhere: petals and cotton fluff by day, fireflies at night. The rest are puffs and bursts.
import * as THREE from 'three';
import breath, { windAt } from '../giant/herBreath.js';
import { air } from '../render/dress.js';
import { heightAt } from './land.js';

const DRIFT = 420;
const PUFFS = 420;
const RANGE = 58;

const VERTEX = /* glsl */ `
attribute float aSize; attribute vec4 aTint; varying vec4 vTint; varying float vSpin; uniform float uTime, uHeight;
void main() {
  vTint = aTint;
  vSpin = uTime * (1.0 + fract(aSize * 77.0)) + aSize * 40.0;
  vec4 v = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * v;
  gl_PointSize = clamp(aSize * uHeight / -v.z, 0.0, 90.0);
}`;
const FRAGMENT = /* glsl */ `
varying vec4 vTint; varying float vSpin; uniform float uNight; uniform vec3 uSunColor, uFogColor;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float c = cos(vSpin), s = sin(vSpin);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float glow = vTint.a > 1.5 ? 1.0 : 0.0;
  p.y *= mix(1.7, 1.0, glow);
  float d = length(p) * 2.0;
  float a = mix(smoothstep(1.0, 0.8, d), pow(max(0.0, 1.0 - d), 2.0), glow) * fract(vTint.a + 0.0001);
  if (a < 0.01) discard;
  vec3 lit = vTint.rgb * (uFogColor * 0.7 + uSunColor * 0.75);
  gl_FragColor = vec4(mix(lit, vTint.rgb * 3.4, glow), a);
}`;

export function createMotes(scene) {
  const total = DRIFT + PUFFS;
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(total * 3);
  const size = new Float32Array(total);
  const tint = new Float32Array(total * 4);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 4));
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, uniforms: { uTime: air.uTime, uNight: air.uNight, uSunColor: air.uSunColor, uFogColor: air.uFogColor, uHeight: { value: 800 } } });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);

  const velocity = new Float32Array(total * 3);
  const life = new Float32Array(total);
  const floats = new Uint8Array(total);
  const petals = ['#ffd9de', '#fff3df', '#ffc7b0', '#ffffff'].map((c) => new THREE.Color(c));
  const firefly = new THREE.Color('#ffd76a');
  const color = new THREE.Color();
  const wind = { x: 0, z: 0 };
  let cursor = 0;

  const motes = {
    points,
    /** A handful of bits thrown from one spot. `airy` ones hang and ride the wind. */
    burst(x, y, z, hex, count, speed, airy = 0) {
      color.set(hex);
      for (let i = 0; i < count; i += 1) {
        const k = DRIFT + cursor;
        cursor = (cursor + 1) % PUFFS;
        const a = Math.random() * Math.PI * 2;
        const up = Math.random();
        position.set([x + Math.cos(a) * 0.4, y + up * 0.5, z + Math.sin(a) * 0.4], k * 3);
        velocity.set([Math.cos(a) * speed * Math.random(), up * speed * 0.9, Math.sin(a) * speed * Math.random()], k * 3);
        life[k] = airy ? 3 + Math.random() * 3 : 0.6 + Math.random() * 0.7;
        floats[k] = airy;
        size[k] = 0.16 + Math.random() * 0.2;
        tint.set([color.r, color.g, color.b, 0.95], k * 4);
      }
    },
    step(dt, focus, viewHeight) {
      material.uniforms.uHeight.value = viewHeight;
      const night = air.uNight.value;
      for (let i = 0; i < DRIFT; i += 1) {
        const p = i * 3;
        const glows = i % 3 === 0 ? night : 0;
        if (life[i] <= 0 || Math.abs(position[p] - focus.x) > RANGE || Math.abs(position[p + 2] - focus.z) > RANGE) {
          // Come in from the side the wind is blowing from, once the air is moving.
          const x = focus.x + (Math.random() * 2 - 1) * RANGE;
          const z = focus.z + (Math.random() * 2 - 1) * RANGE;
          position.set([x, Math.max(heightAt(x, z), focus.y - 20) + 0.6 + Math.random() ** 1.6 * 17, z], p);
          life[i] = 4 + Math.random() * 7;
          size[i] = 0.13 + Math.random() * 0.13;
        }
        life[i] -= dt;
        windAt(position[p], position[p + 2], wind);
        const flutter = breath.time * 1.7 + i;
        const carry = glows > 0.5 ? 1.5 : 13;
        position[p] += (wind.x * carry + Math.sin(flutter) * 0.9) * dt;
        position[p + 2] += (wind.z * carry + Math.cos(flutter * 0.8) * 0.9) * dt;
        position[p + 1] += (Math.sin(flutter * 1.3) * 0.8 - 0.12) * dt;
        const c = glows > 0.5 ? firefly : petals[i % 4];
        const seen = Math.min(1, life[i]) * (glows > 0.5 ? 0.5 + 0.49 * Math.sin(flutter * 1.4) : 0.85 * (1 - night * 0.55));
        tint.set([c.r, c.g, c.b, (glows > 0.5 ? 2 : 0) + Math.max(0, Math.min(0.98, seen))], i * 4);
        if (glows > 0.5) size[i] = 0.34;
      }
      for (let k = DRIFT; k < total; k += 1) {
        if (life[k] <= 0) {
          size[k] = 0;
          continue;
        }
        const p = k * 3;
        life[k] -= dt;
        if (floats[k]) {
          windAt(position[p], position[p + 2], wind);
          velocity[p] += (wind.x * 15 - velocity[p]) * 1.6 * dt;
          velocity[p + 2] += (wind.z * 15 - velocity[p + 2]) * 1.6 * dt;
          velocity[p + 1] += (0.9 - velocity[p + 1]) * 1.4 * dt;
        } else velocity[p + 1] -= 9 * dt;
        position[p] += velocity[p] * dt;
        position[p + 1] += velocity[p + 1] * dt;
        position[p + 2] += velocity[p + 2] * dt;
        tint[k * 4 + 3] = Math.min(0.95, life[k] * 1.6);
      }
      for (const name of ['position', 'aSize', 'aTint']) geometry.attributes[name].needsUpdate = true;
    },
  };
  return motes;
}
