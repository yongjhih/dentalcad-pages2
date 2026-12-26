import { computeBoundingBox, computeFaceNormals, mergeMeshes, serializeBinaryStl } from './stl';
import {
  FDI_CATALOG,
  type ArchSide,
  type ClinicalPhoto,
  type ClinicalViewAngle,
  type DentalCase,
  type FdiToothSpec,
  type RawMeshData,
  type ToothMorphology,
  type Vec3,
} from './types';

/**
 * Coordinate convention (clinical millimeter space):
 * - X: Patient Left (+X) / Patient Right (-X)
 * - Y: Superior / Cranial (+Y) / Inferior (+mandibular down = -Y)
 * - Z: Anterior / Labial (+Z) / Posterior / Condylar (-Z)
 * Occlusal plane sits near Y = 0.
 */

export function getArchCurvePoint(arch: ArchSide, angleRad: number): { pos: Vec3; tangentAngle: number } {
  const rx = arch === 'upper' ? 27.6 : 24.0;
  const rz = arch === 'upper' ? 31.2 : 28.0;
  // Smooth continuous mandibular arch spacing progression so #43-#42-#41-#31-#32-#33 sit in tight proximal contact
  const absA = Math.abs(angleRad);
  const effAngle =
    arch === 'lower'
      ? angleRad * (0.82 + 0.18 * Math.min(1, absA / 1.45))
      : angleRad;
  const x = Math.sin(effAngle) * rx;
  const cosA = Math.cos(effAngle);
  const z = cosA * rz - 6.0;
  const dx = Math.cos(effAngle) * rx;
  const dz = -Math.sin(effAngle) * rz;
  const tangentAngle = Math.atan2(dx, dz);
  return {
    pos: { x, y: 0, z },
    tangentAngle,
  };
}

export function buildToothCrownMesh(
  morphology: ToothMorphology,
  widthMm: number,
  depthMm: number,
  heightMm: number,
  arch: ArchSide,
  fdi = 0,
  segmentsU = 18,
  segmentsV = 12,
): RawMeshData {
  const dir = arch === 'upper' ? -1 : 1; // upper crowns point toward -Y, lower toward +Y
  const positions: number[] = [];
  const toothIds: number[] = [];

  const grid: Vec3[][] = [];
  for (let v = 0; v <= segmentsV; v++) {
    const t = v / segmentsV; // 0 = gingival CEJ margin, 1 = occlusal / incisal edge
    const ring: Vec3[] = [];
    for (let u = 0; u <= segmentsU; u++) {
      const phi = (u / segmentsU) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      // Superellipse cross section (rounded square for molars/premolars, ovoid for incisors/canines)
      const sqExp =
        morphology === 'first_molar' || morphology === 'second_molar'
          ? 0.68
          : morphology === 'premolar'
            ? 0.78
            : 0.9;
      const sx = Math.sign(cosP) * Math.pow(Math.abs(cosP), sqExp);
      const sz = Math.sign(sinP) * Math.pow(Math.abs(sinP), sqExp);

      // Natural crown cervical bulge then occlusal taper
      const bulge = Math.sin(t * Math.PI * 0.85) * 0.16 + 0.86;
      const occlusalPinch = t > 0.82 ? 1 - ((t - 0.82) / 0.18) * 0.28 : 1;
      let rx = widthMm * 0.515 * bulge * occlusalPinch;
      let rz = depthMm * 0.49 * bulge * occlusalPinch;

      if (morphology === 'central_incisor' || morphology === 'lateral_incisor') {
        // Thin chisel-like incisal edge in labiolingual dimension
        rz *= 1 - t * 0.62;
        rx *= 0.88 + t * 0.16;
      } else if (morphology === 'canine') {
        rx *= 1 - Math.pow(t, 2.2) * 0.45;
        rz *= 1 - Math.pow(t, 2.0) * 0.48;
      }

      const x = sx * rx;
      const z = sz * rz;

      // Scalloped CEJ base wave at t -> 0
      const cejScallop = (1 - t) * (1 - t) * Math.cos(phi * 2) * 0.85;

      // Occlusal anatomy relief near t -> 1
      let cuspRelief = 0;
      const topWeight = Math.pow(t, 2.4);
      if (morphology === 'first_molar' || morphology === 'second_molar') {
        // 4-cusp occlusal table with central fossa
        cuspRelief =
          topWeight *
          (0.65 * Math.cos(phi * 2 - Math.PI * 0.5) * Math.cos(phi * 2 - Math.PI * 0.5) +
            0.45 * Math.abs(Math.sin(phi * 2)) -
            0.55);
      } else if (morphology === 'premolar') {
        // Buccal & lingual dual cusps with mesiodistal groove
        cuspRelief = topWeight * (0.95 * Math.abs(sinP) - 0.45);
      } else if (morphology === 'canine') {
        // Prominent single cusp tip
        cuspRelief = topWeight * (1.25 - 0.45 * Math.abs(cosP));
      } else {
        // Subtle mamelon / flat incisal edge
        cuspRelief = topWeight * (0.2 * Math.cos(phi * 2) - 0.08);
      }

      const y = dir * (t * heightMm + cejScallop + cuspRelief);
      ring.push({ x, y, z });
    }
    grid.push(ring);
  }

  const pushTri = (a: Vec3, b: Vec3, c: Vec3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    toothIds.push(fdi, fdi, fdi);
  };

  for (let v = 0; v < segmentsV; v++) {
    for (let u = 0; u < segmentsU; u++) {
      const a = grid[v][u];
      const b = grid[v][u + 1];
      const c = grid[v + 1][u + 1];
      const d = grid[v + 1][u];
      if (dir > 0) {
        pushTri(a, b, c);
        pushTri(a, c, d);
      } else {
        pushTri(a, c, b);
        pushTri(a, d, c);
      }
    }
  }

  // Occlusal / incisal cap closing the crown smoothly
  const topRing = grid[segmentsV];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let u = 0; u < segmentsU; u++) {
    cx += topRing[u].x;
    cy += topRing[u].y;
    cz += topRing[u].z;
  }
  const fossaDrop =
    morphology === 'first_molar' || morphology === 'second_molar'
      ? -1.1
      : morphology === 'premolar'
        ? -0.75
        : morphology === 'canine'
          ? 0.55
          : 0.1;
  const capCenter: Vec3 = {
    x: cx / segmentsU,
    y: cy / segmentsU + dir * fossaDrop,
    z: cz / segmentsU,
  };
  for (let u = 0; u < segmentsU; u++) {
    if (dir > 0) {
      pushTri(topRing[u], topRing[u + 1], capCenter);
    } else {
      pushTri(topRing[u], capCenter, topRing[u + 1]);
    }
  }

  // Cervical root base cap so extracted crown is watertight
  const botRing = grid[0];
  const baseCenter: Vec3 = { x: 0, y: -dir * 0.4, z: 0 };
  for (let u = 0; u < segmentsU; u++) {
    if (dir > 0) {
      pushTri(botRing[u + 1], botRing[u], baseCenter);
    } else {
      pushTri(botRing[u], botRing[u + 1], baseCenter);
    }
  }

  const posArr = new Float32Array(positions);
  return {
    positions: posArr,
    normals: computeFaceNormals(posArr),
    triangleCount: posArr.length / 9,
    bounds: computeBoundingBox(posArr),
    toothIds: new Uint8Array(toothIds),
  };
}

function transformRawMesh(
  mesh: RawMeshData,
  offset: Vec3,
  yawRad: number,
  tiltXRad = 0,
): RawMeshData {
  const out = new Float32Array(mesh.positions.length);
  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  const cx = Math.cos(tiltXRad);
  const sx = Math.sin(tiltXRad);

  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x0 = mesh.positions[i];
    const y0 = mesh.positions[i + 1];
    const z0 = mesh.positions[i + 2];
    // Tilt around X (labial torque)
    const y1 = y0 * cx - z0 * sx;
    const z1 = y0 * sx + z0 * cx;
    // Rotate around Y (arch curve alignment)
    const x2 = x0 * cy + z1 * sy;
    const z2 = -x0 * sy + z1 * cy;
    out[i] = x2 + offset.x;
    out[i + 1] = y1 + offset.y;
    out[i + 2] = z2 + offset.z;
  }

  return {
    positions: out,
    normals: computeFaceNormals(out),
    triangleCount: mesh.triangleCount,
    bounds: computeBoundingBox(out),
    toothIds: mesh.toothIds ? new Uint8Array(mesh.toothIds) : undefined,
  };
}

function buildGingivaBaseMesh(arch: ArchSide, segmentsAlong = 56, segmentsRing = 14): RawMeshData {
  const dir = arch === 'upper' ? 1 : -1; // upper gingiva extends +Y, lower extends -Y
  const baseY = arch === 'upper' ? 6.8 : -6.2;
  const ridgeDepth = 7.4;
  const ridgeWidth = arch === 'upper' ? 6.6 : 5.9;
  const positions: number[] = [];
  const grid: Vec3[][] = [];

  for (let i = 0; i <= segmentsAlong; i++) {
    const frac = i / segmentsAlong;
    const angle = (-104 + frac * 208) * (Math.PI / 180);
    const { pos } = getArchCurvePoint(arch, angle);
    // Outward normal in XZ plane
    const outX = Math.sin(angle);
    const outZ = Math.cos(angle);
    const ring: Vec3[] = [];

    for (let j = 0; j <= segmentsRing; j++) {
      const theta = (j / segmentsRing) * Math.PI * 2;
      const radial = Math.cos(theta) * ridgeWidth;
      const vertical = Math.sin(theta) * (ridgeDepth * 0.52);
      // Pronounced interdental gingival papillae scallops hugging cervical CEJ margins
      const onCrest = Math.max(0, -Math.sin(theta));
      const scallop = Math.sin(frac * Math.PI * 14) * 0.95 * onCrest;
      const buccalContour = Math.cos(frac * Math.PI * 14) * 0.35 * Math.abs(Math.cos(theta));
      const y = baseY + dir * (ridgeDepth * 0.44 + vertical + scallop);
      ring.push({
        x: pos.x + outX * (radial + buccalContour),
        y,
        z: pos.z + outZ * (radial + buccalContour),
      });
    }
    grid.push(ring);
  }

  const pushTri = (a: Vec3, b: Vec3, c: Vec3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < segmentsAlong; i++) {
    for (let j = 0; j < segmentsRing; j++) {
      const a = grid[i][j];
      const b = grid[i + 1][j];
      const c = grid[i + 1][j + 1];
      const d = grid[i][j + 1];
      if (dir > 0) {
        pushTri(a, b, c);
        pushTri(a, c, d);
      } else {
        pushTri(a, c, b);
        pushTri(a, d, c);
      }
    }
  }

  // Cap posterior ends of the horseshoe
  const capEnd = (ring: Vec3[], flip: boolean) => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < segmentsRing; j++) {
      cx += ring[j].x;
      cy += ring[j].y;
      cz += ring[j].z;
    }
    const center: Vec3 = {
      x: cx / segmentsRing,
      y: cy / segmentsRing,
      z: cz / segmentsRing,
    };
    for (let j = 0; j < segmentsRing; j++) {
      if (flip) pushTri(ring[j], ring[j + 1], center);
      else pushTri(ring[j + 1], ring[j], center);
    }
  };
  capEnd(grid[0], dir < 0);
  capEnd(grid[segmentsAlong], dir > 0);

  const posArr = new Float32Array(positions);
  return {
    positions: posArr,
    normals: computeFaceNormals(posArr),
    triangleCount: posArr.length / 9,
    bounds: computeBoundingBox(posArr),
    toothIds: new Uint8Array((posArr.length / 9) * 3), // 0 = gingiva
  };
}

export function getToothNominalCenter(spec: FdiToothSpec): Vec3 {
  const { pos } = getArchCurvePoint(spec.arch, spec.archAngleRad);
  // Upper crowns start around Y = +7.8 and descend toward Y = -1.2 (creating ~2.4mm overbite on anteriors)
  const cervicalY =
    spec.arch === 'upper'
      ? 7.8 + (spec.positionIndex <= 3 ? 0.5 : -0.4)
      : -7.2 + (spec.positionIndex <= 3 ? -0.4 : 0.3);
  return {
    x: pos.x,
    y: cervicalY,
    z: pos.z,
  };
}

export function generateSyntheticArch(
  arch: ArchSide,
  options: { missingFdis?: number[]; segmentsU?: number; segmentsV?: number } = {},
): RawMeshData {
  const missing = new Set(options.missingFdis ?? []);
  const segU = options.segmentsU ?? 16;
  const segV = options.segmentsV ?? 10;

  const meshes: RawMeshData[] = [buildGingivaBaseMesh(arch)];
  const specs = FDI_CATALOG.filter((s) => s.arch === arch);

  for (const spec of specs) {
    if (missing.has(spec.fdi)) continue;
    const crown = buildToothCrownMesh(
      spec.morphology,
      spec.widthMm,
      spec.depthMm,
      spec.heightMm,
      arch,
      spec.fdi,
      segU,
      segV,
    );
    const center = getToothNominalCenter(spec);
    // Align buccal surface outward along arch normal
    const yaw = spec.archAngleRad;
    const labialTorque =
      spec.positionIndex <= 2 ? (arch === 'upper' ? 0.14 : -0.08) : 0;
    meshes.push(transformRawMesh(crown, center, yaw, labialTorque));
  }

  return mergeMeshes(meshes);
}

function createSyntheticClinicalPhotoDataUrl(view: ClinicalViewAngle, label: string): string {
  const isOcclusal = view === 'upper' || view === 'lower';
  const teethSvg = isOcclusal
    ? `<defs>
         <radialGradient id="g-gum" cx="50%" cy="55%" r="55%">
           <stop offset="0%" stop-color="#e29ba5"/>
           <stop offset="100%" stop-color="#c97280"/>
         </radialGradient>
         <linearGradient id="g-enamel" x1="0%" y1="0%" x2="0%" y2="100%">
           <stop offset="0%" stop-color="#fcf9f2"/>
           <stop offset="100%" stop-color="#ece3d2"/>
         </linearGradient>
       </defs>
       <rect width="480" height="320" fill="#e6adb6"/>
       <path d="M84,264 C84,64 396,64 396,264" fill="none" stroke="url(#g-gum)" stroke-width="76" stroke-linecap="round"/>
       <path d="M110,250 C110,94 370,94 370,250" fill="none" stroke="url(#g-enamel)" stroke-width="38" stroke-linecap="round"/>`
    : `<defs>
         <linearGradient id="g-gingiva-u" x1="0%" y1="0%" x2="0%" y2="100%">
           <stop offset="0%" stop-color="#c76e7c"/>
           <stop offset="100%" stop-color="#e39aa5"/>
         </linearGradient>
         <linearGradient id="g-gingiva-l" x1="0%" y1="0%" x2="0%" y2="100%">
           <stop offset="0%" stop-color="#e39aa5"/>
           <stop offset="100%" stop-color="#c46a78"/>
         </linearGradient>
         <linearGradient id="g-tooth" x1="0%" y1="0%" x2="0%" y2="100%">
           <stop offset="0%" stop-color="#efe6d6"/>
           <stop offset="45%" stop-color="#fbf8f1"/>
           <stop offset="100%" stop-color="#f3ece0"/>
         </linearGradient>
       </defs>
       <rect width="480" height="320" fill="#d98793"/>
       <rect x="0" y="0" width="480" height="114" fill="url(#g-gingiva-u)"/>
       <rect x="0" y="206" width="480" height="114" fill="url(#g-gingiva-l)"/>
       <rect x="0" y="108" width="480" height="104" fill="url(#g-tooth)"/>
       ${Array.from({ length: 12 }, (_, idx) => {
         const x = 24 + idx * 36;
         return `<path d="M${x},110 Q${x + 17},103 ${x + 34},110 L${x + 33},159 Q${x + 17},163 ${x + 1},159 Z" fill="url(#g-tooth)"/>
                 <path d="M${x + 1},161 Q${x + 17},157 ${x + 33},161 L${x + 34},208 Q${x + 17},215 ${x},208 Z" fill="url(#g-tooth)"/>`;
       }).join('')}`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320" width="480" height="320">
    ${teethSvg}
    <rect x="8" y="6" width="150" height="18" rx="1" fill="rgba(17,19,21,0.68)"/>
    <text x="14" y="18" fill="#ffffff" font-family="monospace" font-size="9" font-weight="700">SYN · ${label.toUpperCase()}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function generateSyntheticPhotos(): ClinicalPhoto[] {
  const views: Array<{ view: ClinicalViewAngle; label: string }> = [
    { view: 'front', label: 'Front Occlusion' },
    { view: 'upper', label: 'Upper Occlusal' },
    { view: 'lower', label: 'Lower Occlusal' },
    { view: 'right', label: 'Right Buccal' },
    { view: 'left', label: 'Left Buccal' },
  ];
  return views.map(({ view, label }) => ({
    id: `syn-photo-${view}`,
    view,
    filename: `synthetic_${view}.svg`,
    dataUrl: createSyntheticClinicalPhotoDataUrl(view, label),
    synthetic: true,
  }));
}

export function createSyntheticCalibrationCase(
  options: { id?: string; title?: string; missingFdis?: number[] } = {},
): DentalCase {
  const id = options.id ?? 'synthetic-calibration-01';
  const missingFdis = options.missingFdis ?? [];
  const upperMesh = generateSyntheticArch('upper', { missingFdis });
  const lowerMesh = generateSyntheticArch('lower', { missingFdis });
  const toothRange = missingFdis.length > 0
    ? `17-27, 47-37 (Edentulous: ${missingFdis.map((f) => `#${f}`).join(', ')})`
    : '17-27, 47-37 (28 Permanent Teeth)';

  const rawXml = `<?xml version="1.0" encoding="UTF-8"?>
<DentalOrder Schema="Zero-PHI-Calibration-1.0">
  <OrderNumber>SYN-2026-001</OrderNumber>
  <ScannerVendor>Synthetic Calibration Sandbox</ScannerVendor>
  <ScanDate>2026-12-26</ScanDate>
  <PatientName>SYNTHETIC CALIBRATION PHANTOM</PatientName>
  <DoctorName>Dr. Reference Clinician</DoctorName>
  <PracticeName>Zero-PHI Calibration Lab</PracticeName>
  <TreatmentType>Class I Dual-Arch Occlusion &amp; Biomechanics Calibration</TreatmentType>
  <ToothRange>${toothRange}</ToothRange>
  <Notes>Procedurally generated calibration dentition. Zero real patient PHI.</Notes>
</DentalOrder>`;

  return {
    id,
    title: options.title ?? (missingFdis.length > 0 ? 'Synthetic Edentulous (#44) Demo' : 'Synthetic Class I Calibration'),
    createdAt: '2026-12-26T00:00:00.000Z',
    metadata: {
      caseId: id,
      orderNumber: missingFdis.length > 0 ? 'SYN-2026-002' : 'SYN-2026-001',
      vendor: 'synthetic',
      scanDate: '2026-12-26',
      patientName: 'SYNTHETIC CALIBRATION PHANTOM',
      doctorName: 'Dr. Reference Clinician',
      clinicName: 'Zero-PHI Calibration Lab',
      treatmentType: missingFdis.length > 0
        ? 'Edentulous Site #44 & Pontic Planning Calibration'
        : 'Class I Dual-Arch Occlusion Calibration',
      toothRange,
      notes: 'Procedurally generated Zero-PHI calibration dentition.',
      rawXml,
      pdfFilenames: [],
      synthetic: true,
    },
    upperMesh,
    lowerMesh,
    upperStlBuffer: serializeBinaryStl(upperMesh, 'DentalCAD Synthetic Upper'),
    lowerStlBuffer: serializeBinaryStl(lowerMesh, 'DentalCAD Synthetic Lower'),
    photos: generateSyntheticPhotos(),
    synthetic: true,
  };
}
