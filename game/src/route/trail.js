// The chosen route, shown in the world: a string of little lights hung just above the ground ahead of
// you, teal for the quiet way and amber for the quick one, and a tall soft beam over where it ends.
import * as THREE from 'three';
import { cloth } from '../render/dress.js';
import { ball, tube } from '../render/shapes.js';
import { smoothstep } from '../util/math.js';
import { heightAt, underHerFace } from '../world/land.js';

const LIGHTS = 64;
const GAP = 7;
export const QUIET_COLOR = '#4fe0c8';
export const QUICK_COLOR = '#ff8a1c';

export function createTrail(scene) {
  const tint = { value: new THREE.Color(QUIET_COLOR) };
  const lights = new THREE.InstancedMesh(ball(0.36, 1), cloth({ color: '#ffffff' }, {
    still: true,
    uniforms: { uTint: tint },
    header: 'uniform vec3 uTint;',
    // Pale only at the very middle and deep at the rim: a lamp on dark grass, and still a colour on pale cloth.
    color: 'vec3 lampEye = normalize(cameraPosition - vWorld); vec3 lampNormal = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); float lampCore = pow(max(dot(lampEye, lampNormal), 0.0), 3.0); diffuseColor.rgb = uTint * 0.3; emissiveExtra += mix(uTint * 0.9, mix(uTint, vec3(1.0), 0.25) * 2.2, lampCore * lampCore);',
  }), LIGHTS);
  lights.frustumCulled = false;
  scene.add(lights);

  const beam = new THREE.Mesh(
    tube(1.6, 1.6, 150, 20, true).translate(0, 75, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTint: tint, uTime: { value: 0 } },
      vertexShader: 'varying float vUp; varying vec3 vN; varying vec3 vV; void main() { vUp = position.y / 150.0; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform vec3 uTint; uniform float uTime; varying float vUp; varying vec3 vN; varying vec3 vV; void main() { float core = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float up = pow(max(1.0 - vUp, 0.0), 1.6); gl_FragColor = vec4(uTint * core * up * (0.75 + 0.12 * sin(uTime * 2.0 - vUp * 30.0)), 1.0); }',
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.frustumCulled = false;
  scene.add(beam);

  const matrix = new THREE.Matrix4();
  /** `tall` is how much of its full height the beam stands to. */
  const trail = { route: null, nearest: 0, tall: 1 };

  trail.show = (route) => {
    trail.route = route;
    trail.nearest = 0;
    if (route) {
      const end = route.points[route.points.length - 1];
      trail.tall = underHerFace(end.x, end.z) ? 0.3 : 1;
    }
    lights.visible = route !== null;
    beam.visible = route !== null;
    if (route) tint.value.set(route.quick ? QUICK_COLOR : QUIET_COLOR);
  };

  /** Keep the lights ahead of whoever is following it. Returns metres off the route and metres still to go. */
  trail.step = (time, x, z) => {
    const route = trail.route;
    if (!route) return null;
    const { points } = route;
    let best = 1e9;
    const from = Math.max(0, trail.nearest - 20);
    for (let i = from; i < Math.min(points.length, trail.nearest + 60); i += 1) {
      const d = Math.hypot(points[i].x - x, points[i].z - z);
      if (d < best) {
        best = d;
        trail.nearest = i;
      }
    }
    const here = points[trail.nearest].at;
    const first = Math.floor(here / GAP) + 1;
    for (let i = 0; i < LIGHTS; i += 1) {
      const at = (first + i) * GAP;
      const p = points[Math.round(at / 4)];
      if (!p) {
        matrix.makeScale(0, 0, 0);
      } else {
        const pulse = 0.75 + 0.45 * Math.max(0, Math.sin(time * 4 - (first + i) * 0.55));
        const size = smoothstep(2, 14, at - here) * smoothstep(LIGHTS * GAP, LIGHTS * GAP - 120, at - here) * pulse * (1 + (at - here) * 0.016);
        matrix.makeScale(size, size, size).setPosition(p.x, heightAt(p.x, p.z) + 1.25 + Math.sin(time * 1.6 + (first + i)) * 0.16, p.z);
      }
      lights.setMatrixAt(i, matrix);
    }
    lights.instanceMatrix.needsUpdate = true;
    const end = points[points.length - 1];
    const gone = Math.hypot(end.x - x, end.z - z);
    beam.position.set(end.x, heightAt(end.x, end.z) - 1, end.z);
    beam.scale.set(1 + gone * 0.004, trail.tall, 1 + gone * 0.004);
    beam.visible = gone > 9;
    beam.material.uniforms.uTime.value = time;
    return { off: best, left: points[points.length - 1].at - here, gone };
  };
  trail.show(null);
  return trail;
}
