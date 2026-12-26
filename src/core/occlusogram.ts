import { applyMatrix4ToPoint } from './articulatorKinematics';
import type { OcclusogramResult, OcclusogramStats, RawMeshData } from './types';

export const IDENTITY_MATRIX4 = new Float32Array([
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
]);

/**
 * Clinical 5-band Occlusogram color ramp:
 * - < 0.05 mm: Collision / heavy bite (Signal Red)
 * - 0.05..0.15 mm: Tight contact (Orange)
 * - 0.15..0.35 mm: Moderate contact (Yellow)
 * - 0.35..0.70 mm: Functional proximity (Green)
 * - 0.70..rangeMax: Light clearance (Cyan)
 */
export function clearanceToClinicalColor(distMm: number, rangeMaxMm: number): [number, number, number] {
  if (distMm <= 0.05) return [0.92, 0.11, 0.14]; // Red
  if (distMm <= 0.15) {
    const t = (distMm - 0.05) / 0.1;
    return [0.92 + 0.05 * t, 0.11 + 0.36 * t, 0.14 - 0.06 * t]; // Red -> Orange
  }
  if (distMm <= 0.35) {
    const t = (distMm - 0.15) / 0.2;
    return [0.97 - 0.04 * t, 0.47 + 0.33 * t, 0.08 + 0.04 * t]; // Orange -> Yellow
  }
  if (distMm <= 0.7) {
    const t = (distMm - 0.35) / 0.35;
    return [0.93 - 0.77 * t, 0.8 - 0.05 * t, 0.12 + 0.25 * t]; // Yellow -> Green
  }
  const span = Math.max(0.2, rangeMaxMm - 0.7);
  const t = Math.min(1, (distMm - 0.7) / span);
  return [0.16 - 0.12 * t, 0.75 - 0.04 * t, 0.37 + 0.51 * t]; // Green -> Cyan
}

interface SpatialPoint {
  x: number;
  y: number;
  z: number;
}

class SpatialHashGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<string, SpatialPoint[]>();

  constructor(cellSize: number) {
    this.cellSize = Math.max(0.5, cellSize);
  }

  private key(cx: number, cy: number, cz: number): string {
    return `${cx},${cy},${cz}`;
  }

  insert(x: number, y: number, z: number): void {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    const k = this.key(cx, cy, cz);
    const bucket = this.cells.get(k);
    if (bucket) bucket.push({ x, y, z });
    else this.cells.set(k, [{ x, y, z }]);
  }

  nearestDistance(x: number, y: number, z: number, maxDist: number): number {
    const radiusCells = Math.ceil(maxDist / this.cellSize);
    const cx0 = Math.floor(x / this.cellSize);
    const cy0 = Math.floor(y / this.cellSize);
    const cz0 = Math.floor(z / this.cellSize);
    let bestSq = maxDist * maxDist;
    let found = false;

    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      for (let dy = -radiusCells; dy <= radiusCells; dy++) {
        for (let dz = -radiusCells; dz <= radiusCells; dz++) {
          const bucket = this.cells.get(this.key(cx0 + dx, cy0 + dy, cz0 + dz));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const p = bucket[i];
            const ddx = p.x - x;
            const ddy = p.y - y;
            const ddz = p.z - z;
            const sq = ddx * ddx + ddy * ddy + ddz * ddz;
            if (sq < bestSq) {
              bestSq = sq;
              found = true;
            }
          }
        }
      }
    }

    return found ? Math.sqrt(bestSq) : Infinity;
  }
}

function triangleArea(positions: Float32Array, triBase: number): number {
  const ax = positions[triBase];
  const ay = positions[triBase + 1];
  const az = positions[triBase + 2];
  const bx = positions[triBase + 3] - ax;
  const by = positions[triBase + 4] - ay;
  const bz = positions[triBase + 5] - az;
  const cx = positions[triBase + 6] - ax;
  const cy = positions[triBase + 7] - ay;
  const cz = positions[triBase + 8] - az;
  const nx = by * cz - bz * cy;
  const ny = bz * cx - bx * cz;
  const nz = bx * cy - by * cx;
  return 0.5 * Math.hypot(nx, ny, nz);
}

export function computeOcclusogram(
  upper: RawMeshData | null,
  lower: RawMeshData | null,
  lowerTransformMatrix: Float32Array = IDENTITY_MATRIX4,
  rangeMaxMm = 2.0,
): OcclusogramResult {
  const upperVerts = upper ? upper.positions.length / 3 : 0;
  const lowerVerts = lower ? lower.positions.length / 3 : 0;

  const upperColors = new Float32Array(upperVerts * 3);
  const upperMask = new Float32Array(upperVerts);
  const lowerColors = new Float32Array(lowerVerts * 3);
  const lowerMask = new Float32Array(lowerVerts);

  const emptyStats: OcclusogramStats = {
    minClearanceMm: Infinity,
    meanContactMm: 0,
    contactAreaMm2: 0,
    heavyBiteAreaMm2: 0,
    leftPercent: 50,
    rightPercent: 50,
    anteriorPercent: 50,
    posteriorPercent: 50,
    contactVertexCount: 0,
    heavyVertexCount: 0,
    rangeMaxMm,
  };

  if (!upper || !lower || upperVerts === 0 || lowerVerts === 0) {
    return { upperColors, upperMask, lowerColors, lowerMask, stats: emptyStats };
  }

  // Transform lower vertices into current mandibular pose
  const transformedLower = new Float32Array(lower.positions.length);
  for (let i = 0; i < lower.positions.length; i += 3) {
    const p = applyMatrix4ToPoint(lowerTransformMatrix, {
      x: lower.positions[i],
      y: lower.positions[i + 1],
      z: lower.positions[i + 2],
    });
    transformedLower[i] = p.x;
    transformedLower[i + 1] = p.y;
    transformedLower[i + 2] = p.z;
  }

  // Occlusal band filter: only index vertices near opposing arch Y overlap to stay 60fps fast
  const cellSize = Math.max(1.2, rangeMaxMm * 0.8);
  const lowerGrid = new SpatialHashGrid(cellSize);
  const upperGrid = new SpatialHashGrid(cellSize);

  const strideLower = lowerVerts > 60000 ? 3 : 1;
  for (let v = 0; v < lowerVerts; v += strideLower) {
    const b = v * 3;
    if (transformedLower[b + 1] >= upper.bounds.min.y - rangeMaxMm - 1.5) {
      lowerGrid.insert(transformedLower[b], transformedLower[b + 1], transformedLower[b + 2]);
    }
  }

  const strideUpper = upperVerts > 60000 ? 3 : 1;
  const lowerMaxY = lower.bounds.max.y + Math.abs(lowerTransformMatrix[13]) + 6;
  for (let v = 0; v < upperVerts; v += strideUpper) {
    const b = v * 3;
    if (upper.positions[b + 1] <= lowerMaxY + rangeMaxMm + 1.5) {
      upperGrid.insert(upper.positions[b], upper.positions[b + 1], upper.positions[b + 2]);
    }
  }

  const midX = (upper.bounds.center.x + lower.bounds.center.x) * 0.5;
  const midZ = (upper.bounds.min.z + upper.bounds.max.z) * 0.5 + 3.0;

  let minClearance = Infinity;
  let contactSum = 0;
  let contactVerts = 0;
  let heavyVerts = 0;
  let leftHits = 0;
  let rightHits = 0;
  let anteriorHits = 0;
  let posteriorHits = 0;
  let contactAreaMm2 = 0;
  let heavyBiteAreaMm2 = 0;

  // Evaluate upper arch vertices against lower arch grid
  for (let t = 0; t < upper.triangleCount; t++) {
    const triBase = t * 9;
    let triContact = 0;
    let triHeavy = 0;

    for (let k = 0; k < 3; k++) {
      const vIdx = t * 3 + k;
      const b = vIdx * 3;
      const x = upper.positions[b];
      const y = upper.positions[b + 1];
      const z = upper.positions[b + 2];

      // Only color crown / occlusal-facing zone (avoid palate roof / deep buccal root)
      if (y > lowerMaxY + rangeMaxMm + 2.0) continue;

      const d = lowerGrid.nearestDistance(x, y, z, rangeMaxMm);
      if (d <= rangeMaxMm) {
        const [r, g, bl] = clearanceToClinicalColor(d, rangeMaxMm);
        upperColors[b] = r;
        upperColors[b + 1] = g;
        upperColors[b + 2] = bl;
        upperMask[vIdx] = 1;

        if (d < minClearance) minClearance = d;
        if (d <= 0.7) {
          contactVerts++;
          contactSum += d;
          triContact++;
          if (x >= midX) leftHits++;
          else rightHits++;
          if (z >= midZ) anteriorHits++;
          else posteriorHits++;
        }
        if (d <= 0.15) {
          heavyVerts++;
          triHeavy++;
        }
      }
    }

    if (triContact > 0 || triHeavy > 0) {
      const area = triangleArea(upper.positions, triBase);
      if (triContact > 0) contactAreaMm2 += area * (triContact / 3);
      if (triHeavy > 0) heavyBiteAreaMm2 += area * (triHeavy / 3);
    }
  }

  // Evaluate lower arch vertices against upper arch grid
  for (let v = 0; v < lowerVerts; v++) {
    const b = v * 3;
    const x = transformedLower[b];
    const y = transformedLower[b + 1];
    const z = transformedLower[b + 2];
    if (y < upper.bounds.min.y - rangeMaxMm - 2.0) continue;

    const d = upperGrid.nearestDistance(x, y, z, rangeMaxMm);
    if (d <= rangeMaxMm) {
      const [r, g, bl] = clearanceToClinicalColor(d, rangeMaxMm);
      lowerColors[b] = r;
      lowerColors[b + 1] = g;
      lowerColors[b + 2] = bl;
      lowerMask[v] = 1;
      if (d < minClearance) minClearance = d;
    }
  }

  const totalLR = leftHits + rightHits;
  const totalAP = anteriorHits + posteriorHits;

  return {
    upperColors,
    upperMask,
    lowerColors,
    lowerMask,
    stats: {
      minClearanceMm: Number.isFinite(minClearance) ? Number(minClearance.toFixed(2)) : rangeMaxMm,
      meanContactMm: contactVerts > 0 ? Number((contactSum / contactVerts).toFixed(2)) : 0,
      contactAreaMm2: Number(contactAreaMm2.toFixed(1)),
      heavyBiteAreaMm2: Number(heavyBiteAreaMm2.toFixed(1)),
      leftPercent: totalLR > 0 ? Math.round((leftHits / totalLR) * 100) : 50,
      rightPercent: totalLR > 0 ? 100 - Math.round((leftHits / totalLR) * 100) : 50,
      anteriorPercent: totalAP > 0 ? Math.round((anteriorHits / totalAP) * 100) : 50,
      posteriorPercent: totalAP > 0 ? 100 - Math.round((anteriorHits / totalAP) * 100) : 50,
      contactVertexCount: contactVerts,
      heavyVertexCount: heavyVerts,
      rangeMaxMm,
    },
  };
}
