import { unzipSync } from 'fflate';
import { computeBoundingBox, parseStl } from './stl';
import type {
  ArchSide,
  CaseMetadata,
  ClinicalPhoto,
  ClinicalViewAngle,
  DentalCase,
  RawMeshData,
  ScannerVendor,
} from './types';

export interface VirtualFileEntry {
  name: string;
  path: string;
  data: Uint8Array;
}

export function detectScannerVendor(filenames: string[], xmlContent = ''): ScannerVendor {
  const joined = `${filenames.join(' ').toLowerCase()} ${xmlContent.toLowerCase()}`;
  if (joined.includes('itero') || joined.includes('orthocad') || joined.includes('aligntech')) {
    return 'itero';
  }
  if (joined.includes('3shape') || joined.includes('trios') || joined.includes('.3ox') || joined.includes('upperjawscan')) {
    return '3shape';
  }
  if (joined.includes('medit') || joined.includes('meditlink') || joined.includes('maxilla_scan')) {
    return 'medit';
  }
  if (joined.includes('shining') || joined.includes('aoralscan') || joined.includes('shining3d')) {
    return 'shining3d';
  }
  if (joined.includes('carestream') || joined.includes('cs3600') || joined.includes('cs3700') || joined.includes('cs3800')) {
    return 'carestream';
  }
  return 'generic';
}

export function classifyArchFilename(filename: string): ArchSide | null {
  const lower = filename.toLowerCase();
  if (/(upper|maxilla|maxillary|u_arch|upperjaw|top|sup|上顎|上颌|[_-]u\.stl$)/.test(lower)) {
    return 'upper';
  }
  if (/(lower|mandible|mandibular|l_arch|lowerjaw|bottom|inf|下顎|下颌|[_-]l\.stl$)/.test(lower)) {
    return 'lower';
  }
  return null;
}

export function isNonClinicalImage(filename: string): boolean {
  const lower = filename.toLowerCase();
  return /(logo|icon|badge|banner|watermark|favicon)/.test(lower);
}

export function classifyPhotoView(filename: string): ClinicalViewAngle | null {
  const lower = filename.toLowerCase();
  if (isNonClinicalImage(lower)) return null;
  if (/(upper|maxilla|occlusal_u|top|上顎)/.test(lower)) return 'upper';
  if (/(lower|mandib|occlusal_l|bottom|下顎)/.test(lower)) return 'lower';
  if (/(patientright|right|buccal_r|r_buccal|右側)/.test(lower)) return 'right';
  if (/(patientleft|left|buccal_l|l_buccal|左側)/.test(lower)) return 'left';
  if (/(front|anterior|bite|正面)/.test(lower)) return 'front';
  return null;
}

/**
 * Normalize Z-up clinical scanner coordinate frames (e.g., iTero OrthoCAD / 3Shape)
 * into our Y-up Three.js clinical frame using ONE shared rigid rotation + shared dual-arch
 * centroid shift applied identically to BOTH upper and lower arches — preserving 100% of
 * native inter-arch occlusion relationships and millimeter dimensions.
 */
function normalizeDualArchCoordinateFrame(
  upper: RawMeshData | null,
  lower: RawMeshData | null,
): { upper: RawMeshData | null; lower: RawMeshData | null } {
  const ref = upper ?? lower;
  if (!ref) return { upper, lower };

  const isZUp =
    upper && lower
      ? Math.abs(upper.bounds.center.z - lower.bounds.center.z) >
        Math.abs(upper.bounds.center.y - lower.bounds.center.y)
      : ref.bounds.size.z < ref.bounds.size.y * 0.72;

  if (!isZUp) return { upper, lower };

  // Detect whether anterior (narrower arch width) sits at -Y or +Y in Z-up space
  const spanY = ref.bounds.size.y || 1;
  const hiCut = ref.bounds.max.y - spanY * 0.25;
  const loCut = ref.bounds.min.y + spanY * 0.25;
  let hiMinX = Infinity, hiMaxX = -Infinity, loMinX = Infinity, loMaxX = -Infinity;
  const stride = Math.max(3, Math.floor(ref.positions.length / 30000) * 3);
  for (let i = 0; i < ref.positions.length; i += stride) {
    const x = ref.positions[i];
    const y = ref.positions[i + 1];
    if (y >= hiCut) {
      if (x < hiMinX) hiMinX = x;
      if (x > hiMaxX) hiMaxX = x;
    }
    if (y <= loCut) {
      if (x < loMinX) loMinX = x;
      if (x > loMaxX) loMaxX = x;
    }
  }
  const anteriorAtNegY = hiMaxX - hiMinX >= loMaxX - loMinX;

  const rotateMesh = (m: RawMeshData): RawMeshData => {
    const pos = new Float32Array(m.positions.length);
    const norm = new Float32Array(m.normals.length);
    for (let i = 0; i < m.positions.length; i += 3) {
      const x = m.positions[i];
      const y = m.positions[i + 1];
      const z = m.positions[i + 2];
      const nx = m.normals[i];
      const ny = m.normals[i + 1];
      const nz = m.normals[i + 2];
      if (anteriorAtNegY) {
        // Pure +90deg X rotation: (x, y, z) -> (x, z, -y)
        pos[i] = x;
        pos[i + 1] = z;
        pos[i + 2] = -y;
        norm[i] = nx;
        norm[i + 1] = nz;
        norm[i + 2] = -ny;
      } else {
        // Pure rigid rotation keeping superior +Z -> +Y and anterior +Y -> +Z
        pos[i] = -x;
        pos[i + 1] = z;
        pos[i + 2] = y;
        norm[i] = -nx;
        norm[i + 1] = nz;
        norm[i + 2] = ny;
      }
    }
    return {
      ...m,
      positions: pos,
      normals: norm,
      bounds: computeBoundingBox(pos),
    };
  };

  const uRot = upper ? rotateMesh(upper) : null;
  const lRot = lower ? rotateMesh(lower) : null;

  // Center shared dual-arch assembly around clinical viewing origin (preserving exact relative occlusion)
  const cx =
    uRot && lRot
      ? (uRot.bounds.center.x + lRot.bounds.center.x) * 0.5
      : (uRot ?? lRot)!.bounds.center.x;
  const cy =
    uRot && lRot
      ? (uRot.bounds.center.y + lRot.bounds.center.y) * 0.5
      : (uRot ?? lRot)!.bounds.center.y;
  const cz =
    uRot && lRot
      ? (uRot.bounds.center.z + lRot.bounds.center.z) * 0.5
      : (uRot ?? lRot)!.bounds.center.z;

  const translateShared = (m: RawMeshData): RawMeshData => {
    const pos = new Float32Array(m.positions.length);
    for (let i = 0; i < m.positions.length; i += 3) {
      pos[i] = m.positions[i] - cx;
      pos[i + 1] = m.positions[i + 1] - cy;
      pos[i + 2] = m.positions[i + 2] - cz;
    }
    return {
      ...m,
      positions: pos,
      bounds: computeBoundingBox(pos),
    };
  };

  return {
    upper: uRot ? translateShared(uRot) : null,
    lower: lRot ? translateShared(lRot) : null,
  };
}

function extractXmlTag(xml: string, tags: string[]): string {
  for (const tag of tags) {
    const re = new RegExp(`<${tag}\\b[^>]*>([^<]+)</${tag}>`, 'i');
    const match = xml.match(re);
    if (match?.[1]?.trim()) return match[1].trim();
    const attrRe = new RegExp(`${tag}\\s*=\\s*["']([^"']+)["']`, 'i');
    const attrMatch = xml.match(attrRe);
    if (attrMatch?.[1]?.trim()) return attrMatch[1].trim();
  }
  return '';
}

function bytesToDataUrl(data: Uint8Array, mime: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < data.length; i += chunk) {
    binary += String.fromCharCode(...data.subarray(i, i + chunk));
  }
  const maybeBuf = (globalThis as { Buffer?: { from: (d: Uint8Array) => { toString: (enc: string) => string } } }).Buffer;
  const base64 = typeof btoa === 'function' ? btoa(binary) : maybeBuf ? maybeBuf.from(data).toString('base64') : '';
  return `data:${mime};base64,${base64}`;
}

function mimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/jpeg';
}

export function expandZipEntries(entries: VirtualFileEntry[]): VirtualFileEntry[] {
  const expanded: VirtualFileEntry[] = [];
  for (const entry of entries) {
    if (entry.name.toLowerCase().endsWith('.zip')) {
      const unzipped = unzipSync(entry.data);
      const zipBase = entry.name.replace(/\.zip$/i, '');
      for (const [innerPath, content] of Object.entries(unzipped)) {
        if (!content || content.byteLength === 0 || innerPath.endsWith('/')) continue;
        if (innerPath.includes('__MACOSX') || innerPath.split('/').pop()?.startsWith('._')) continue;
        const cleanName = innerPath.split('/').pop() ?? innerPath;
        expanded.push({
          name: cleanName,
          path: `${zipBase}/${innerPath}`,
          data: content,
        });
      }
    } else {
      expanded.push(entry);
    }
  }
  return expanded;
}

export function parseBundleEntries(entries: VirtualFileEntry[]): DentalCase[] {
  const flat = expandZipEntries(entries);
  if (flat.length === 0) return [];

  // Group files by top-level folder (or single default case)
  const groups = new Map<string, VirtualFileEntry[]>();
  for (const item of flat) {
    const parts = item.path.split('/').filter(Boolean);
    const groupKey = parts.length > 1 ? parts[0] : 'imported-case';
    const list = groups.get(groupKey) ?? [];
    list.push(item);
    groups.set(groupKey, list);
  }

  const cases: DentalCase[] = [];
  let idx = 0;

  for (const [groupName, files] of groups.entries()) {
    // Deduplicate by filename + byteLength
    const seen = new Set<string>();
    const uniqueFiles = files.filter((f) => {
      const sig = `${f.name.toLowerCase()}:${f.data.byteLength}`;
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });

    let upperMesh: RawMeshData | null = null;
    let lowerMesh: RawMeshData | null = null;
    let upperStlBuffer: ArrayBuffer | undefined;
    let lowerStlBuffer: ArrayBuffer | undefined;
    const unclassifiedStls: Array<{ name: string; mesh: RawMeshData; buffer: ArrayBuffer }> = [];
    const photos: ClinicalPhoto[] = [];
    const pdfFilenames: string[] = [];
    let rawXml = '';

    for (const f of uniqueFiles) {
      const lower = f.name.toLowerCase();
      if (lower.endsWith('.stl')) {
        const buffer = f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength) as ArrayBuffer;
        try {
          const mesh = parseStl(buffer);
          const arch = classifyArchFilename(f.name);
          if (arch === 'upper' && !upperMesh) {
            upperMesh = mesh;
            upperStlBuffer = buffer;
          } else if (arch === 'lower' && !lowerMesh) {
            lowerMesh = mesh;
            lowerStlBuffer = buffer;
          } else {
            unclassifiedStls.push({ name: f.name, mesh, buffer });
          }
        } catch {
          // Ignore corrupted non-STL files
        }
      } else if (lower.endsWith('.xml') || lower.endsWith('.3ox')) {
        if (!rawXml) {
          rawXml = new TextDecoder('utf-8').decode(f.data);
        }
      } else if (/\.(jpe?g|png|webp|svg)$/i.test(lower)) {
        const view = classifyPhotoView(f.name);
        if (view && !photos.some((p) => p.view === view)) {
          photos.push({
            id: `photo-${idx}-${photos.length}`,
            view,
            filename: f.name,
            dataUrl: bytesToDataUrl(f.data, mimeFromName(f.name)),
          });
        }
      } else if (lower.endsWith('.pdf')) {
        pdfFilenames.push(f.name);
      }
    }

    // Assign remaining STLs by vertical centroid (higher Y = upper, lower Y = lower)
    if (unclassifiedStls.length > 0) {
      unclassifiedStls.sort((a, b) => b.mesh.bounds.center.y - a.mesh.bounds.center.y);
      for (const item of unclassifiedStls) {
        if (!upperMesh) {
          upperMesh = item.mesh;
          upperStlBuffer = item.buffer;
        } else if (!lowerMesh) {
          lowerMesh = item.mesh;
          lowerStlBuffer = item.buffer;
        }
      }
    }

    if (!upperMesh && !lowerMesh) continue;

    // Normalize Z-up real-world scanner scans (iTero, 3Shape, etc.) while keeping native occlusion exact
    const normalized = normalizeDualArchCoordinateFrame(upperMesh, lowerMesh);
    upperMesh = normalized.upper;
    lowerMesh = normalized.lower;

    const vendor = detectScannerVendor(
      uniqueFiles.map((f) => f.name),
      rawXml,
    );

    const caseId = extractXmlTag(rawXml, ['OrderID', 'OrderNumber', 'CaseId', 'ID']) || `CASE-${Date.now()}-${idx + 1}`;
    const metadata: CaseMetadata = {
      caseId,
      orderNumber: extractXmlTag(rawXml, ['OrderNumber', 'OrderID', 'Reference']) || groupName,
      vendor,
      scanDate: extractXmlTag(rawXml, ['ScanDate', 'OrderDate', 'CreationDate', 'Date']) || new Date().toISOString().slice(0, 10),
      patientName: extractXmlTag(rawXml, ['PatientName', 'FullName', 'PatientLastName']) || 'Imported Patient',
      doctorName: extractXmlTag(rawXml, ['DoctorName', 'DentistName', 'Clinician', 'Operator']) || 'Attending Clinician',
      clinicName: extractXmlTag(rawXml, ['PracticeName', 'ClinicName', 'LabName']) || 'Local Dental Clinic',
      treatmentType: extractXmlTag(rawXml, ['TreatmentType', 'OrderType', 'Indication']) || 'Digital Intraoral Scan',
      toothRange: extractXmlTag(rawXml, ['ToothRange', 'Teeth']) || (upperMesh && lowerMesh ? 'Dual-Arch 17-27 / 47-37' : upperMesh ? 'Upper Arch' : 'Lower Arch'),
      notes: extractXmlTag(rawXml, ['Notes', 'Comments']) || '',
      rawXml,
      pdfFilenames,
      synthetic: false,
    };

    cases.push({
      id: `local-${caseId.toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}-${idx}`,
      title: groupName === 'imported-case' ? metadata.orderNumber : groupName,
      createdAt: new Date().toISOString(),
      metadata,
      upperMesh,
      lowerMesh,
      upperStlBuffer,
      lowerStlBuffer,
      photos,
      synthetic: false,
    });
    idx++;
  }

  return cases;
}

export async function parseBrowserFiles(fileList: FileList | File[]): Promise<DentalCase[]> {
  const files = Array.from(fileList);
  const entries: VirtualFileEntry[] = await Promise.all(
    files.map(async (file) => ({
      name: file.name,
      path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
      data: new Uint8Array(await file.arrayBuffer()),
    })),
  );
  return parseBundleEntries(entries);
}
