// What tells you, from a mile off, that the hill in front of you is a hand: five fingernails, and the string
// of wooden beads she wears round that wrist. They lie on the land when she does, and fly when she reaches.
import * as THREE from 'three';
import { cloth, shadowCloth } from '../render/dress.js';
import { heightAtRest, slopeAt } from '../world/land.js';
import { fingerTips } from './armAsLand.js';
import { handToPlan } from './sevenHandRests.js';

const BEADS = 17;
const COLORS = ['#c93a34', '#f6ead0', '#1f8f84', '#e3a93c'];
/** How far up the arm from the wrist she wears them, and how thick the wrist is there. */
const WORN_AT = -15;
const WRIST = 29.5;

export function createNailsAndBeads(scene, hand) {
  const wood = cloth({ color: '#ffffff' }, { still: true, backlit: 0.08 });
  const horn = cloth({ color: '#ffe3d6' }, { still: true });
  const shadow = shadowCloth({ still: true });
  const string = (parent) => {
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), wood, BEADS);
    for (let i = 0; i < BEADS; i += 1) beads.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]));
    beads.frustumCulled = false;
    beads.castShadow = true;
    beads.customDepthMaterial = shadow;
    parent.add(beads);
    return beads;
  };
  const worn = string(hand);
  const laid = string(scene);
  const nails = Array.from({ length: 5 }, () => {
    const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), horn);
    nail.castShadow = false;
    scene.add(nail);
    return nail;
  });

  const matrix = new THREE.Matrix4();
  // Round the wrist, for when it is in the air.
  for (let i = 0; i < BEADS; i += 1) {
    const a = (i / BEADS) * Math.PI * 2;
    worn.setMatrixAt(i, matrix.makeScale(5.9, 5.9, 5.9).setPosition(WORN_AT, Math.cos(a) * WRIST, Math.sin(a) * WRIST));
  }

  const along = new THREE.Vector3();
  const across = new THREE.Vector3();
  const up = new THREE.Vector3();
  return {
    /** Lay them on the land at a place where her hand now lies, or take them off it (null). */
    lay(rest) {
      laid.visible = Boolean(rest);
      worn.visible = !rest;
      for (const nail of nails) nail.visible = false;
      if (!rest) return;
      // The beads: over the wrist from one side to the other, each on whatever is under it.
      for (let i = 0; i < BEADS; i += 1) {
        const [x, z] = handToPlan(rest, WORN_AT, (i - (BEADS - 1) / 2) * 7.4);
        const buried = Math.abs(i - (BEADS - 1) / 2) > 5;
        laid.setMatrixAt(i, matrix.makeScale(5.6, 5.6, 5.6).setPosition(x, heightAtRest(x, z) + (buried ? -9 : 2.2), z));
      }
      laid.instanceMatrix.needsUpdate = true;
      fingerTips(rest).forEach(({ x, z, heading, r }, i) => {
        const nail = nails[i];
        // Set back from the very tip, where the finger is still level, and dipping toward it.
        const [px, pz] = [x - Math.cos(heading) * r * 0.32, z - Math.sin(heading) * r * 0.32];
        const [sx, sz] = slopeAt(px, pz, 3);
        up.set(-sx + Math.cos(heading) * 0.22, 1, -sz + Math.sin(heading) * 0.22).normalize();
        along.set(Math.cos(heading), 0, Math.sin(heading)).addScaledVector(up, -up.dot(along)).normalize();
        across.crossVectors(along, up).normalize();
        nail.quaternion.setFromRotationMatrix(matrix.makeBasis(along, up, across));
        nail.scale.set(r * 0.74, r * 0.2, r * 0.6);
        nail.position.set(px, heightAtRest(px, pz) - r * 0.06, pz);
        nail.visible = true;
      });
    },
  };
}
