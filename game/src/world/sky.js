// Everything that is not land: the painted sky with its sun, moon, stars and northern lights, and
// the sea of cloud the bed floats on.
import * as THREE from 'three';
import { AIR_GLSL, air } from '../render/dress.js';
import { seededRandom } from '../util/math.js';

const NOISE = /* glsl */ `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(7.3, 1.9); a *= 0.5; } return s; }
`;

function skyDome(evening) {
  const { colors } = evening.now;
  const uniforms = {
    ...air,
    uHigh: { value: colors.high }, uMid: { value: colors.mid }, uLow: { value: colors.low }, uGlow: { value: colors.glow },
    uCloud: { value: colors.cloud }, uCloudShade: { value: colors.cloudShade }, uSunTint: { value: colors.sun },
    uStars: { value: 0 }, uMoon: { value: 0 }, uAurora: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      ${AIR_GLSL}
      ${NOISE}
      uniform vec3 uHigh, uMid, uLow, uGlow, uCloud, uCloudShade, uSunTint;
      uniform float uStars, uMoon, uAurora;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.2, up));
        c = mix(c, uHigh, smoothstep(0.12, 0.72, up));
        float s = max(dot(d, uSunDir), 0.0);
        float day = 1.0 - uMoon;
        vec3 west = normalize(vec3(-0.86, 0.12, 0.36));
        float afterglow = pow(max(dot(normalize(vec3(d.x, d.y * 2.4, d.z)), west), 0.0), 3.0);
        c = mix(c, uGlow, afterglow * 0.62 * (1.0 - smoothstep(0.0, 0.42, up)));
        c += uSunTint * (pow(s, 9.0) * 0.18 + pow(s, 90.0) * 0.5) * day;
        c += uSunTint * smoothstep(0.99935, 0.9997, s) * 9.0 * day;

        // stars, in cells on the sky so they keep still
        if (uStars > 0.01) {
          vec2 sp = vec2(atan(d.z, d.x) * 34.0, d.y * 60.0);
          for (int k = 0; k < 2; k++) {
            vec2 cell = floor(sp), f = fract(sp) - 0.5;
            float h = hash21(cell + float(k) * 71.0);
            vec2 off = vec2(hash21(cell + 3.1), hash21(cell + 9.7)) * 0.6 - 0.3;
            float r = length((f - off) * vec2(max(sqrt(1.0 - d.y * d.y), 0.15), 1.0));
            float tw = 0.7 + 0.3 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
            c += vec3(0.85, 0.92, 1.0) * smoothstep(0.09 + 0.05 * h, 0.0, r) * step(0.72, h) * tw * uStars * smoothstep(0.02, 0.25, up) * 1.6;
            sp = sp * 1.7 + 13.0;
          }
          float milk = fbm(vec2(d.x * 2.0 + d.z, d.y * 3.0 - d.z) * 2.2);
          c += vec3(0.22, 0.27, 0.46) * smoothstep(0.45, 0.85, milk) * uStars * smoothstep(0.1, 0.6, up) * 0.55;
        }
        // the moon, a button with four holes
        if (uMoon > 0.01) {
          vec3 mr = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
          vec3 mu = cross(mr, uSunDir);
          vec2 m = vec2(dot(d, mr), dot(d, mu)) / 0.052;
          float r = length(m);
          if (s > 0.9) {
            float disc = smoothstep(1.0, 0.96, r);
            float ring = smoothstep(0.09, 0.03, abs(r - 0.78));
            vec2 hole = abs(m) - 0.21;
            float holes = smoothstep(0.13, 0.09, length(hole));
            vec3 face = vec3(1.0, 0.96, 0.84) * (0.9 - 0.25 * ring + 0.12 * vnoise(m * 5.0));
            c = mix(c, mix(face * 1.7, uHigh * 1.4, holes * 0.8), disc * uMoon);
          }
          c += uSunTint * (pow(s, 40.0) * 0.22 + pow(s, 7.0) * 0.06) * uMoon;
        }
        // thin streaks of cloud, combed by her breath
        vec2 cp = d.xz / (up + 0.16);
        float streak = fbm(cp * vec2(0.55, 1.5) + vec2(uTime * 0.006 + uFlow * 0.01, 0.0));
        float veil = smoothstep(0.5, 0.86, streak) * smoothstep(0.02, 0.2, up) * smoothstep(0.95, 0.45, up);
        vec3 lit = mix(uCloudShade, uCloud, smoothstep(0.5, 0.95, streak + s * 0.25));
        c = mix(c, lit, veil * (0.72 - 0.4 * uNight));
        // northern lights, for the last hours
        if (uAurora > 0.01) {
          vec2 way = d.xz / max(length(d.xz), 0.001); // a point on the horizon, not an angle: an angle has a seam
          float fold = fbm(way * 2.4 + vec2(uTime * 0.02, uTime * 0.03)) * 0.42;
          float curtain = smoothstep(0.0, 0.1, up - 0.1 - fold * 0.7) * smoothstep(0.62, 0.0, up - 0.1 - fold * 0.7);
          float rays = 0.45 + 0.55 * vnoise(way * 34.0 + fold * 12.0 + uTime * 0.2);
          vec3 hue = mix(vec3(0.12, 0.95, 0.62), vec3(0.55, 0.28, 0.95), smoothstep(0.05, 0.5, up - fold * 0.6));
          c += hue * curtain * rays * uAurora * 0.5 * smoothstep(0.2, 0.75, vnoise(way * 1.8 + vec2(4.0, uTime * 0.04)) + 0.22);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return { dome, uniforms };
}

/** The cloud sea: a wide sheet billowing in the shader, and heaps of round cloud where it meets the bed. */
function cloudSea(evening) {
  const { colors } = evening.now;
  const uniforms = { ...air, uCloud: { value: colors.cloud }, uCloudShade: { value: colors.cloudShade }, uGlow: { value: colors.glow } };
  const billow = /* glsl */ `
    float billow(vec2 p) {
      vec2 q = p * 0.0052 + vec2(uTime * 0.004, uTime * 0.0022);
      float n = 1.0 - abs(fbm(q) * 2.0 - 1.0);
      return n * n * 46.0 + fbm(q * 3.7) * 16.0;
    }`;
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(5200, 5200, 220, 220).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `${AIR_GLSL}${NOISE}${billow}
        varying vec3 vWorld; varying float vBump;
        void main() {
          vec3 p = position;
          vBump = billow(p.xz);
          p.y += vBump + smoothstep(60.0, 0.0, bedEdge(p.xz)) * -30.0;
          vWorld = p + vec3(0.0, modelMatrix[3].y, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: `${AIR_GLSL}${NOISE}${billow}
        uniform vec3 uCloud, uCloudShade, uGlow;
        varying vec3 vWorld; varying float vBump;
        void main() {
          float e = 9.0;
          float h = billow(vWorld.xz);
          vec3 n = normalize(vec3(h - billow(vWorld.xz + vec2(e, 0.0)), e, h - billow(vWorld.xz + vec2(0.0, e))));
          float lit = clamp(dot(n, normalize(uSunDir + vec3(0.0, 0.25, 0.0))) * 0.75 + 0.25, 0.0, 1.0);
          vec3 c = mix(uCloudShade, uCloud, lit * smoothstep(2.0, 48.0, h) * 0.8 + 0.2 * lit);
          vec3 v = normalize(vWorld - cameraPosition);
          c += uGlow * pow(max(dot(v, uSunDir), 0.0), 6.0) * 0.4 * (1.0 - uNight);
          gl_FragColor = vec4(throughAir(c, vWorld), 1.0);
        }`,
    }),
  );
  sheet.position.y = -66;
  sheet.frustumCulled = false;

  const random = seededRandom(88);
  const puffs = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 3),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `${AIR_GLSL}${NOISE}
        varying vec3 vWorld; varying vec3 vN;
        void main() {
          vec3 seat = instanceMatrix[3].xyz;
          vec3 p = position;
          float lump = vnoise(p.xy * 2.1 + seat.xz * 0.1) + vnoise(p.yz * 2.6 + seat.zx * 0.1);
          vec4 w = instanceMatrix * vec4(p * (0.72 + 0.3 * lump), 1.0);
          w.y += sin(uTime * 0.22 + seat.x * 0.02 + seat.z * 0.017) * 3.0;
          vWorld = w.xyz;
          vN = normalize(mat3(instanceMatrix) * p);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `${AIR_GLSL}
        uniform vec3 uCloud, uCloudShade, uGlow;
        varying vec3 vWorld; varying vec3 vN;
        void main() {
          vec3 n = normalize(vN);
          vec3 v = normalize(vWorld - cameraPosition);
          float lit = clamp(dot(n, uSunDir) * 0.55 + 0.45, 0.0, 1.0);
          vec3 c = mix(uCloudShade, uCloud, lit * (0.5 + 0.5 * smoothstep(-52.0, 0.0, vWorld.y)));
          c += uCloud * pow(1.0 - max(dot(n, -v), 0.0), 3.0) * max(dot(v, uSunDir), 0.0) * 0.5;
          gl_FragColor = vec4(throughAir(c, vWorld), 1.0);
        }`,
    }),
    240,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < puffs.count; i += 1) {
    const a = random() * Math.PI * 2;
    const out = 60 + random() ** 2 * 520;
    const k = 1 / Math.max(Math.abs(Math.cos(a)) / 790, Math.abs(Math.sin(a)) / 480);
    const size = 24 + random() * 46;
    m.makeScale(size * (1.1 + random() * 0.8), size * 0.62, size * (1 + random() * 0.6));
    m.setPosition(Math.cos(a) * (k + out), -56 + random() * 12, Math.sin(a) * (k + out));
    puffs.setMatrixAt(i, m);
  }
  puffs.frustumCulled = false;
  return [sheet, puffs];
}

export function createSky(scene, evening) {
  const { dome, uniforms } = skyDome(evening);
  scene.add(dome, ...cloudSea(evening));
  return {
    /** `aurora` is 0 to 1: it is lit for the end of the night. */
    step(aurora) {
      uniforms.uStars.value = evening.now.stars;
      uniforms.uMoon.value = evening.now.moon;
      uniforms.uAurora.value = aurora;
    },
  };
}
