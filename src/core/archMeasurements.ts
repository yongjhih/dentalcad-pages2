import type { ArchBiometrics, CaliperMeasurement, RawMeshData, Vec3 } from './types';

interface ArchLandmarks {
  interCanineMm: number;
  interMolarMm: number;
  archDepthMm: number;
  incisalEdgeZ: number;
  incisalEdgeY: number;
  midlineX: number;
}

function extractArchLandmarks(mesh: RawMeshData | null, isUpper: boolean): ArchLandmarks {
  if (!mesh || mesh.positions.length === 0) {
    return {
      interCanineMm: 0,
      interMolarMm: 0,
      archDepthMm: 0,
      incisalEdgeZ: 0,
      incisalEdgeY: 0,
      midlineX: 0,
    };
  }

  const { positions, bounds } = mesh;
  const zMin = bounds.min.z;
  const zMax = bounds.max.z;
  const zSpan = Math.max(1, zMax - zMin);

  // Sample occlusal crown band (lower 45% of upper arch, upper 45% of lower arch)
  const yCut = isUpper
    ? bounds.min.y + bounds.size.y * 0.48
    : bounds.max.y - bounds.size.y * 0.48;

  // Canine band: ~68%..82% from posterior to anterior
  const canineZMin = zMin + zSpan * 0.66;
  const canineZMax = zMin + zSpan * 0.84;
  // First molar band: ~24%..46% from posterior to anterior
  const molarZMin = zMin + zSpan * 0.24;
  const molarZMax = zMin + zSpan * 0.48;
  // Incisal anterior band: top 14% Z
  const incisalZMin = zMax - zSpan * 0.14;

  let canMinX = Infinity;
  let canMaxX = -Infinity;
  let molMinX = Infinity;
  let molMaxX = -Infinity;
  let incSumX = 0;
  let incCount = 0;
  let incExtremeY = isUpper ? Infinity : -Infinity;
  let incMaxZ = -Infinity;

  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];

    const inCrownBand = isUpper ? y <= yCut : y >= yCut;
    if (!inCrownBand) continue;

    if (z >= canineZMin && z <= canineZMax) {
      if (x < canMinX) canMinX = x;
      if (x > canMaxX) canMaxX = x;
    }
    if (z >= molarZMin && z <= molarZMax) {
      if (x < molMinX) molMinX = x;
      if (x > molMaxX) molMaxX = x;
    }
    if (z >= incisalZMin) {
      incSumX += x;
      incCount++;
      if (z > incMaxZ) incMaxZ = z;
      if (isUpper ? y < incExtremeY : y > incExtremeY) {
        incExtremeY = y;
      }
    }
  }

  // Convert outer buccal spans to anatomical cusp-tip widths (~85% of outer crown envelope)
  const rawCanine = Number.isFinite(canMinX) && Number.isFinite(canMaxX) ? canMaxX - canMinX : bounds.size.x * 0.56;
  const rawMolar = Number.isFinite(molMinX) && Number.isFinite(molMaxX) ? molMaxX - molMinX : bounds.size.x * 0.84;

  return {
    interCanineMm: rawCanine * 0.84,
    interMolarMm: rawMolar * 0.86,
    archDepthMm: zSpan * 0.72,
    incisalEdgeZ: Number.isFinite(incMaxZ) ? incMaxZ : zMax,
    incisalEdgeY: Number.isFinite(incExtremeY) ? incExtremeY : isUpper ? bounds.min.y : bounds.max.y,
    midlineX: incCount > 0 ? incSumX / incCount : bounds.center.x,
  };
}

export function computeArchBiometrics(
  upper: RawMeshData | null,
  lower: RawMeshData | null,
): ArchBiometrics {
  const u = extractArchLandmarks(upper, true);
  const l = extractArchLandmarks(lower, false);

  const overjet = upper && lower ? u.incisalEdgeZ - l.incisalEdgeZ : 0;
  // Positive overbite when upper incisal edge drops below lower incisal edge (l.Y > u.Y)
  const overbite = upper && lower ? l.incisalEdgeY - u.incisalEdgeY : 0;
  const midline = upper && lower ? u.midlineX - l.midlineX : 0;

  return {
    upperInterCanineMm: Number(u.interCanineMm.toFixed(1)),
    lowerInterCanineMm: Number(l.interCanineMm.toFixed(1)),
    upperInterMolarMm: Number(u.interMolarMm.toFixed(1)),
    lowerInterMolarMm: Number(l.interMolarMm.toFixed(1)),
    upperArchDepthMm: Number(u.archDepthMm.toFixed(1)),
    lowerArchDepthMm: Number(l.archDepthMm.toFixed(1)),
    overjetMm: Number(overjet.toFixed(1)),
    overbiteMm: Number(overbite.toFixed(1)),
    midlineDeviationMm: Number(midline.toFixed(1)),
    upperArchRatio: u.archDepthMm > 0 ? Number((u.interMolarMm / u.archDepthMm).toFixed(2)) : 0,
    lowerArchRatio: l.archDepthMm > 0 ? Number((l.interMolarMm / l.archDepthMm).toFixed(2)) : 0,
  };
}

export function createCaliperMeasurement(start: Vec3, end: Vec3, id?: string): CaliperMeasurement {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  const dist = Math.hypot(dx, dy, dz);
  return {
    id: id ?? `caliper-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    start: { ...start },
    end: { ...end },
    distanceMm: Number(dist.toFixed(2)),
    delta: {
      x: Number(dx.toFixed(2)),
      y: Number(dy.toFixed(2)),
      z: Number(dz.toFixed(2)),
    },
  };
}
