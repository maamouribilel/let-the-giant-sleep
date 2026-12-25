// Every way sewn onto the world: a running stitch of light along each of them, teal for the quiet way, amber
// for the quick one and lilac for the ride on her hand, which leaps through the air between two stretches of
// ground. The one you follow is brightest, and a tall soft beam stands over where it ends.
import * as THREE from 'three';
import { cloth } from '../render/dress.js';
import { ball, tube } from '../render/shapes.js';
import { clamp, smoothstep } from '../util/math.js';
import { heightAt, underHerFace } from '../world/land.js';

const MOST = 120;
/** How far apart the stitches are, by how far off they are: [metres away, metres apart]. */
const SPACING = [[140, 7], [420, 14], [1e9, 28]];
export const QUIET_COLOR = '#2fe6cf';
export const QUICK_COLOR = '#ffa012';
export const RIDE_COLOR = '#c9a2ff';
/** How high the ride goes, in metres, and how many stitches of it hang in the air. */
const LEAP = 96;
const LEAPING = 26;

const LAMP_GLSL = /* glsl */ `
  vec3 lampEye = normalize(cameraPosition - vWorld);
  vec3 lampNormal = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
  float lampCore = pow(max(dot(lampEye, lampNormal), 0.0), 2.0);
  diffuseColor.rgb = uTint * 0.25;
  emissiveExtra += mix(uTint * 0.75, mix(uTint, vec3(1.0), 0.3) * 1.9, lampCore) * uGlow;`;

export function createTrail(scene) {
  const stitch = ball(1, 2).scale(0.46, 0.34, 1.55);
  const rim = stitch.clone().scale(1.42, 1.5, 1.13);
  const dark = new THREE.MeshBasicMaterial({ color: '#2a1628', side: THREE.BackSide });
  const line = (color) => {
    const uniforms = { uTint: { value: new THREE.Color(color) }, uGlow: { value: 1 } };
    const mesh = new THREE.InstancedMesh(stitch, cloth({ color: '#ffffff' }, { still: true, uniforms, header: 'uniform vec3 uTint; uniform float uGlow;', color: LAMP_GLSL }), MOST);
    mesh.frustumCulled = false;
    mesh.visible = false;
    // A dark edge, so that they stand out on any patch: the same stitches a size up, seen from inside.
    const edge = new THREE.InstancedMesh(rim, dark, MOST);
    edge.instanceMatrix = mesh.instanceMatrix;
    edge.frustumCulled = false;
    mesh.add(edge);
    scene.add(mesh);
    return { mesh, edge, uniforms, route: null, nearest: 0 };
  };
  const quiet = line(QUIET_COLOR);
  const quick = line(QUICK_COLOR);
  const ride = line(RIDE_COLOR);
  /** The rest of the ride, from where her hand comes down. */
  const beyond = line(RIDE_COLOR);
  const leap = line(RIDE_COLOR);
  leap.mesh.count = LEAPING;
  leap.edge.count = LEAPING;

  const beamTint = { value: new THREE.Color(QUIET_COLOR) };
  const beam = new THREE.Mesh(
    tube(1.6, 1.6, 150, 20, true).translate(0, 75, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTint: beamTint, uTime: { value: 0 } },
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

  let followed = null;
  let tall = 1;
  const trail = {};

  /** Sew on the ways { quiet, quick, ride }, `chosen` being the one to follow. Any of them may be missing. */
  trail.show = (ways, chosen) => {
    const over = ways.ride ? { points: ways.ride.after } : null;
    leap.route = ways.ride ?? null;
    leap.mesh.visible = Boolean(over);
    leap.uniforms.uGlow.value = ways.ride && ways.ride === chosen ? 1.15 : 0.8;
    for (const [way, route] of [[quiet, ways.quiet ?? null], [quick, ways.quick ?? null], [ride, ways.ride ?? null], [beyond, over]]) {
      if (way.route !== route) way.nearest = 0;
      way.route = route;
      way.mesh.visible = Boolean(route);
      way.uniforms.uGlow.value = route === chosen ? 1.15 : 0.95;
      if (route && route === chosen) followed = way;
    }
    if (!chosen) followed = null;
    beam.visible = Boolean(chosen);
    if (!chosen) return;
    const end = chosen.points[chosen.points.length - 1];
    tall = underHerFace(end.x, end.z) ? 0.3 : 1;
    beamTint.value.set(chosen.ride ? RIDE_COLOR : chosen.quick ? QUICK_COLOR : QUIET_COLOR);
  };

  const matrix = new THREE.Matrix4();
  const ahead = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const across = new THREE.Vector3();
  const size = new THREE.Vector3();
  const lift = new THREE.Vector3();

  /** The stitches that hang in the air, from where you climb on to where she sets you down: finer close by, and until you choose them. */
  function hang(x0, z0) {
    const { up: [ax, az], down: [bx, bz] } = leap.route;
    const bold = followed === ride ? 1 : 0.68;
    const spot = (t) => [ax + (bx - ax) * t, heightAt(ax, az) * (1 - t) + heightAt(bx, bz) * t + 4 * LEAP * t * (1 - t), az + (bz - az) * t];
    for (let i = 0; i < LEAPING; i += 1) {
      const t = (i + 0.7) / (LEAPING + 0.4);
      const [x, y, z] = spot(t);
      const [nx, ny, nz] = spot(t + 0.01);
      ahead.set(nx - x, ny - y, nz - z).normalize();
      across.crossVectors(up, ahead).normalize();
      const big = bold * Math.min(4.2, 1 + Math.hypot(x - x0, y - heightAt(x0, z0), z - z0) * 0.0066);
      size.set(big, big, big * 1.1);
      matrix.makeBasis(across, lift.crossVectors(ahead, across), ahead).scale(size).setPosition(x, y, z);
      leap.mesh.setMatrixAt(i, matrix);
    }
    leap.mesh.instanceMatrix.needsUpdate = true;
  }

  function sew(way, time, x, z) {
    const { points } = way.route;
    let best = 1e9;
    for (let i = Math.max(0, way.nearest - 20); i < Math.min(points.length, way.nearest + 60); i += 1) {
      const d = Math.hypot(points[i].x - x, points[i].z - z);
      if (d < best) {
        best = d;
        way.nearest = i;
      }
    }
    const here = way === beyond ? -8 : points[way.nearest].at;
    const total = points[points.length - 1].at;
    const lead = way === followed ? 1 : 0.92;
    let n = 0;
    let at = 0;
    for (const [reach, apart] of SPACING) {
      for (at = Math.max(Math.ceil((here + 2) / apart) * apart, Math.ceil(at / apart) * apart); at < Math.min(total, here + reach) && n < MOST; at += apart) {
        const p = points[Math.min(points.length - 2, Math.round(at / 4))];
        const q = points[Math.min(points.length - 1, Math.round(at / 4) + 1)];
        const y = heightAt(p.x, p.z);
        ahead.set(q.x - p.x, heightAt(q.x, q.z) - y, q.z - p.z).normalize();
        across.crossVectors(up, ahead).normalize();
        const far = Math.hypot(p.x - x, p.z - z);
        const big = lead * (1.12 + 0.25 * Math.max(0, Math.sin(time * 4 - (at / 7) * 0.55))) * (0.5 + 0.5 * smoothstep(8, 46, far)) * (1 + clamp(far - 20, 0, 1200) * 0.0148) * smoothstep(1.5, 9, at - here);
        size.set(big, big, big * Math.min(way === followed ? 1.25 : 1, 7 / apart + (way === followed ? 0.7 : 0.35)));
        matrix.makeBasis(across, lift.crossVectors(ahead, across), ahead).scale(size).setPosition(p.x, y + 0.42 + big * 0.18, p.z);
        way.mesh.setMatrixAt(n, matrix);
        n += 1;
      }
    }
    way.mesh.count = n;
    way.edge.count = n;
    way.mesh.instanceMatrix.needsUpdate = true;
    return { off: best, left: total - here };
  }

  /** Keep the stitches ahead of whoever is following them. Returns metres off the way followed and metres still to go. */
  trail.step = (time, x, z) => {
    let progress = null;
    for (const way of [quiet, quick, ride, beyond]) {
      if (!way.route) continue;
      const seen = sew(way, time, x, z);
      if (way === followed) progress = seen;
    }
    if (leap.route) hang(x, z);
    if (!followed) return null;
    const { points } = followed.route;
    const end = points[points.length - 1];
    const gone = Math.hypot(end.x - x, end.z - z);
    beam.position.set(end.x, heightAt(end.x, end.z) - 1, end.z);
    beam.scale.set(1 + gone * 0.004, tall, 1 + gone * 0.004);
    beam.visible = gone > 9;
    beam.material.uniforms.uTime.value = time;
    return { ...progress, gone };
  };
  trail.show({}, null);
  return trail;
}
