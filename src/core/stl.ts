import type { BoundingBox3, RawMeshData, Vec3 } from './types';

export function computeBoundingBox(positions: Float32Array): BoundingBox3 {
  if (positions.length === 0) {
    const z: Vec3 = { x: 0, y: 0, z: 0 };
    return { min: { ...z }, max: { ...z }, size: { ...z }, center: { ...z } };
  }
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  return {
    min: { x: minX, y: minY, z: minZ },
    max: { x: maxX, y: maxY, z: maxZ },
    size: { x: maxX - minX, y: maxY - minY, z: maxZ - minZ },
    center: {
      x: (minX + maxX) * 0.5,
      y: (minY + maxY) * 0.5,
      z: (minZ + maxZ) * 0.5,
    },
  };
}

export function computeFaceNormals(positions: Float32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i];
    const ay = positions[i + 1];
    const az = positions[i + 2];
    const bx = positions[i + 3];
    const by = positions[i + 4];
    const bz = positions[i + 5];
    const cx = positions[i + 6];
    const cy = positions[i + 7];
    const cz = positions[i + 8];
    const e1x = bx - ax;
    const e1y = by - ay;
    const e1z = bz - az;
    const e2x = cx - ax;
    const e2y = cy - ay;
    const e2z = cz - az;
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    normals[i] = nx;
    normals[i + 1] = ny;
    normals[i + 2] = nz;
    normals[i + 3] = nx;
    normals[i + 4] = ny;
    normals[i + 5] = nz;
    normals[i + 6] = nx;
    normals[i + 7] = ny;
    normals[i + 8] = nz;
  }
  return normals;
}

export function isBinaryStl(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 84) return false;
  const view = new DataView(buffer);
  const triCount = view.getUint32(80, true);
  const expectedSize = 84 + triCount * 50;
  if (expectedSize === buffer.byteLength) return true;
  // Also handle trailing bytes or header starting with "solid" in binary files
  const headerBytes = new Uint8Array(buffer, 0, Math.min(80, buffer.byteLength));
  const headerStr = new TextDecoder('ascii').decode(headerBytes).trimStart();
  if (!headerStr.startsWith('solid')) return true;
  // Check for ASCII facet markers
  const sampleBytes = new Uint8Array(buffer, 0, Math.min(512, buffer.byteLength));
  const sample = new TextDecoder('ascii').decode(sampleBytes);
  return !sample.includes('facet normal');
}

export function parseStl(buffer: ArrayBuffer): RawMeshData {
  if (isBinaryStl(buffer)) {
    return parseBinaryStl(buffer);
  }
  const text = new TextDecoder('utf-8').decode(buffer);
  return parseAsciiStl(text);
}

export function parseBinaryStl(buffer: ArrayBuffer): RawMeshData {
  if (buffer.byteLength < 84) {
    throw new Error('Invalid binary STL: buffer shorter than 84 bytes');
  }
  const view = new DataView(buffer);
  const triangleCount = view.getUint32(80, true);
  const maxPossible = Math.floor((buffer.byteLength - 84) / 50);
  const count = Math.min(triangleCount, maxPossible);
  const positions = new Float32Array(count * 9);
  const normals = new Float32Array(count * 9);

  let offset = 84;
  for (let t = 0; t < count; t++) {
    let nx = view.getFloat32(offset, true);
    let ny = view.getFloat32(offset + 4, true);
    let nz = view.getFloat32(offset + 8, true);
    const base = t * 9;
    for (let v = 0; v < 3; v++) {
      const vo = offset + 12 + v * 12;
      positions[base + v * 3] = view.getFloat32(vo, true);
      positions[base + v * 3 + 1] = view.getFloat32(vo + 4, true);
      positions[base + v * 3 + 2] = view.getFloat32(vo + 8, true);
    }
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen < 1e-6) {
      const e1x = positions[base + 3] - positions[base];
      const e1y = positions[base + 4] - positions[base + 1];
      const e1z = positions[base + 5] - positions[base + 2];
      const e2x = positions[base + 6] - positions[base];
      const e2y = positions[base + 7] - positions[base + 1];
      const e2z = positions[base + 8] - positions[base + 2];
      nx = e1y * e2z - e1z * e2y;
      ny = e1z * e2x - e1x * e2z;
      nz = e1x * e2y - e1y * e2x;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
    } else {
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }
    for (let v = 0; v < 3; v++) {
      normals[base + v * 3] = nx;
      normals[base + v * 3 + 1] = ny;
      normals[base + v * 3 + 2] = nz;
    }
    offset += 50;
  }

  return {
    positions,
    normals,
    triangleCount: count,
    bounds: computeBoundingBox(positions),
  };
}

export function parseAsciiStl(text: string): RawMeshData {
  const posList: number[] = [];
  const normList: number[] = [];
  const lines = text.split(/\r?\n/);
  let currentNormal: [number, number, number] = [0, 0, 1];
  const triVerts: Array<[number, number, number]> = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('facet normal')) {
      const parts = line.split(/\s+/);
      if (parts.length >= 5) {
        currentNormal = [
          Number.parseFloat(parts[2]) || 0,
          Number.parseFloat(parts[3]) || 0,
          Number.parseFloat(parts[4]) || 0,
        ];
      }
      triVerts.length = 0;
    } else if (line.startsWith('vertex')) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        triVerts.push([
          Number.parseFloat(parts[1]) || 0,
          Number.parseFloat(parts[2]) || 0,
          Number.parseFloat(parts[3]) || 0,
        ]);
      }
    } else if (line.startsWith('endfacet') && triVerts.length === 3) {
      let [nx, ny, nz] = currentNormal;
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen < 1e-6) {
        const [a, b, c] = triVerts;
        const e1x = b[0] - a[0];
        const e1y = b[1] - a[1];
        const e1z = b[2] - a[2];
        const e2x = c[0] - a[0];
        const e2y = c[1] - a[1];
        const e2z = c[2] - a[2];
        nx = e1y * e2z - e1z * e2y;
        ny = e1z * e2x - e1x * e2z;
        nz = e1x * e2y - e1y * e2x;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
      } else {
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
      }
      for (const v of triVerts) {
        posList.push(v[0], v[1], v[2]);
        normList.push(nx, ny, nz);
      }
      triVerts.length = 0;
    }
  }

  const positions = new Float32Array(posList);
  const normals = new Float32Array(normList);
  return {
    positions,
    normals,
    triangleCount: positions.length / 9,
    bounds: computeBoundingBox(positions),
  };
}

export function serializeBinaryStl(mesh: RawMeshData, headerText = 'DentalCAD Pages Zero-PHI STL'): ArrayBuffer {
  const triCount = mesh.triangleCount;
  const buffer = new ArrayBuffer(84 + triCount * 50);
  const headerBytes = new Uint8Array(buffer, 0, 80);
  const encoded = new TextEncoder().encode(headerText.slice(0, 80));
  headerBytes.set(encoded);

  const view = new DataView(buffer);
  view.setUint32(80, triCount, true);

  let offset = 84;
  const { positions, normals } = mesh;
  for (let t = 0; t < triCount; t++) {
    const base = t * 9;
    view.setFloat32(offset, normals[base], true);
    view.setFloat32(offset + 4, normals[base + 1], true);
    view.setFloat32(offset + 8, normals[base + 2], true);
    for (let v = 0; v < 3; v++) {
      const vo = offset + 12 + v * 12;
      view.setFloat32(vo, positions[base + v * 3], true);
      view.setFloat32(vo + 4, positions[base + v * 3 + 1], true);
      view.setFloat32(vo + 8, positions[base + v * 3 + 2], true);
    }
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return buffer;
}

export function mergeMeshes(meshes: RawMeshData[]): RawMeshData {
  const valid = meshes.filter((m) => m.triangleCount > 0);
  const totalTriangles = valid.reduce((acc, m) => acc + m.triangleCount, 0);
  const positions = new Float32Array(totalTriangles * 9);
  const normals = new Float32Array(totalTriangles * 9);
  const hasToothIds = valid.some((m) => m.toothIds != null);
  const toothIds = hasToothIds ? new Uint8Array(totalTriangles * 3) : undefined;

  let floatOffset = 0;
  let vertOffset = 0;
  for (const m of valid) {
    positions.set(m.positions, floatOffset);
    normals.set(m.normals, floatOffset);
    if (toothIds) {
      if (m.toothIds) {
        toothIds.set(m.toothIds, vertOffset);
      }
    }
    floatOffset += m.positions.length;
    vertOffset += m.triangleCount * 3;
  }

  return {
    positions,
    normals,
    triangleCount: totalTriangles,
    bounds: computeBoundingBox(positions),
    toothIds,
  };
}
