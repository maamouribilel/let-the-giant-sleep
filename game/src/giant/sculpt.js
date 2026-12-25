// Sculpting: round shapes melted together into one smooth skin. A form is a list of tapering bones;
// `sculpt` finds the surface around them all (naive surface nets) and dyes it.
import * as THREE from 'three';

/** Distance from a point to a tapering bone [ax, ay, az, bx, by, bz, radiusA, radiusB, flatten?]. */
function bone(x, y, z, b) {
  const dx = b[3] - b[0];
  const dy = b[4] - b[1];
  const dz = b[5] - b[2];
  const px = x - b[0];
  const py = y - b[1];
  const pz = z - b[2];
  const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  return Math.hypot(px - dx * t, (py - dy * t) * (b[8] ?? 1), pz - dz * t) - (b[6] + (b[7] - b[6]) * t);
}

/**
 * Melt `bones` together, `soft` metres of blend, on a grid of `cell` metres. `dye(x, y, z)` gives each
 * point's colour as [r, g, b] in linear light. Returns a smooth-shaded geometry.
 */
export function sculpt(bones, { cell, soft, dye }) {
  const min = [1e9, 1e9, 1e9];
  const max = [-1e9, -1e9, -1e9];
  for (const b of bones) {
    const r = Math.max(b[6], b[7]) + cell * 2;
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i], b[i] - r, b[i + 3] - r);
      max[i] = Math.max(max[i], b[i] + r, b[i + 3] + r);
    }
  }
  const [nx, ny, nz] = min.map((m, i) => Math.ceil((max[i] - m) / cell) + 1);
  const field = (x, y, z) => {
    let d = 1e9;
    for (const b of bones) {
      const e = bone(x, y, z, b);
      const h = Math.max(soft - Math.abs(d - e), 0) / soft;
      d = Math.min(d, e) - h * h * soft * 0.25;
    }
    return d;
  };
  const values = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let n = 0; n < nx; n += 1, i += 1) values[i] = field(min[0] + n * cell, min[1] + j * cell, min[2] + k * cell);

  const step = [1, nx, nx * ny];
  const vertexAt = new Int32Array(nx * ny * nz).fill(-1);
  const points = [];
  for (let k = 0; k + 1 < nz; k += 1) {
    for (let j = 0; j + 1 < ny; j += 1) {
      for (let n = 0; n + 1 < nx; n += 1) {
        const i = n + j * nx + k * nx * ny;
        let hits = 0;
        const sum = [0, 0, 0];
        for (let e = 0; e < 12; e += 1) {
          // The twelve edges of a cell: four along each axis.
          const axis = e >> 2;
          const u = (axis + 1) % 3;
          const v = (axis + 2) % 3;
          const corner = [0, 0, 0];
          corner[u] = e & 1;
          corner[v] = (e >> 1) & 1;
          const a = values[i + corner[0] * step[0] + corner[1] * step[1] + corner[2] * step[2]];
          const b = values[i + corner[0] * step[0] + corner[1] * step[1] + corner[2] * step[2] + step[axis]];
          if (a < 0 === b < 0) continue;
          corner[axis] = a / (a - b);
          hits += 1;
          for (let q = 0; q < 3; q += 1) sum[q] += corner[q];
        }
        if (hits === 0) continue;
        vertexAt[i] = points.length / 3;
        points.push(min[0] + (n + sum[0] / hits) * cell, min[1] + (j + sum[1] / hits) * cell, min[2] + (k + sum[2] / hits) * cell);
      }
    }
  }
  const index = [];
  for (let k = 1; k + 1 < nz; k += 1) {
    for (let j = 1; j + 1 < ny; j += 1) {
      for (let n = 1; n + 1 < nx; n += 1) {
        const i = n + j * nx + k * nx * ny;
        for (let axis = 0; axis < 3; axis += 1) {
          const inside = values[i] < 0;
          if (inside === values[i + step[axis]] < 0) continue;
          const u = step[(axis + 1) % 3];
          const v = step[(axis + 2) % 3];
          const [a, b, c, d] = [vertexAt[i], vertexAt[i - u], vertexAt[i - u - v], vertexAt[i - v]];
          if (inside) index.push(a, b, c, a, c, d);
          else index.push(a, c, b, a, d, c);
        }
      }
    }
  }
  const count = points.length / 3;
  const normals = new Float32Array(points.length);
  const colors = new Float32Array(points.length);
  const e = cell * 0.5;
  for (let i = 0; i < count; i += 1) {
    const x = points[i * 3];
    const y = points[i * 3 + 1];
    const z = points[i * 3 + 2];
    const g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
    const length = Math.hypot(...g) || 1;
    normals.set([g[0] / length, g[1] / length, g[2] / length], i * 3);
    colors.set(dye(x, y, z), i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
