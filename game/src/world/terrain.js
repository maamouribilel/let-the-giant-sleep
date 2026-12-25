// The ground you see: the survey grid cut into tiles, each drawn finer or coarser by its distance,
// with a skirt hanging from its rim so no gap shows between a fine tile and a coarse one.
import * as THREE from 'three';
import { cloth } from '../render/dress.js';
import land, { GRID, gridBox } from './land.js';
import { PAINT_GLSL } from './groundPaint.js';

const TILE = 60;
const COARSENESS = [1, 2, 4];
const SWITCH_AT = [260, 560];
/** Her face is what you steer by from the far end of the bed, so its tiles are never drawn coarsely. */
const isFace = ({ x, z }) => x < -430 && x > -740 && Math.abs(z) < 150;

/** Triangles for one tile at one coarseness: the grid, then the skirt around it. */
function tileIndex(step) {
  const side = TILE + 1;
  const index = [];
  for (let r = 0; r < TILE; r += step) {
    for (let c = 0; c < TILE; c += step) {
      const a = r * side + c;
      const b = a + step;
      const d = a + step * side;
      const e = d + step;
      if (((r + c) / step) % 2 === 0) index.push(a, d, b, b, d, e);
      else index.push(a, d, e, a, e, b);
    }
  }
  const skirt = side * side;
  const rims = [
    (i) => [i, skirt + i],
    (i) => [i * side + TILE, skirt + side + i],
    (i) => [TILE * side + (TILE - i), skirt + side * 2 + i],
    (i) => [(TILE - i) * side, skirt + side * 3 + i],
  ];
  for (const rim of rims) {
    for (let i = 0; i < TILE; i += step) {
      const [top, low] = rim(i);
      const [nextTop, nextLow] = rim(i + step);
      index.push(top, nextTop, low, nextTop, nextLow, low);
    }
  }
  return new THREE.BufferAttribute(new Uint16Array(index), 1);
}

/** Lift a tile's points to the land as it is now. */
function shapeTile(geometry, c0, r0) {
  const side = TILE + 1;
  const position = geometry.attributes.position.array;
  const normal = geometry.attributes.normal.array;
  const { cell, cols, rows, minX, minZ } = GRID;
  const at = (c, r) => land.heights[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))];
  const put = (i, c, r, drop) => {
    const h = at(c, r);
    position[i * 3] = minX + c * cell;
    position[i * 3 + 1] = h - drop;
    position[i * 3 + 2] = minZ + r * cell;
    const nx = (at(c - 1, r) - at(c + 1, r)) / (2 * cell);
    const nz = (at(c, r - 1) - at(c, r + 1)) / (2 * cell);
    const len = Math.hypot(nx, 1, nz);
    normal[i * 3] = nx / len;
    normal[i * 3 + 1] = 1 / len;
    normal[i * 3 + 2] = nz / len;
  };
  for (let r = 0; r <= TILE; r += 1) for (let c = 0; c <= TILE; c += 1) put(r * side + c, c0 + c, r0 + r, 0);
  const skirt = side * side;
  for (let i = 0; i <= TILE; i += 1) {
    put(skirt + i, c0 + i, r0, 7);
    put(skirt + side + i, c0 + TILE, r0 + i, 7);
    put(skirt + side * 2 + i, c0 + TILE - i, r0 + TILE, 7);
    put(skirt + side * 3 + i, c0, r0 + TILE - i, 7);
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.normal.needsUpdate = true;
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 8;
}

function tileGeometry(c0, r0) {
  const total = (TILE + 1) * (TILE + 5);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(total * 3), 3));
  shapeTile(geometry, c0, r0);
  return geometry;
}

export function createTerrain(scene, paint) {
  const material = cloth(
    {},
    {
      uniforms: paint,
      vertexHeader: 'varying float vSteep;',
      vertex: 'vSteep = sqrt(max(0.0, 1.0 - normal.y * normal.y)) / max(normal.y, 0.05);',
      header: `varying float vSteep;\n${PAINT_GLSL}`,
      color: /* glsl */ `
        float w = min(length(fwidth(vWorld.xz)), 9.0);
        Ground ground = paintGround(vWorld.xz, gridUv(vWorld.xz), w, vSteep);
        diffuseColor.rgb = ground.color;
        float rim = bedEdge(vWorld.xz);
        float along = abs(vWorld.x) > ${(790 - 40).toFixed(1)} && abs(vWorld.x) - 790.0 > abs(vWorld.z) - 480.0 ? vWorld.z : vWorld.x;
        vec3 ticking = mix(vec3(0.80, 0.73, 0.60), vec3(0.16, 0.25, 0.42), band(along, 12.0, 0.36, w));
        diffuseColor.rgb = mix(diffuseColor.rgb, ticking, smoothstep(-4.5, -3.0, rim));
        // By moonlight her skin keeps a little of its own warmth.
        emissiveExtra += ground.color * vec3(0.30, 0.15, 0.10) * ground.warm * uNight;
        emissiveExtra += vec3(0.7, 0.85, 1.0) * ground.snow * step(0.985, grain(vWorld.xz * 6.0)) * 0.5 * clamp(1.0 - w, 0.0, 1.0);
      `,
    },
  );

  const indices = COARSENESS.map(tileIndex);
  const tiles = [];
  for (let r = 0; r + TILE < GRID.rows; r += TILE) {
    for (let c = 0; c + TILE < GRID.cols; c += TILE) {
      const geometry = tileGeometry(c, r);
      geometry.setIndex(indices[0]);
      const tile = new THREE.Mesh(geometry, material);
      tile.receiveShadow = true;
      tile.matrixAutoUpdate = false;
      scene.add(tile);
      tile.userData = { c, r };
      tiles.push(tile);
    }
  }

  return {
    /** Part of the land has changed: shape the tiles that touch it again. */
    reshape(box) {
      const [c0, r0, c1, r1] = gridBox(box);
      for (const tile of tiles) {
        const { c, r } = tile.userData;
        if (c <= c1 + 1 && c + TILE >= c0 - 1 && r <= r1 + 1 && r + TILE >= r0 - 1) shapeTile(tile.geometry, c, r);
      }
    },
    /** Choose each tile's coarseness for where the camera stands. */
    step(camera) {
      for (const tile of tiles) {
        const { center, radius } = tile.geometry.boundingSphere;
        const d = center.distanceTo(camera.position) - radius;
        const level = d < SWITCH_AT[0] || isFace(center) ? 0 : d < SWITCH_AT[1] ? 1 : 2;
        if (tile.geometry.index !== indices[level]) tile.geometry.setIndex(indices[level]);
      }
    },
  };
}
