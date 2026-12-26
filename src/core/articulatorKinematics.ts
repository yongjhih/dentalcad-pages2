import type {
  ArticulatorParams,
  CurveControlPoint,
  MandibularTransform,
  PhysiologicalCurvePreset,
  Vec3,
} from './types';

export const DEFAULT_CUSTOM_CURVE: CurveControlPoint[] = [
  { t: 0, y: 0 },
  { t: 0.25, y: 0.12 },
  { t: 0.65, y: 0.58 },
  { t: 1, y: 1 },
];

export const DEFAULT_ARTICULATOR_PARAMS: ArticulatorParams = {
  mode: 'hinge',
  stroke: 0,
  compoundOpen: 0,
  compoundProtrusion: 0,
  compoundLateral: 0,
  compoundVertical: 0,
  maxOpeningDeg: 28,
  condylarGuidanceDeg: 32,
  incisalGuidanceDeg: 40,
  bennettAngleDeg: 15,
  curvePreset: 'posselt',
  customCurve: DEFAULT_CUSTOM_CURVE,
  playing: false,
  speed: 1,
  showGuides: false,
};

/**
 * Anatomical posterior-superior TMJ condylar hinge axis relative to dental arch origin (mm).
 * Posterior (-Z = -78 mm) and Superior (+Y = +28 mm), centered on midline (X = 0).
 */
export const TMJ_HINGE_ORIGIN: Vec3 = { x: 0, y: 28, z: -78 };

export function evaluatePhysiologicalCurve(
  tInput: number,
  preset: PhysiologicalCurvePreset,
  customCurve: CurveControlPoint[] = DEFAULT_CUSTOM_CURVE,
): number {
  const t = Math.max(0, Math.min(1, tInput));
  switch (preset) {
    case 'pure_hinge':
      // Minimal condylar translation; rotational purity
      return t * 0.15;
    case 'early_translation':
      // Immediate anterior-inferior condylar slide
      return Math.pow(t, 0.65);
    case 'deep_bite':
      // Steep initial guidance followed by sudden release
      return t < 0.35 ? t * 0.2 : 0.07 + ((t - 0.35) / 0.65) * 0.93;
    case 'custom': {
      const pts = [...customCurve].sort((a, b) => a.t - b.t);
      if (pts.length === 0) return t;
      if (t <= pts[0].t) return pts[0].y;
      if (t >= pts[pts.length - 1].t) return pts[pts.length - 1].y;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (t >= a.t && t <= b.t) {
          const span = Math.max(1e-5, b.t - a.t);
          const local = (t - a.t) / span;
          return a.y + (b.y - a.y) * local;
        }
      }
      return t;
    }
    case 'posselt':
    default:
      // Biphasic Posselt envelope: pure terminal hinge rotation first ~35%, then smooth condylar translation
      if (t <= 0.35) {
        return (t / 0.35) * 0.08;
      }
      const u = (t - 0.35) / 0.65;
      return 0.08 + 0.92 * (u * u * (3 - 2 * u));
  }
}

/**
 * Compose column-major 4x4 matrix rotating around pivot P by Euler XYZ (radians) and translating by T.
 */
function buildPivotTransformMatrix(
  pivot: Vec3,
  rotXRad: number,
  rotYRad: number,
  rotZRad: number,
  trans: Vec3,
): Float32Array {
  const cx = Math.cos(rotXRad);
  const sx = Math.sin(rotXRad);
  const cy = Math.cos(rotYRad);
  const sy = Math.sin(rotYRad);
  const cz = Math.cos(rotZRad);
  const sz = Math.sin(rotZRad);

  // R = Rz * Ry * Rx
  const r00 = cy * cz;
  const r01 = cz * sx * sy - cx * sz;
  const r02 = cx * cz * sy + sx * sz;

  const r10 = cy * sz;
  const r11 = cx * cz + sx * sy * sz;
  const r12 = cx * sy * sz - cz * sx;

  const r20 = -sy;
  const r21 = cy * sx;
  const r22 = cx * cy;

  // M(v) = R*(v - P) + P + T = R*v + (P + T - R*P)
  const tx = pivot.x + trans.x - (r00 * pivot.x + r01 * pivot.y + r02 * pivot.z);
  const ty = pivot.y + trans.y - (r10 * pivot.x + r11 * pivot.y + r12 * pivot.z);
  const tz = pivot.z + trans.z - (r20 * pivot.x + r21 * pivot.y + r22 * pivot.z);

  // Column-major order for WebGL / Three.js
  return new Float32Array([
    r00, r10, r20, 0,
    r01, r11, r21, 0,
    r02, r12, r22, 0,
    tx, ty, tz, 1,
  ]);
}

export function applyMatrix4ToPoint(m: Float32Array, p: Vec3): Vec3 {
  return {
    x: m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12],
    y: m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13],
    z: m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14],
  };
}

export function computeMandibularTransform(params: ArticulatorParams): MandibularTransform {
  const s = Math.max(0, Math.min(1, params.stroke));
  const condRad = (params.condylarGuidanceDeg * Math.PI) / 180;
  const incRad = (params.incisalGuidanceDeg * Math.PI) / 180;
  const bennettRad = (params.bennettAngleDeg * Math.PI) / 180;

  let openDeg = 0;
  let rotYDeg = 0;
  let rotZDeg = 0;
  let tx = 0;
  let ty = 0;
  let tz = 0;

  const slideFactor = evaluatePhysiologicalCurve(s, params.curvePreset, params.customCurve);

  switch (params.mode) {
    case 'hinge': {
      // Positive rotX swings anterior (+Z) downward (-Y) around posterior-superior TMJ axis
      openDeg = s * params.maxOpeningDeg;
      const maxSlideMm = 11.5;
      const condSlide = slideFactor * maxSlideMm;
      tz += condSlide * Math.cos(condRad);
      ty -= condSlide * Math.sin(condRad);
      break;
    }
    case 'protrusion': {
      const maxProtMm = 8.5;
      const dist = s * maxProtMm;
      tz += dist;
      // Christensen phenomenon + anterior incisal guidance drops mandible smoothly
      ty -= dist * Math.tan(Math.min(incRad, 0.95)) * 0.42;
      openDeg = s * 3.8;
      break;
    }
    case 'lateral_left': {
      // Working condyle on patient left (+X), balancing condyle translates anteriorly & medially
      const maxLatMm = 7.5;
      const lat = s * maxLatMm;
      tx += lat;
      tz += lat * Math.sin(bennettRad) * 0.85;
      ty -= lat * Math.sin(condRad) * 0.35;
      rotYDeg = -s * 4.5;
      rotZDeg = s * 2.2;
      openDeg = s * 2.8;
      break;
    }
    case 'lateral_right': {
      const maxLatMm = 7.5;
      const lat = s * maxLatMm;
      tx -= lat;
      tz += lat * Math.sin(bennettRad) * 0.85;
      ty -= lat * Math.sin(condRad) * 0.35;
      rotYDeg = s * 4.5;
      rotZDeg = -s * 2.2;
      openDeg = s * 2.8;
      break;
    }
    case 'chewing': {
      // Teardrop masticatory cycle over s in [0, 1]
      const phase = s * Math.PI * 2;
      const openWave = (1 - Math.cos(phase)) * 0.5;
      openDeg = openWave * Math.min(params.maxOpeningDeg, 18);
      tx += Math.sin(phase) * 4.8;
      tz += Math.sin(phase * 0.5) * 2.2;
      ty -= openWave * 2.6;
      rotYDeg = -Math.sin(phase) * 2.5;
      break;
    }
    case 'parallel': {
      // Pure vertical occlusal separation without rotational distortion (ideal for tooth inspection)
      ty -= s * 16.0;
      break;
    }
    case 'compound': {
      const openStroke = Math.max(0, Math.min(1, params.compoundOpen));
      const openSlide = evaluatePhysiologicalCurve(openStroke, params.curvePreset, params.customCurve);
      openDeg = openStroke * params.maxOpeningDeg;
      tz += openSlide * 11.5 * Math.cos(condRad);
      ty -= openSlide * 11.5 * Math.sin(condRad);

      const prot = Math.max(0, Math.min(1, params.compoundProtrusion)) * 8.5;
      tz += prot;
      ty -= prot * Math.tan(Math.min(incRad, 0.95)) * 0.36;

      const lat = Math.max(-1, Math.min(1, params.compoundLateral)) * 7.5;
      // Negative = left (+X), Positive = right (-X)
      tx -= lat;
      tz += Math.abs(lat) * Math.sin(bennettRad) * 0.6;
      ty -= Math.abs(lat) * Math.sin(condRad) * 0.25;
      rotYDeg = (lat / 7.5) * 4.2;

      ty -= Math.max(0, params.compoundVertical);
      break;
    }
  }

  const rotXRad = (openDeg * Math.PI) / 180;
  const rotYRad = (rotYDeg * Math.PI) / 180;
  const rotZRad = (rotZDeg * Math.PI) / 180;

  const matrix = buildPivotTransformMatrix(TMJ_HINGE_ORIGIN, rotXRad, rotYRad, rotZRad, {
    x: tx,
    y: ty,
    z: tz,
  });

  const incisalOrigin: Vec3 = { x: 0, y: 0, z: 24 };
  const incisalMoved = applyMatrix4ToPoint(matrix, incisalOrigin);

  return {
    matrix,
    openingDeg: openDeg,
    translationMm: { x: tx, y: ty, z: tz },
    rotationDeg: { x: openDeg, y: rotYDeg, z: rotZDeg },
    hingeAxisOriginMm: { ...TMJ_HINGE_ORIGIN },
    incisalDisplacementMm: {
      x: incisalMoved.x - incisalOrigin.x,
      y: incisalMoved.y - incisalOrigin.y,
      z: incisalMoved.z - incisalOrigin.z,
    },
  };
}

export function sampleIncisalTrajectory(params: ArticulatorParams, steps = 32): Vec3[] {
  const pts: Vec3[] = [];
  const incisalOrigin: Vec3 = { x: 0, y: 0, z: 24 };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sampleParams: ArticulatorParams =
      params.mode === 'compound'
        ? {
            ...params,
            compoundOpen: params.compoundOpen * t,
            compoundProtrusion: params.compoundProtrusion * t,
            compoundLateral: params.compoundLateral * t,
            compoundVertical: params.compoundVertical * t,
          }
        : { ...params, stroke: t };
    const tf = computeMandibularTransform(sampleParams);
    pts.push(applyMatrix4ToPoint(tf.matrix, incisalOrigin));
  }
  return pts;
}
