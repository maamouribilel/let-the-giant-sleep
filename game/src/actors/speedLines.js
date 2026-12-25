// What a fast bed does to the air and the ground: thin lines of wind stream past it, and its wheels
// throw up fluff from whatever they roll over.
import * as THREE from 'three';
import { clamp } from '../util/math.js';
import { surfaceAt } from '../world/land.js';

const LINES = 46;
/** Metres a second: from here the lines begin to show, and here they are at their strongest. */
const FROM = 12;
const FULL = 22;
const AHEAD = 34;
const BEHIND = 12;
const FLUFF = { meadow: '#cfd98f', quilt: '#f3e3cf', felt: '#e7a592', pillow: '#ffffff', shirt: '#d5e2f2', cold: '#cfe0ff' };

export function createSpeedLines(scene, motes) {
  const material = new THREE.MeshBasicMaterial({ color: '#fff8e8', transparent: true, opacity: 0, depthWrite: false, fog: false });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, LINES);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  scene.add(mesh);
  const lines = Array.from({ length: LINES }, (_, i) => {
    const a = i * 2.39996;
    const out = 3.4 + (i / LINES) * 9;
    return { side: Math.cos(a) * out, up: 0.5 + Math.abs(Math.sin(a)) * out * 0.62, along: ((i * 7.31) % (AHEAD + BEHIND)) - BEHIND, long: 1.8 + ((i * 1.7) % 3) };
  });
  const place = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  let sinceFluff = 0;

  return {
    /** `bed` is moving on its own wheels or in the air; anything else, and the air is still. */
    step(dt, bed, moving, flying) {
      const speed = moving ? Math.abs(bed.speed) : 0;
      const strong = clamp((speed - FROM) / (FULL - FROM), 0, 1);
      material.opacity = strong * 0.62;
      mesh.visible = strong > 0.01;
      if (!mesh.visible) return;
      const [s, c] = [Math.sin(bed.heading), Math.cos(bed.heading)];
      turn.setFromAxisAngle(up, bed.heading);
      lines.forEach((line, i) => {
        line.along -= (speed + 9) * dt;
        if (line.along < -BEHIND) line.along += AHEAD + BEHIND;
        at.set(bed.x + s * line.along - c * line.side, bed.y + line.up, bed.z + c * line.along + s * line.side);
        size.set(0.035, 0.035, line.long * (0.5 + strong));
        mesh.setMatrixAt(i, place.compose(at, turn, size));
      });
      mesh.instanceMatrix.needsUpdate = true;
      sinceFluff += dt;
      if (flying || !bed.grounded || sinceFluff < 0.045) return;
      sinceFluff = 0;
      const fluff = FLUFF[surfaceAt(bed.x, bed.z).name];
      if (!fluff) return;
      for (const side of [-1, 1]) motes.burst(bed.x - s * 1.5 - c * side * 1.1, bed.y + 0.1, bed.z - c * 1.5 + s * side * 1.1, fluff, 2, 2.4);
    },
  };
}
