// A small sewing box for models: take three.js's plain solids, dye them, bend them, and stitch them
// into one mesh. Everything built in the game, from a sheep to a bedpost, is made with these.
import * as THREE from 'three';

const scratch = new THREE.Color();

/** Place a solid: position, then rotation (radians), then scale. Returns it, dyed one colour. */
export function piece(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], shade = 0 } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...(typeof size === 'number' ? [size, size, size] : size)));
  g.applyMatrix4(matrix);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  scratch.set(color);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < n; i += 1) {
    // `shade` darkens a piece toward its foot, which stands in for the light its neighbours take.
    const k = 1 - shade * (1 - (g.attributes.position.getY(i) - min.y) / Math.max(max.y - min.y, 0.001));
    colors.set([scratch.r * k, scratch.g * k, scratch.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

/** Stitch dyed pieces into one geometry. */
export function stitch(pieces) {
  let total = 0;
  for (const g of pieces) total += g.attributes.position.count;
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const data = new Float32Array(total * 3);
    let offset = 0;
    for (const g of pieces) {
      data.set(g.attributes[name].array, offset);
      offset += g.attributes[name].array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  merged.computeBoundingSphere();
  return merged;
}

/** Give a geometry one flat normal per face, for a carved look. */
export function facet(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  return g;
}

/** Push each vertex by a function of its place: fn(vector) edits it. */
export function bend(geometry, fn) {
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export const ball = (r = 1, detail = 2) => new THREE.IcosahedronGeometry(r, detail);
export const tube = (top, bottom, height, sides = 10, open = false) => new THREE.CylinderGeometry(top, bottom, height, sides, 1, open);
export const cone = (r, height, sides = 10) => new THREE.ConeGeometry(r, height, sides);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const ring = (r, thick, sides = 8, around = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, thick, sides, around, arc);
export const lathe = (profile, sides = 20) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

/** A rounded bar between two points. */
export function bar(from, to, radius, color, sides = 7) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const g = tube(radius, radius, a.distanceTo(b), sides).toNonIndexed();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(turn);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return piece(g, color);
}
