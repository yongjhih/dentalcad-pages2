export type ArchSide = 'upper' | 'lower';
export type Quadrant = 1 | 2 | 3 | 4;

export type ToothMorphology =
  | 'central_incisor'
  | 'lateral_incisor'
  | 'canine'
  | 'premolar'
  | 'first_molar'
  | 'second_molar';

export type ScannerVendor =
  | 'itero'
  | '3shape'
  | 'medit'
  | 'shining3d'
  | 'carestream'
  | 'generic'
  | 'synthetic';

export type ClinicalViewAngle = 'front' | 'upper' | 'lower' | 'right' | 'left';
export type CameraPreset =
  | 'front'
  | 'upper'
  | 'lower'
  | 'right'
  | 'left'
  | 'iso';

export type ShadingMode =
  | 'enamel'
  | 'photo'
  | 'plaster'
  | 'normals'
  | 'wireframe'
  | 'translucent';

export type ArticulatorMode =
  | 'hinge'
  | 'protrusion'
  | 'lateral_left'
  | 'lateral_right'
  | 'chewing'
  | 'parallel'
  | 'compound';

export type PhysiologicalCurvePreset =
  | 'posselt'
  | 'pure_hinge'
  | 'early_translation'
  | 'deep_bite'
  | 'custom';

export type DiffDisplayMode = 'heatmap' | 'ghost' | 'both';
export type DiffPresetId = 'alignment' | 'expansion' | 'wear';
export type EmergenceProfileMode = 'anatomic' | 'ovate_pontic' | 'implant';
export type InspectorTab = 'case' | 'articulator' | 'photos' | 'diff' | 'editor';
export type Locale = 'en' | 'zh-TW';
export type ThemeMode = 'light' | 'dark';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BoundingBox3 {
  min: Vec3;
  max: Vec3;
  size: Vec3;
  center: Vec3;
}

export interface RawMeshData {
  /** Flat XYZ vertex positions, length = triangleCount * 9 (non-indexed) */
  positions: Float32Array;
  /** Flat XYZ vertex normals, length = triangleCount * 9 */
  normals: Float32Array;
  triangleCount: number;
  bounds: BoundingBox3;
  /** Optional per-vertex tooth FDI assignment (0 = gingiva, 11..47 = FDI) */
  toothIds?: Uint8Array;
}

export interface FdiToothSpec {
  fdi: number;
  arch: ArchSide;
  quadrant: Quadrant;
  positionIndex: number; // 1 (central) .. 7 (2nd molar)
  side: 'right' | 'left';
  morphology: ToothMorphology;
  nameEn: string;
  nameZh: string;
  /** Nominal mesiodistal width (mm) */
  widthMm: number;
  /** Nominal buccolingual thickness (mm) */
  depthMm: number;
  /** Nominal clinical crown height (mm) */
  heightMm: number;
  /** Arch parameter angle in radians from anterior midline (0 = midline, +/- PI/2 = posterior) */
  archAngleRad: number;
}

export interface ClinicalPhoto {
  id: string;
  view: ClinicalViewAngle;
  filename: string;
  dataUrl: string;
  synthetic?: boolean;
}

export interface CaseMetadata {
  caseId: string;
  orderNumber: string;
  vendor: ScannerVendor;
  scanDate: string;
  patientName: string;
  doctorName: string;
  clinicName: string;
  treatmentType: string;
  toothRange: string;
  notes: string;
  rawXml: string;
  pdfFilenames: string[];
  synthetic: boolean;
}

export interface DentalCase {
  id: string;
  title: string;
  createdAt: string;
  metadata: CaseMetadata;
  upperMesh: RawMeshData | null;
  lowerMesh: RawMeshData | null;
  upperStlBuffer?: ArrayBuffer;
  lowerStlBuffer?: ArrayBuffer;
  photos: ClinicalPhoto[];
  synthetic: boolean;
}

export interface CurveControlPoint {
  t: number; // 0..1
  y: number; // 0..1
}

export interface ArticulatorParams {
  mode: ArticulatorMode;
  /** Primary normalized excursion stroke 0..1 */
  stroke: number;
  /** Compound mixer channels */
  compoundOpen: number; // 0..1
  compoundProtrusion: number; // 0..1
  compoundLateral: number; // -1..1 (negative left, positive right)
  compoundVertical: number; // 0..15 mm
  maxOpeningDeg: number; // 0..45 deg
  condylarGuidanceDeg: number; // 0..60 deg
  incisalGuidanceDeg: number; // 0..60 deg
  bennettAngleDeg: number; // 0..30 deg
  curvePreset: PhysiologicalCurvePreset;
  customCurve: CurveControlPoint[];
  playing: boolean;
  speed: number; // 0.25..3
  showGuides: boolean;
}

export interface MandibularTransform {
  /** Column-major 4x4 homogeneous transform matrix (Three.js Matrix4 compatible) */
  matrix: Float32Array;
  openingDeg: number;
  translationMm: Vec3;
  rotationDeg: Vec3;
  hingeAxisOriginMm: Vec3;
  incisalDisplacementMm: Vec3;
}

export interface OcclusogramStats {
  minClearanceMm: number;
  meanContactMm: number;
  contactAreaMm2: number;
  heavyBiteAreaMm2: number;
  leftPercent: number;
  rightPercent: number;
  anteriorPercent: number;
  posteriorPercent: number;
  contactVertexCount: number;
  heavyVertexCount: number;
  rangeMaxMm: number;
}

export interface OcclusogramResult {
  /** RGB vertex colors for upper arch (0..1), length = vertexCount * 3 */
  upperColors: Float32Array;
  /** Per-vertex mask (1 = colored by occlusogram, 0 = base surface) */
  upperMask: Float32Array;
  /** RGB vertex colors for lower arch (0..1) */
  lowerColors: Float32Array;
  lowerMask: Float32Array;
  stats: OcclusogramStats;
}

export interface ArchBiometrics {
  upperInterCanineMm: number;
  lowerInterCanineMm: number;
  upperInterMolarMm: number;
  lowerInterMolarMm: number;
  upperArchDepthMm: number;
  lowerArchDepthMm: number;
  overjetMm: number;
  overbiteMm: number;
  midlineDeviationMm: number;
  upperArchRatio: number;
  lowerArchRatio: number;
}

export interface CaliperMeasurement {
  id: string;
  start: Vec3;
  end: Vec3;
  distanceMm: number;
  delta: Vec3;
}

export interface ModelDiffStats {
  rmsdMm: number;
  meanAbsDevMm: number;
  meanSignedDevMm: number;
  maxPositiveMm: number;
  maxNegativeMm: number;
  withinTolerancePercent: number;
  toleranceMm: number;
  scaleMaxMm: number;
  sampleCount: number;
}

export interface ModelDiffResult {
  vertexDeviations: Float32Array;
  vertexColors: Float32Array;
  stats: ModelDiffStats;
  autoOffsetMm: Vec3;
}

export interface ToothTransform {
  translate: Vec3; // mm
  rotateDeg: Vec3; // deg
  scale: Vec3; // multiplier (default 1,1,1)
}

export interface SegmentedTooth {
  fdi: number;
  arch: ArchSide;
  present: boolean;
  edentulous: boolean;
  centroid: Vec3;
  bounds: BoundingBox3;
  crownTriangleIndices: number[];
  crownMesh: RawMeshData | null;
  confidence: number;
}

export interface ProstheticTooth {
  id: string;
  fdi: number;
  arch: ArchSide;
  morphology: ToothMorphology;
  emergenceProfile: EmergenceProfileMode;
  subgingivalDepthMm: number;
  gingivalAdaptation: number; // 0..1
  transform: ToothTransform;
  baseCenter: Vec3;
}

export interface ToothEditState {
  transforms: Record<number, ToothTransform>;
  deletedFdis: number[];
  prosthetics: ProstheticTooth[];
}

export interface ViewerUrlState {
  view?: CameraPreset;
  shade?: ShadingMode;
  photo?: boolean;
  mode?: ArticulatorMode;
  stroke?: number;
  occ?: boolean;
  diff?: boolean;
  edit?: boolean;
  tab?: InspectorTab;
  theme?: ThemeMode;
  palette?: string;
  lang?: Locale;
}

const MORPHOLOGY_SPECS: Array<{
  pos: number;
  morphology: ToothMorphology;
  nameEn: string;
  nameZh: string;
  upperW: number;
  lowerW: number;
  upperD: number;
  lowerD: number;
  upperH: number;
  lowerH: number;
  angleDeg: number;
}> = [
  { pos: 1, morphology: 'central_incisor', nameEn: 'Central Incisor', nameZh: '正中門齒', upperW: 8.6, lowerW: 5.5, upperD: 7.0, lowerD: 6.0, upperH: 10.4, lowerH: 9.0, angleDeg: 8 },
  { pos: 2, morphology: 'lateral_incisor', nameEn: 'Lateral Incisor', nameZh: '側門齒', upperW: 6.8, lowerW: 6.0, upperD: 6.2, lowerD: 6.2, upperH: 9.2, lowerH: 9.2, angleDeg: 21 },
  { pos: 3, morphology: 'canine', nameEn: 'Canine', nameZh: '犬齒', upperW: 7.8, lowerW: 6.9, upperD: 8.0, lowerD: 7.4, upperH: 10.2, lowerH: 10.4, angleDeg: 35 },
  { pos: 4, morphology: 'premolar', nameEn: 'First Premolar', nameZh: '第一小臼齒', upperW: 7.2, lowerW: 7.0, upperD: 9.0, lowerD: 7.6, upperH: 8.4, lowerH: 8.2, angleDeg: 49 },
  { pos: 5, morphology: 'premolar', nameEn: 'Second Premolar', nameZh: '第二小臼齒', upperW: 6.9, lowerW: 7.1, upperD: 9.0, lowerD: 8.1, upperH: 8.0, lowerH: 8.0, angleDeg: 63 },
  { pos: 6, morphology: 'first_molar', nameEn: 'First Molar', nameZh: '第一大臼齒', upperW: 10.4, lowerW: 11.0, upperD: 11.2, lowerD: 10.5, upperH: 7.7, lowerH: 7.5, angleDeg: 78 },
  { pos: 7, morphology: 'second_molar', nameEn: 'Second Molar', nameZh: '第二大臼齒', upperW: 9.4, lowerW: 10.2, upperD: 10.8, lowerD: 10.0, upperH: 7.3, lowerH: 7.0, angleDeg: 93 },
];

export const FDI_CATALOG: FdiToothSpec[] = (() => {
  const specs: FdiToothSpec[] = [];
  // Upper Right Q1: 17..11, Upper Left Q2: 21..27
  for (let i = MORPHOLOGY_SPECS.length - 1; i >= 0; i--) {
    const m = MORPHOLOGY_SPECS[i];
    specs.push({
      fdi: 10 + m.pos,
      arch: 'upper',
      quadrant: 1,
      positionIndex: m.pos,
      side: 'right',
      morphology: m.morphology,
      nameEn: `Upper Right ${m.nameEn}`,
      nameZh: `上右${m.nameZh}`,
      widthMm: m.upperW,
      depthMm: m.upperD,
      heightMm: m.upperH,
      archAngleRad: (-m.angleDeg * Math.PI) / 180,
    });
  }
  for (const m of MORPHOLOGY_SPECS) {
    specs.push({
      fdi: 20 + m.pos,
      arch: 'upper',
      quadrant: 2,
      positionIndex: m.pos,
      side: 'left',
      morphology: m.morphology,
      nameEn: `Upper Left ${m.nameEn}`,
      nameZh: `上左${m.nameZh}`,
      widthMm: m.upperW,
      depthMm: m.upperD,
      heightMm: m.upperH,
      archAngleRad: (m.angleDeg * Math.PI) / 180,
    });
  }
  // Lower Right Q4: 47..41, Lower Left Q3: 31..37
  for (let i = MORPHOLOGY_SPECS.length - 1; i >= 0; i--) {
    const m = MORPHOLOGY_SPECS[i];
    specs.push({
      fdi: 40 + m.pos,
      arch: 'lower',
      quadrant: 4,
      positionIndex: m.pos,
      side: 'right',
      morphology: m.morphology,
      nameEn: `Lower Right ${m.nameEn}`,
      nameZh: `下右${m.nameZh}`,
      widthMm: m.lowerW,
      depthMm: m.lowerD,
      heightMm: m.lowerH,
      archAngleRad: (-m.angleDeg * Math.PI) / 180,
    });
  }
  for (const m of MORPHOLOGY_SPECS) {
    specs.push({
      fdi: 30 + m.pos,
      arch: 'lower',
      quadrant: 3,
      positionIndex: m.pos,
      side: 'left',
      morphology: m.morphology,
      nameEn: `Lower Left ${m.nameEn}`,
      nameZh: `下左${m.nameZh}`,
      widthMm: m.lowerW,
      depthMm: m.lowerD,
      heightMm: m.lowerH,
      archAngleRad: (m.angleDeg * Math.PI) / 180,
    });
  }
  return specs;
})();

export const FDI_UPPER_ORDER = [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27] as const;
export const FDI_LOWER_ORDER = [47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37] as const;

export function getFdiSpec(fdi: number): FdiToothSpec | undefined {
  return FDI_CATALOG.find((s) => s.fdi === fdi);
}

export function createIdentityTransform(): ToothTransform {
  return {
    translate: { x: 0, y: 0, z: 0 },
    rotateDeg: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
  };
}
