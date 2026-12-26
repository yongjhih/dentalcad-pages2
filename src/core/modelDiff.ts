import { computeBoundingBox, computeFaceNormals } from './stl';
import type { DiffPresetId, ModelDiffResult, RawMeshData, Vec3 } from './types';

export function createClinicalDiffSimulationMesh(
  source: RawMeshData,
  preset: DiffPresetId,
): RawMeshData {
  const out = new Float32Array(source.positions.length);
  const { center, size } = source.bounds;

  for (let i = 0; i < source.positions.length; i += 3) {
    let x = source.positions[i];
    let y = source.positions[i + 1];
    let z = source.positions[i + 2];
    const nx = source.normals[i];
    const ny = source.normals[i + 1];
    const nz = source.normals[i + 2];

    const relX = x - center.x;
    const relZ = z - center.z;
    const normZ = (z - source.bounds.min.z) / Math.max(1, size.z);

    if (preset === 'expansion') {
      // Simulate transverse maxillary/arch expansion (+1.6mm laterally across premolars/molars)
      const lateralFactor = Math.max(0, Math.min(1, Math.abs(relX) / Math.max(1, size.x * 0.45)));
      const shift = Math.sign(relX) * lateralFactor * 1.45;
      x += shift;
    } else if (preset === 'wear') {
      // Simulate occlusal attrition/wear (-0.55mm along occlusal cusp faces)
      const occlusalFace = Math.abs(ny) > 0.45 ? 1 : 0.15;
      const wearDepth = -0.55 * occlusalFace * (0.65 + 0.35 * Math.sin(relX * 0.25));
      x += nx * wearDepth;
      y += ny * wearDepth;
      z += nz * wearDepth;
    } else {
      // 'alignment': subtle anterior orthodontic torque & derotation (+/- 0.9mm)
      const antWeight = Math.max(0, (normZ - 0.45) / 0.55);
      const wave = Math.sin(relX * 0.38) * 0.85 * antWeight;
      z += wave;
      x += Math.cos(relZ * 0.2) * 0.3 * antWeight;
    }

    out[i] = x;
    out[i + 1] = y;
    out[i + 2] = z;
  }

  return {
    positions: out,
    normals: computeFaceNormals(out),
    triangleCount: source.triangleCount,
    bounds: computeBoundingBox(out),
    toothIds: source.toothIds ? new Uint8Array(source.toothIds) : undefined,
  };
}

/**
 * Signed deviation color ramp:
 * - Within [-tolerance, +tolerance]: clinical green
 * - Positive (expansion / addition): yellow -> orange -> red
 * - Negative (wear / contraction): cyan -> cobalt blue -> deep indigo
 */
export function signedDeviationToColor(
  devMm: number,
  toleranceMm: number,
  scaleMaxMm: number,
): [number, number, number] {
  const absDev = Math.abs(devMm);
  if (absDev <= toleranceMm) {
    return [0.16, 0.72, 0.36]; // Clinical Green
  }
  const span = Math.max(0.1, scaleMaxMm - toleranceMm);
  const t = Math.min(1, (absDev - toleranceMm) / span);
  if (devMm > 0) {
    // Warm ramp: yellow -> orange -> signal red
    if (t < 0.5) {
      const u = t * 2;
      return [0.95, 0.85 - 0.38 * u, 0.12 - 0.04 * u];
    }
    const u = (t - 0.5) * 2;
    return [0.95 - 0.05 * u, 0.47 - 0.36 * u, 0.08 + 0.06 * u];
  } else {
    // Cool ramp: cyan -> cobalt -> deep blue
    if (t < 0.5) {
      const u = t * 2;
      return [0.12 - 0.04 * u, 0.78 - 0.32 * u, 0.92 + 0.04 * u];
    }
    const u = (t - 0.5) * 2;
    return [0.08 + 0.04 * u, 0.46 - 0.28 * u, 0.96 - 0.18 * u];
  }
}

interface RefVertex {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

export function computeModelDiff(
  baseMesh: RawMeshData,
  compareMesh: RawMeshData,
  options: {
    autoAlign?: boolean;
    manualOffset?: Vec3;
    toleranceMm?: number;
    scaleMaxMm?: number;
  } = {},
): ModelDiffResult {
  const toleranceMm = options.toleranceMm ?? 0.2;
  const scaleMaxMm = Math.max(toleranceMm + 0.2, options.scaleMaxMm ?? 2.0);
  const manual = options.manualOffset ?? { x: 0, y: 0, z: 0 };

  const autoOffsetMm: Vec3 = options.autoAlign
    ? {
        x: baseMesh.bounds.center.x - compareMesh.bounds.center.x,
        y: baseMesh.bounds.center.y - compareMesh.bounds.center.y,
        z: baseMesh.bounds.center.z - compareMesh.bounds.center.z,
      }
    : { x: 0, y: 0, z: 0 };

  const offX = autoOffsetMm.x + manual.x;
  const offY = autoOffsetMm.y + manual.y;
  const offZ = autoOffsetMm.z + manual.z;

  const vertCount = baseMesh.positions.length / 3;
  const vertexDeviations = new Float32Array(vertCount);
  const vertexColors = new Float32Array(vertCount * 3);

  // Spatial hash on compare mesh
  const cellSize = Math.max(1.5, scaleMaxMm * 0.9);
  const grid = new Map<string, RefVertex[]>();
  const refVerts = compareMesh.positions.length / 3;
  const refStride = refVerts > 50000 ? 3 : 1;

  for (let i = 0; i < refVerts; i += refStride) {
    const b = i * 3;
    const x = compareMesh.positions[b] + offX;
    const y = compareMesh.positions[b + 1] + offY;
    const z = compareMesh.positions[b + 2] + offZ;
    const key = `${Math.floor(x / cellSize)},${Math.floor(y / cellSize)},${Math.floor(z / cellSize)}`;
    const item: RefVertex = {
      x,
      y,
      z,
      nx: compareMesh.normals[b],
      ny: compareMesh.normals[b + 1],
      nz: compareMesh.normals[b + 2],
    };
    const arr = grid.get(key);
    if (arr) arr.push(item);
    else grid.set(key, [item]);
  }

  let sumSq = 0;
  let sumAbs = 0;
  let sumSigned = 0;
  let maxPos = 0;
  let maxNeg = 0;
  let withinCount = 0;

  const searchRadius = Math.min(3, Math.ceil((scaleMaxMm * 1.4) / cellSize));

  for (let v = 0; v < vertCount; v++) {
    const b = v * 3;
    const x = baseMesh.positions[b];
    const y = baseMesh.positions[b + 1];
    const z = baseMesh.positions[b + 2];
    const nx = baseMesh.normals[b];
    const ny = baseMesh.normals[b + 1];
    const nz = baseMesh.normals[b + 2];

    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    const cz = Math.floor(z / cellSize);

    let bestSq = (scaleMaxMm * 2) ** 2;
    let bestSigned = 0;
    let found = false;

    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      for (let dy = -searchRadius; dy <= searchRadius; dy++) {
        for (let dz = -searchRadius; dz <= searchRadius; dz++) {
          const bucket = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const p = bucket[j];
            const vx = p.x - x;
            const vy = p.y - y;
            const vz = p.z - z;
            const sq = vx * vx + vy * vy + vz * vz;
            if (sq < bestSq) {
              bestSq = sq;
              const dist = Math.sqrt(sq);
              const dot = vx * nx + vy * ny + vz * nz;
              bestSigned = dot >= 0 ? dist : -dist;
              found = true;
            }
          }
        }
      }
    }

    const signed = found ? Math.max(-scaleMaxMm, Math.min(scaleMaxMm, bestSigned)) : 0;
    vertexDeviations[v] = signed;

    const [r, g, bl] = signedDeviationToColor(signed, toleranceMm, scaleMaxMm);
    vertexColors[b] = r;
    vertexColors[b + 1] = g;
    vertexColors[b + 2] = bl;

    sumSq += signed * signed;
    sumAbs += Math.abs(signed);
    sumSigned += signed;
    if (signed > maxPos) maxPos = signed;
    if (signed < maxNeg) maxNeg = signed;
    if (Math.abs(signed) <= toleranceMm) withinCount++;
  }

  const n = Math.max(1, vertCount);
  return {
    vertexDeviations,
    vertexColors,
    autoOffsetMm,
    stats: {
      rmsdMm: Number(Math.sqrt(sumSq / n).toFixed(3)),
      meanAbsDevMm: Number((sumAbs / n).toFixed(3)),
      meanSignedDevMm: Number((sumSigned / n).toFixed(3)),
      maxPositiveMm: Number(maxPos.toFixed(3)),
      maxNegativeMm: Number(maxNeg.toFixed(3)),
      withinTolerancePercent: Number(((withinCount / n) * 100).toFixed(1)),
      toleranceMm,
      scaleMaxMm,
      sampleCount: vertCount,
    },
  };
}
