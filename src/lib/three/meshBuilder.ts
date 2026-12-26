import * as THREE from 'three';
import { computeFaceNormals } from '@/core/stl';
import type { ArchSide, RawMeshData } from '@/core/types';

export interface ArchColorOptions {
  arch: ArchSide;
  archTint: boolean;
  /** Selected FDI tooth (0 = none) */
  selectedFdi?: number | null;
  /** Optional occlusogram vertex RGB & mask */
  occlusogramColors?: Float32Array | null;
  occlusogramMask?: Float32Array | null;
  /** Optional model diff vertex RGB (overrides base color when enabled) */
  diffColors?: Float32Array | null;
  /** Highlight entire mesh as selected tooth crown or prosthetic */
  highlightSelected?: boolean;
  isProsthetic?: boolean;
  /** Pure plaster override */
  plasterMode?: boolean;
}

export function computeSmoothVertexNormals(
  positions: Float32Array,
  toothIds?: Uint8Array,
): Float32Array {
  const faceNormals = computeFaceNormals(positions);
  const vertCount = positions.length / 3;
  // Quantized spatial weld map keyed by position + toothId (keeps crisp CEJ boundary while smoothing crowns & gingiva)
  const accum = new Map<string, [number, number, number]>();
  const keys = new Array<string>(vertCount);

  for (let v = 0; v < vertCount; v++) {
    const b = v * 3;
    const qx = Math.round(positions[b] * 200);
    const qy = Math.round(positions[b + 1] * 200);
    const qz = Math.round(positions[b + 2] * 200);
    const tid = toothIds ? toothIds[v] : 0;
    const key = `${qx},${qy},${qz},${tid}`;
    keys[v] = key;
    const entry = accum.get(key);
    if (entry) {
      entry[0] += faceNormals[b];
      entry[1] += faceNormals[b + 1];
      entry[2] += faceNormals[b + 2];
    } else {
      accum.set(key, [faceNormals[b], faceNormals[b + 1], faceNormals[b + 2]]);
    }
  }

  const out = new Float32Array(positions.length);
  for (let v = 0; v < vertCount; v++) {
    const b = v * 3;
    const sum = accum.get(keys[v])!;
    const len = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    out[b] = sum[0] / len;
    out[b + 1] = sum[1] / len;
    out[b + 2] = sum[2] / len;
  }
  return out;
}

export function buildThreeGeometry(
  mesh: RawMeshData,
  opts: ArchColorOptions,
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  // Smooth-weld synthetic / low-poly meshes; keep native high-res STL normals on dense intraoral scans (>45k tris) for 60fps speed
  const renderNormals =
    mesh.triangleCount <= 45000
      ? computeSmoothVertexNormals(mesh.positions, mesh.toothIds)
      : mesh.normals;
  geom.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(renderNormals, 3));

  const vertCount = mesh.positions.length / 3;
  const colors = new Float32Array(vertCount * 3);
  const occMask = new Float32Array(vertCount);
  const occColor = new Float32Array(vertCount * 3);

  const isUpper = opts.arch === 'upper';
  const yCut = isUpper
    ? mesh.bounds.min.y + mesh.bounds.size.y * 0.56
    : mesh.bounds.max.y - mesh.bounds.size.y * 0.56;

  // Clinical enamel & gingival hues (high realism, subtle arch tint differentiation when enabled)
  const enamelBase: [number, number, number] = opts.plasterMode
    ? opts.archTint
      ? isUpper
        ? [0.91, 0.89, 0.85]
        : [0.84, 0.88, 0.92]
      : [0.89, 0.89, 0.88]
    : opts.isProsthetic
      ? [0.97, 0.95, 0.90]
      : opts.archTint
        ? isUpper
          ? [0.97, 0.92, 0.84]
          : [0.87, 0.93, 0.98]
        : [0.95, 0.92, 0.86];

  const gingivaBase: [number, number, number] = opts.plasterMode
    ? opts.archTint
      ? isUpper
        ? [0.84, 0.81, 0.78]
        : [0.78, 0.82, 0.86]
      : [0.82, 0.82, 0.81]
    : [0.84, 0.52, 0.57];

  // Crisp clinical cyan-cobalt selection highlight (unmistakable vs both enamel and pink gingiva)
  const selectedTint: [number, number, number] = [0.14, 0.58, 0.96];

  for (let v = 0; v < vertCount; v++) {
    const b = v * 3;
    const fdi = mesh.toothIds ? mesh.toothIds[v] : -1;
    const isTooth =
      fdi > 0
        ? true
        : fdi === 0
          ? false
          : isUpper
            ? mesh.positions[b + 1] <= yCut
            : mesh.positions[b + 1] >= yCut;

    let r: number;
    let g: number;
    let bl: number;

    if (opts.diffColors && opts.diffColors.length === colors.length) {
      r = opts.diffColors[b];
      g = opts.diffColors[b + 1];
      bl = opts.diffColors[b + 2];
    } else if (
      opts.highlightSelected ||
      (opts.selectedFdi && fdi === opts.selectedFdi)
    ) {
      r = enamelBase[0] * 0.48 + selectedTint[0] * 0.52;
      g = enamelBase[1] * 0.48 + selectedTint[1] * 0.52;
      bl = enamelBase[2] * 0.48 + selectedTint[2] * 0.52;
    } else if (isTooth) {
      // Subtle cervical-to-incisal warmth variation
      const ny = mesh.normals[b + 1];
      const sheen = 0.96 + Math.abs(ny) * 0.04;
      r = Math.min(1, enamelBase[0] * sheen);
      g = Math.min(1, enamelBase[1] * sheen);
      bl = Math.min(1, enamelBase[2] * sheen);
    } else {
      r = gingivaBase[0];
      g = gingivaBase[1];
      bl = gingivaBase[2];
    }

    if (
      opts.occlusogramMask &&
      opts.occlusogramColors &&
      v < opts.occlusogramMask.length &&
      opts.occlusogramMask[v] > 0.5
    ) {
      const or = opts.occlusogramColors[b];
      const og = opts.occlusogramColors[b + 1];
      const ob = opts.occlusogramColors[b + 2];
      occMask[v] = 1;
      occColor[b] = or;
      occColor[b + 1] = og;
      occColor[b + 2] = ob;
      // Blend strongly onto vertex color for standard materials
      r = r * 0.18 + or * 0.82;
      g = g * 0.18 + og * 0.82;
      bl = bl * 0.18 + ob * 0.82;
    }

    colors[b] = r;
    colors[b + 1] = g;
    colors[b + 2] = bl;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.setAttribute('aOccMask', new THREE.BufferAttribute(occMask, 1));
  geom.setAttribute('aOccColor', new THREE.BufferAttribute(occColor, 3));
  geom.computeBoundingSphere();
  geom.computeBoundingBox();
  return geom;
}
