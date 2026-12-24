// The felt roads: long runners of soft carpet the wardens have laid across her. Felt is quick and
// makes no noise, but it goes the long way round. Each road is a smooth curve through a few points.
import { smoothstep } from '../util/math.js';

export const ROAD_HALF_WIDTH = 3.6;

const ROUTES = {
  armRoad: [[34, 404], [0, 446], [-70, 444], [-160, 424], [-240, 392], [-306, 330], [-372, 262], [-424, 196], [-452, 150], [-486, 123], [-513, 117], [-532, 106], [-547, 93], [-557, 78], [-551, 66], [-534, 59], [-515, 55], [-498, 51], [-481, 45], [-468, 38]],
  earRoad: [[-424, 196], [-462, 210], [-498, 194], [-514, 158], [-528, 150]],
  braidRoad: [[-306, 330], [-346, 404], [-380, 420], [-430, 398], [-520, 362], [-606, 298], [-660, 206], [-706, 120], [-726, 0], [-706, -110], [-640, -196], [-590, -216]],
  navelRoad: [[34, 404], [38, 350], [46, 300], [22, 220], [-18, 150], [-58, 72], [-30, 58]],
  quiltRoad: [[46, 300], [130, 286], [220, 236], [300, 196], [390, 190], [470, 196], [536, 176], [562, 156]],
  kneeRoad: [[-30, 58], [20, 40], [70, 8], [104, -40], [150, -72], [205, -86], [246, -95]],
  footRoad: [[470, 196], [498, 120], [484, 30], [452, -40], [440, -150], [384, -250], [290, -322], [140, -352], [-20, -366], [-140, -376], [-260, -366], [-372, -300], [-440, -222], [-520, -210], [-590, -216]],
  southEastSpur: [[536, 176], [606, 226], [672, 312], [724, 398]],
  northEastSpur: [[440, -150], [540, -240], [640, -320], [716, -396]],
  northWestSpur: [[-590, -216], [-650, -286], [-706, -360], [-730, -398]],
  southWestSpur: [[-606, 298], [-660, 340], [-706, 380], [-728, 400]],
};

/** A Catmull-Rom curve through the points, sampled about every `gap` metres. */
export function smoothCurve(points, gap) {
  const curve = [];
  for (let i = 0; i + 1 < points.length; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const steps = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / gap));
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const at = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
      curve.push([at(0), at(1)]);
    }
  }
  curve.push(points[points.length - 1]);
  return curve;
}

export const ROADS = Object.entries(ROUTES).map(([name, points]) => ({ name, curve: smoothCurve(points, 3) }));

const STEEPEST = 0.5;

/** Cut and fill a road's levels until no metre of it climbs more than STEEPEST. */
function easeGrade(levels, curve) {
  const cut = [...levels];
  const fill = [...levels];
  const gap = (i) => Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]) * STEEPEST;
  for (let i = 1; i < levels.length; i += 1) {
    cut[i] = Math.min(cut[i], cut[i - 1] + gap(i));
    fill[i] = Math.max(fill[i], fill[i - 1] - gap(i));
  }
  for (let i = levels.length - 2; i >= 0; i -= 1) {
    cut[i] = Math.min(cut[i], cut[i + 1] + gap(i + 1));
    fill[i] = Math.max(fill[i], fill[i + 1] - gap(i + 1));
  }
  return cut.map((c, i) => (c + fill[i]) / 2);
}

/**
 * Press the roads into a height grid: each is graded along its length, so a cart can climb it, and
 * the ground beside it is eased to meet it. Fills `felt` with how much road shows at each cell.
 */
export function layRoads(grid, heights, felt) {
  const { cols, rows, cell, minX, minZ } = grid;
  const nearest = new Float32Array(cols * rows).fill(1e9);
  const level = new Float32Array(cols * rows);
  const reach = 13;
  const span = Math.ceil(reach / cell);

  for (const road of ROADS) {
    const raw = road.curve.map(([x, z]) => heights[Math.round((z - minZ) / cell) * cols + Math.round((x - minX) / cell)]);
    // A road that branches off one already laid starts at that one's level.
    const joint = Math.round((road.curve[0][1] - minZ) / cell) * cols + Math.round((road.curve[0][0] - minX) / cell);
    if (nearest[joint] < 3) for (let i = 0; i < Math.min(5, raw.length); i += 1) raw[i] = level[joint];
    let graded = raw;
    for (let pass = 0; pass < 14; pass += 1) {
      graded = graded.map((h, i) => (i === 0 || i === graded.length - 1 ? h : (graded[i - 1] + h * 2 + graded[i + 1]) / 4));
    }
    graded = easeGrade(graded, road.curve);
    for (let i = 0; i + 1 < road.curve.length; i += 1) {
      const [x, z] = road.curve[i];
      const dx = road.curve[i + 1][0] - x;
      const dz = road.curve[i + 1][1] - z;
      const lengthSquared = dx * dx + dz * dz || 1;
      const ci = Math.round((x - minX) / cell);
      const ri = Math.round((z - minZ) / cell);
      for (let r = ri - span; r <= ri + span; r += 1) {
        for (let c = ci - span; c <= ci + span; c += 1) {
          if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
          const px = minX + c * cell - x;
          const pz = minZ + r * cell - z;
          const t = Math.min(1, Math.max(0, (px * dx + pz * dz) / lengthSquared));
          const d = Math.hypot(px - dx * t, pz - dz * t);
          const k = r * cols + c;
          if (d < nearest[k]) {
            nearest[k] = d;
            level[k] = graded[i] + (graded[i + 1] - graded[i]) * t;
          }
        }
      }
    }
  }
  for (let k = 0; k < nearest.length; k += 1) {
    if (nearest[k] > reach) continue;
    const press = smoothstep(reach, ROAD_HALF_WIDTH + 1, nearest[k]);
    heights[k] += (level[k] - heights[k]) * press;
    felt[k] = Math.min(1, Math.max(0, 0.5 + (ROAD_HALF_WIDTH - nearest[k]) / 5));
  }
}
