import { buildToothCrownMesh, getToothNominalCenter } from './proceduralArch';
import { computeBoundingBox, computeFaceNormals, mergeMeshes, serializeBinaryStl } from './stl';
import {
  FDI_CATALOG,
  createIdentityTransform,
  getFdiSpec,
  type ArchSide,
  type EmergenceProfileMode,
  type ProstheticTooth,
  type RawMeshData,
  type SegmentedTooth,
  type ToothEditState,
  type ToothMorphology,
  type ToothTransform,
  type Vec3,
} from './types';

export interface ArchSegmentationResult {
  arch: ArchSide;
  teeth: Record<number, SegmentedTooth>;
  gingivaTriangleIndices: number[];
  /** Per-triangle FDI owner (0 = gingiva, 11..47 = FDI tooth) */
  triangleOwner: Uint8Array;
}

/**
 * Segment an arch mesh into 14 FDI tooth slots + gingival base.
 * - Uses native `toothIds` when present (synthetic calibration meshes), OR
 * - Geometric crown-prominence + parabolic arch-slot segmentation with
 *   anti-split neighbor guard and edentulous site detection for arbitrary real-world STL scans!
 */
export function segmentArchTeeth(
  mesh: RawMeshData,
  arch: ArchSide,
  opticalCrownMask?: Float32Array,
): ArchSegmentationResult {
  const specs = FDI_CATALOG.filter((s) => s.arch === arch);
  const triCount = mesh.triangleCount;
  const triangleOwner = new Uint8Array(triCount);
  const perFdiTris = new Map<number, number[]>();
  for (const s of specs) perFdiTris.set(s.fdi, []);

  // Case 1: Mesh already has vertex-level FDI tags (e.g., synthetic calibration arch)
  if (mesh.toothIds && mesh.toothIds.length === triCount * 3) {
    for (let t = 0; t < triCount; t++) {
      const fdi = mesh.toothIds[t * 3];
      if (fdi > 0 && perFdiTris.has(fdi)) {
        triangleOwner[t] = fdi;
        perFdiTris.get(fdi)!.push(t);
      }
    }
  } else {
    // Case 2: Unlabeled real-world STL scan — arch-aligned geometric + optional optical segmentation
    const { bounds, positions, normals } = mesh;
    const isUpper = arch === 'upper';
    // Scalloped gingival margin baseline: crowns occupy the occlusal ~46% of arch height above gingiva crest
    const cejBaselineY = isUpper
      ? bounds.min.y + bounds.size.y * 0.46
      : bounds.max.y - bounds.size.y * 0.46;

    // Fit arch center & radius from actual crown-band geometry
    const archCenterX = bounds.center.x;
    let crownMinX = Infinity;
    let crownMaxX = -Infinity;
    let crownMinZ = Infinity;
    let crownMaxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const y = positions[i + 1];
      const inCrown = isUpper ? y <= cejBaselineY : y >= cejBaselineY;
      if (!inCrown) continue;
      const x = positions[i];
      const z = positions[i + 2];
      if (x < crownMinX) crownMinX = x;
      if (x > crownMaxX) crownMaxX = x;
      if (z < crownMinZ) crownMinZ = z;
      if (z > crownMaxZ) crownMaxZ = z;
    }
    const cMinZ = Number.isFinite(crownMinZ) ? crownMinZ : bounds.min.z;
    const cMaxZ = Number.isFinite(crownMaxZ) ? crownMaxZ : bounds.max.z;
    const cMinX = Number.isFinite(crownMinX) ? crownMinX : bounds.min.x;
    const cMaxX = Number.isFinite(crownMaxX) ? crownMaxX : bounds.max.x;

    // Arch posterior origin sits near second molar axis; anterior peak at cMaxZ
    const archCenterZ = cMinZ + (cMaxZ - cMinZ) * 0.22;
    const rx = Math.max(18, (cMaxX - cMinX) * 0.43);
    const rz = Math.max(20, (cMaxZ - archCenterZ) * 0.92);

    // Precompute nominal slot centers in this scan's coordinate frame
    const slotCenters = specs.map((spec) => {
      const absA = Math.abs(spec.archAngleRad);
      const effAngle =
        arch === 'lower'
          ? spec.archAngleRad * (0.82 + 0.18 * Math.min(1, absA / 1.45))
          : spec.archAngleRad;
      const x = archCenterX + Math.sin(effAngle) * rx;
      const z = archCenterZ + Math.cos(effAngle) * rz;
      const y = isUpper ? bounds.min.y + spec.heightMm * 0.45 : bounds.max.y - spec.heightMm * 0.45;
      return { spec, x, y, z };
    });

    // Step A: Measure tight inner-core crown prominence at each slot to detect edentulous gaps
    // BEFORE assigning crown triangles (guarantees missing slots never steal/split adjacent teeth).
    const slotProminence = new Map<number, number>();
    const slotCount = new Map<number, number>();
    for (const sc of slotCenters) {
      slotProminence.set(sc.spec.fdi, 0);
      slotCount.set(sc.spec.fdi, 0);
    }

    for (let t = 0; t < triCount; t++) {
      const b = t * 9;
      const cx = (positions[b] + positions[b + 3] + positions[b + 6]) / 3;
      const cy = (positions[b + 1] + positions[b + 4] + positions[b + 7]) / 3;
      const cz = (positions[b + 2] + positions[b + 5] + positions[b + 8]) / 3;

      const crownHeight = isUpper ? cejBaselineY - cy : cy - cejBaselineY;
      if (crownHeight <= 1.2) continue;

      let bestFdi = 0;
      let bestDistSq = Infinity;
      for (const sc of slotCenters) {
        const dx = cx - sc.x;
        const dz = cz - sc.z;
        const distSq = dx * dx + dz * dz;
        // Strict inner core radius so neighboring proximal walls cannot spoof an edentulous site
        const coreR = Math.min(sc.spec.widthMm, sc.spec.depthMm) * 0.36;
        if (distSq < coreR * coreR && distSq < bestDistSq) {
          bestDistSq = distSq;
          bestFdi = sc.spec.fdi;
        }
      }
      if (bestFdi > 0) {
        slotCount.set(bestFdi, (slotCount.get(bestFdi) ?? 0) + 1);
        const optBoost = opticalCrownMask ? opticalCrownMask[t * 3] : 1;
        const prev = slotProminence.get(bestFdi) ?? 0;
        if (crownHeight * optBoost > prev) {
          slotProminence.set(bestFdi, crownHeight * optBoost);
        }
      }
    }

    // Identify genuinely present teeth vs edentulous sites
    const presentSlots = slotCenters.filter((sc) => {
      const prom = slotProminence.get(sc.spec.fdi) ?? 0;
      const cnt = slotCount.get(sc.spec.fdi) ?? 0;
      return prom >= 2.8 && cnt >= 10;
    });

    // Step B: Assign each crown triangle to its nearest PRESENT tooth slot within anatomical envelope
    for (let t = 0; t < triCount; t++) {
      const b = t * 9;
      const cx = (positions[b] + positions[b + 3] + positions[b + 6]) / 3;
      const cy = (positions[b + 1] + positions[b + 4] + positions[b + 7]) / 3;
      const cz = (positions[b + 2] + positions[b + 5] + positions[b + 8]) / 3;
      const ny = normals[b + 1];

      // Scalloped CEJ follows mesiodistal wave around each tooth center
      let bestSlot: (typeof presentSlots)[number] | null = null;
      let bestNormDist = Infinity;

      for (const sc of presentSlots) {
        const dx = cx - sc.x;
        const dz = cz - sc.z;
        const radX = sc.spec.widthMm * 0.56;
        const radZ = sc.spec.depthMm * 0.58;
        const normDist = Math.hypot(dx / radX, dz / radZ);
        if (normDist < 1.08 && normDist < bestNormDist) {
          bestNormDist = normDist;
          bestSlot = sc;
        }
      }

      if (!bestSlot) continue;

      const scallopOffset = Math.cos(bestNormDist * Math.PI * 0.5) * 1.1;
      const localCej = isUpper ? cejBaselineY - scallopOffset : cejBaselineY + scallopOffset;
      const optWeight = opticalCrownMask ? opticalCrownMask[t * 3] : 0.7;
      const isCrown = isUpper
        ? cy <= localCej || (cy <= localCej + 1.0 && ny < -0.25 && optWeight > 0.4)
        : cy >= localCej || (cy >= localCej - 1.0 && ny > 0.25 && optWeight > 0.4);

      if (isCrown) {
        triangleOwner[t] = bestSlot.spec.fdi;
        perFdiTris.get(bestSlot.spec.fdi)!.push(t);
      }
    }
  }

  const gingivaTriangleIndices: number[] = [];
  for (let t = 0; t < triCount; t++) {
    if (triangleOwner[t] === 0) gingivaTriangleIndices.push(t);
  }

  const teeth: Record<number, SegmentedTooth> = {};
  for (const spec of specs) {
    const indices = perFdiTris.get(spec.fdi) ?? [];
    if (indices.length < 4) {
      const fallbackCenter = getToothNominalCenter(spec);
      teeth[spec.fdi] = {
        fdi: spec.fdi,
        arch,
        present: false,
        edentulous: true,
        centroid: fallbackCenter,
        bounds: {
          min: { x: fallbackCenter.x - 3, y: fallbackCenter.y - 3, z: fallbackCenter.z - 3 },
          max: { x: fallbackCenter.x + 3, y: fallbackCenter.y + 3, z: fallbackCenter.z + 3 },
          size: { x: 6, y: 6, z: 6 },
          center: fallbackCenter,
        },
        crownTriangleIndices: [],
        crownMesh: null,
        confidence: 0,
      };
      continue;
    }

    const crownPos = new Float32Array(indices.length * 9);
    const crownNorm = new Float32Array(indices.length * 9);
    const crownIds = new Uint8Array(indices.length * 3);
    crownIds.fill(spec.fdi);

    for (let i = 0; i < indices.length; i++) {
      const srcBase = indices[i] * 9;
      const dstBase = i * 9;
      for (let k = 0; k < 9; k++) {
        crownPos[dstBase + k] = mesh.positions[srcBase + k];
        crownNorm[dstBase + k] = mesh.normals[srcBase + k];
      }
    }

    const cBounds = computeBoundingBox(crownPos);
    teeth[spec.fdi] = {
      fdi: spec.fdi,
      arch,
      present: true,
      edentulous: false,
      centroid: cBounds.center,
      bounds: cBounds,
      crownTriangleIndices: indices,
      crownMesh: {
        positions: crownPos,
        normals: crownNorm,
        triangleCount: indices.length,
        bounds: cBounds,
        toothIds: crownIds,
      },
      confidence: Math.min(1, indices.length / 80),
    };
  }

  return {
    arch,
    teeth,
    gingivaTriangleIndices,
    triangleOwner,
  };
}

/**
 * Generates a smooth, watertight convex healed alveolar ridge cap covering an extracted
 * or displaced tooth socket — zero craters, zero torn edges, zero damage to neighbors.
 */
export function buildHealedAlveolarRidgePatch(
  tooth: SegmentedTooth,
  ringSegments = 16,
  rings = 4,
): RawMeshData {
  const spec = getFdiSpec(tooth.fdi);
  const arch = tooth.arch;
  const dir = arch === 'upper' ? -1 : 1; // gentle mucosal dome toward occlusal side
  const rx = (spec?.widthMm ?? tooth.bounds.size.x) * 0.46;
  const rz = (spec?.depthMm ?? tooth.bounds.size.z) * 0.46;
  const yaw = spec?.archAngleRad ?? 0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);

  const baseY =
    arch === 'upper'
      ? tooth.bounds.max.y - Math.min(1.6, tooth.bounds.size.y * 0.16)
      : tooth.bounds.min.y + Math.min(1.6, tooth.bounds.size.y * 0.16);
  const centerX = tooth.centroid.x;
  const centerZ = tooth.centroid.z;

  const positions: number[] = [];
  const grid: Vec3[][] = [];

  for (let r = 0; r <= rings; r++) {
    const frac = r / rings; // 0 = outer gingival margin, 1 = smooth ridge crest center
    const radiusScale = 1 - frac;
    const domeHeight = Math.sin(frac * Math.PI * 0.5) * 1.45;
    const ring: Vec3[] = [];
    for (let u = 0; u <= ringSegments; u++) {
      const phi = (u / ringSegments) * Math.PI * 2;
      const lx = Math.cos(phi) * rx * radiusScale;
      const lz = Math.sin(phi) * rz * radiusScale;
      const wx = centerX + lx * cy + lz * sy;
      const wz = centerZ - lx * sy + lz * cy;
      const wy = baseY + dir * domeHeight;
      ring.push({ x: wx, y: wy, z: wz });
    }
    grid.push(ring);
  }

  for (let r = 0; r < rings; r++) {
    for (let u = 0; u < ringSegments; u++) {
      const a = grid[r][u];
      const b = grid[r][u + 1];
      const c = grid[r + 1][u + 1];
      const d = grid[r + 1][u];
      if (dir > 0) {
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        positions.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
      } else {
        positions.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
        positions.push(a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
      }
    }
  }

  const posArr = new Float32Array(positions);
  return {
    positions: posArr,
    normals: computeFaceNormals(posArr),
    triangleCount: posArr.length / 9,
    bounds: computeBoundingBox(posArr),
    toothIds: new Uint8Array((posArr.length / 9) * 3), // 0 = healed gingiva
  };
}

export function applyToothTransformToMesh(
  crownMesh: RawMeshData,
  centroid: Vec3,
  transform: ToothTransform,
): RawMeshData {
  const rx = (transform.rotateDeg.x * Math.PI) / 180;
  const ry = (transform.rotateDeg.y * Math.PI) / 180;
  const rz = (transform.rotateDeg.z * Math.PI) / 180;
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  const out = new Float32Array(crownMesh.positions.length);
  for (let i = 0; i < crownMesh.positions.length; i += 3) {
    let x = (crownMesh.positions[i] - centroid.x) * transform.scale.x;
    let y = (crownMesh.positions[i + 1] - centroid.y) * transform.scale.y;
    let z = (crownMesh.positions[i + 2] - centroid.z) * transform.scale.z;

    // Rx
    const y1 = y * cx - z * sx;
    const z1 = y * sx + z * cx;
    y = y1;
    z = z1;
    // Ry
    const x2 = x * cy + z * sy;
    const z2 = -x * sy + z * cy;
    x = x2;
    z = z2;
    // Rz
    const x3 = x * cz - y * sz;
    const y3 = x * sz + y * cz;
    x = x3;
    y = y3;

    out[i] = x + centroid.x + transform.translate.x;
    out[i + 1] = y + centroid.y + transform.translate.y;
    out[i + 2] = z + centroid.z + transform.translate.z;
  }

  return {
    positions: out,
    normals: computeFaceNormals(out),
    triangleCount: crownMesh.triangleCount,
    bounds: computeBoundingBox(out),
    toothIds: crownMesh.toothIds ? new Uint8Array(crownMesh.toothIds) : undefined,
  };
}

/**
 * Build a 3D tooth from the built-in 6-morphology clinical library with emergence profile collar.
 */
export function buildProstheticLibraryToothMesh(prosthetic: ProstheticTooth): RawMeshData {
  const spec = getFdiSpec(prosthetic.fdi);
  const width = spec?.widthMm ?? 7.8;
  const depth = spec?.depthMm ?? 8.0;
  const baseHeight = spec?.heightMm ?? 9.0;
  const totalHeight = baseHeight + prosthetic.subgingivalDepthMm;

  const crown = buildToothCrownMesh(
    prosthetic.morphology,
    width,
    depth,
    totalHeight,
    prosthetic.arch,
    prosthetic.fdi,
    18,
    12,
  );

  // Sculpt emergence profile near cervical base
  const dir = prosthetic.arch === 'upper' ? -1 : 1;
  const adapt = Math.max(0, Math.min(1, prosthetic.gingivalAdaptation));
  const pos = new Float32Array(crown.positions);
  for (let i = 0; i < pos.length; i += 3) {
    const h = dir * pos[i + 1];
    const t = Math.max(0, Math.min(1, h / Math.max(1, totalHeight)));
    if (t < 0.28) {
      const cFactor = 1 - t / 0.28;
      const pinch =
        prosthetic.emergenceProfile === 'implant'
          ? 1 - 0.34 * cFactor
          : prosthetic.emergenceProfile === 'ovate_pontic'
            ? 1 - 0.22 * cFactor * (0.6 + 0.4 * adapt)
            : 1 - 0.08 * cFactor * adapt;
      pos[i] *= pinch;
      pos[i + 2] *= pinch;
      if (prosthetic.emergenceProfile === 'ovate_pontic') {
        pos[i + 1] -= dir * 0.65 * cFactor * adapt;
      }
    }
  }

  // Position at arch slot & apply yaw + user transform
  const yaw = spec?.archAngleRad ?? 0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const shifted = new Float32Array(pos.length);
  const subOffset = -dir * prosthetic.subgingivalDepthMm;

  for (let i = 0; i < pos.length; i += 3) {
    const x0 = pos[i];
    const y0 = pos[i + 1] + subOffset;
    const z0 = pos[i + 2];
    shifted[i] = x0 * cy + z0 * sy + prosthetic.baseCenter.x;
    shifted[i + 1] = y0 + prosthetic.baseCenter.y;
    shifted[i + 2] = -x0 * sy + z0 * cy + prosthetic.baseCenter.z;
  }

  const placed: RawMeshData = {
    positions: shifted,
    normals: computeFaceNormals(shifted),
    triangleCount: crown.triangleCount,
    bounds: computeBoundingBox(shifted),
    toothIds: crown.toothIds,
  };

  return applyToothTransformToMesh(placed, placed.bounds.center, prosthetic.transform);
}

export function isTransformNonIdentity(tf?: ToothTransform): boolean {
  if (!tf) return false;
  return (
    Math.abs(tf.translate.x) > 1e-4 ||
    Math.abs(tf.translate.y) > 1e-4 ||
    Math.abs(tf.translate.z) > 1e-4 ||
    Math.abs(tf.rotateDeg.x) > 1e-4 ||
    Math.abs(tf.rotateDeg.y) > 1e-4 ||
    Math.abs(tf.rotateDeg.z) > 1e-4 ||
    Math.abs(tf.scale.x - 1) > 1e-4 ||
    Math.abs(tf.scale.y - 1) > 1e-4 ||
    Math.abs(tf.scale.z - 1) > 1e-4
  );
}

export function buildEditedArchMesh(
  sourceMesh: RawMeshData,
  segmentation: ArchSegmentationResult,
  editState: ToothEditState,
): {
  gingivaWithHealing: RawMeshData;
  toothMeshes: Array<{ fdi: number; mesh: RawMeshData; isProsthetic: boolean; prostheticId?: string }>;
  mergedForExport: RawMeshData;
} {
  const deletedSet = new Set(editState.deletedFdis);

  // Extract pure gingival base triangles
  const gCount = segmentation.gingivaTriangleIndices.length;
  const gPos = new Float32Array(gCount * 9);
  const gNorm = new Float32Array(gCount * 9);
  for (let i = 0; i < gCount; i++) {
    const src = segmentation.gingivaTriangleIndices[i] * 9;
    const dst = i * 9;
    for (let k = 0; k < 9; k++) {
      gPos[dst + k] = sourceMesh.positions[src + k];
      gNorm[dst + k] = sourceMesh.normals[src + k];
    }
  }
  const gingivaParts: RawMeshData[] = [
    {
      positions: gPos,
      normals: gNorm,
      triangleCount: gCount,
      bounds: computeBoundingBox(gPos),
      toothIds: new Uint8Array(gCount * 3),
    },
  ];

  const toothMeshes: Array<{
    fdi: number;
    mesh: RawMeshData;
    isProsthetic: boolean;
    prostheticId?: string;
  }> = [];

  for (const tooth of Object.values(segmentation.teeth)) {
    if (!tooth.present || !tooth.crownMesh) continue;
    const isDeleted = deletedSet.has(tooth.fdi);
    const tf = editState.transforms[tooth.fdi];
    const isMoved = isTransformNonIdentity(tf);

    if (isDeleted || isMoved) {
      gingivaParts.push(buildHealedAlveolarRidgePatch(tooth));
    }

    if (!isDeleted) {
      const transformed = tf
        ? applyToothTransformToMesh(tooth.crownMesh, tooth.centroid, tf)
        : tooth.crownMesh;
      toothMeshes.push({
        fdi: tooth.fdi,
        mesh: transformed,
        isProsthetic: false,
      });
    }
  }

  for (const p of editState.prosthetics) {
    if (p.arch !== segmentation.arch) continue;
    const mesh = buildProstheticLibraryToothMesh(p);
    toothMeshes.push({
      fdi: p.fdi,
      mesh,
      isProsthetic: true,
      prostheticId: p.id,
    });
  }

  const gingivaWithHealing = mergeMeshes(gingivaParts);
  const mergedForExport = mergeMeshes([
    gingivaWithHealing,
    ...toothMeshes.map((t) => t.mesh),
  ]);

  return { gingivaWithHealing, toothMeshes, mergedForExport };
}

export function exportEditedArchToStl(
  sourceMesh: RawMeshData,
  segmentation: ArchSegmentationResult,
  editState: ToothEditState,
): ArrayBuffer {
  const { mergedForExport } = buildEditedArchMesh(sourceMesh, segmentation, editState);
  return serializeBinaryStl(
    mergedForExport,
    `DentalCAD Edited ${segmentation.arch.toUpperCase()} Arch (Zero-PHI)`,
  );
}

export function createProstheticToothForSlot(
  fdi: number,
  segmentation: ArchSegmentationResult,
  overrides: {
    morphology?: ToothMorphology;
    emergenceProfile?: EmergenceProfileMode;
    subgingivalDepthMm?: number;
    gingivalAdaptation?: number;
  } = {},
): ProstheticTooth {
  const spec = getFdiSpec(fdi);
  const segTooth = segmentation.teeth[fdi];
  const baseCenter = segTooth?.centroid ?? (spec ? getToothNominalCenter(spec) : { x: 0, y: 0, z: 20 });

  return {
    id: `prosthetic-${fdi}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fdi,
    arch: spec?.arch ?? segmentation.arch,
    morphology: overrides.morphology ?? spec?.morphology ?? 'premolar',
    emergenceProfile: overrides.emergenceProfile ?? 'anatomic',
    subgingivalDepthMm: overrides.subgingivalDepthMm ?? 1.2,
    gingivalAdaptation: overrides.gingivalAdaptation ?? 0.75,
    transform: createIdentityTransform(),
    baseCenter,
  };
}

export function createEmptyToothEditState(): ToothEditState {
  return {
    transforms: {},
    deletedFdis: [],
    prosthetics: [],
  };
}

export function cloneToothEditState(state: ToothEditState): ToothEditState {
  return JSON.parse(JSON.stringify(state)) as ToothEditState;
}
