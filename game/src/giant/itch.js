// Where it itches. She feels noise as an itch, at the place it was made; when she has had enough she
// reaches for it in her sleep. A red hand on the ground shows where hers would come down.
import * as THREE from 'three';
import { smoothstep } from '../util/math.js';
import { heightAt } from '../world/land.js';
import { handToPlan, OUTLINE } from './handShutsRoads.js';

/** The patch the sign is drawn on, in the hand's own frame, in metres, and how finely it follows the ground. */
const PATCH = { left: -34, top: -50, wide: 172, tall: 130, cell: 4 };
const ACROSS = Math.ceil(PATCH.wide / PATCH.cell);
const DOWN = Math.ceil(PATCH.tall / PATCH.cell);

/** The sign itself: a hand of red felt, sewn round with cream thread. */
function drawSign() {
  const canvas = document.createElement('canvas');
  const s = 6;
  canvas.width = PATCH.wide * s;
  canvas.height = PATCH.tall * s;
  const pen = canvas.getContext('2d');
  pen.translate(-PATCH.left * s, -PATCH.top * s);
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  pen.beginPath();
  for (const [x, z] of OUTLINE) pen.lineTo(x * s, z * s);
  pen.closePath();
  pen.fillStyle = 'rgba(196, 8, 28, 0.62)';
  pen.fill();
  pen.strokeStyle = 'rgba(150, 0, 22, 0.95)';
  pen.lineWidth = 5.4 * s;
  pen.stroke();
  pen.strokeStyle = '#fff4dc';
  pen.lineWidth = 2.1 * s;
  pen.setLineDash([5.5 * s, 5.2 * s]);
  pen.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createItch(scene) {
  const shape = new THREE.PlaneGeometry(1, 1, ACROSS, DOWN);
  const at = shape.attributes.position;
  const sign = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: drawSign(), transparent: true, depthWrite: false }));
  sign.frustumCulled = false;
  sign.visible = false;
  sign.renderOrder = 2;
  scene.add(sign);

  const itch = { x: -180, z: 0, rest: null, shown: 0 };
  let laid = null;

  /** Spread the sign over the ground at a place where she can lie. */
  function spread(rest) {
    laid = rest;
    for (let i = 0; i < at.count; i += 1) {
      const col = i % (ACROSS + 1);
      const row = Math.floor(i / (ACROSS + 1));
      const [x, z] = handToPlan(rest, PATCH.left + (col / ACROSS) * PATCH.wide, PATCH.top + (row / DOWN) * PATCH.tall);
      at.setXYZ(i, x, heightAt(x, z) + 0.7, z);
    }
    at.needsUpdate = true;
  }

  /** A noise at a point: `loud` is how much of her attention it gets, 0 to 1. */
  itch.at = (x, z, loud) => {
    itch.x += (x - itch.x) * loud;
    itch.z += (z - itch.z) * loud;
  };

  /** Show where she will reach. `sure` runs from 0, no sign of it, to 1: here it comes. */
  itch.step = (dt, time, rest, sure) => {
    itch.rest = rest;
    itch.shown += ((rest ? sure : 0) - itch.shown) * Math.min(1, dt * 5);
    sign.visible = itch.shown > 0.02 && Boolean(rest);
    if (!sign.visible) return;
    if (laid !== rest) spread(rest);
    sign.material.opacity = smoothstep(0, 0.9, itch.shown) * (0.86 + Math.sin(time * 7) * 0.14);
  };
  /** The land has changed: lay the sign afresh the next time it is wanted. */
  itch.lift = () => { laid = null; };
  return itch;
}
