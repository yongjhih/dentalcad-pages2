#!/usr/bin/env node
/**
 * dentalcad: Headless CLI for DentalCAD Pages (Zero-PHI 3D Dental CAD & 6-DOF Articulator)
 * Powered by pure Node ESM (zero browser required) for STL inspection, biometrics,
 * 6-DOF kinematics, occlusogram clearances, signed model diff, Zero-PHI audits, and static preview.
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { unzipSync } from 'fflate';

const PROHIBITED_PHI_EXTENSIONS = new Set(['.stl', '.ply', '.dcm', '.3ox', '.pdf']);
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.info': 'text/plain; charset=utf-8',
};

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else if (token === '-h') {
      flags.help = true;
    } else {
      positionals.push(token);
    }
  }
  return { command: positionals[0] || 'help', args: positionals.slice(1), flags };
}

function parseStlBuffer(buf) {
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const view = new DataView(ab);
  let isBinary = false;
  if (ab.byteLength >= 84) {
    const triCount = view.getUint32(80, true);
    if (84 + triCount * 50 === ab.byteLength) isBinary = true;
    else {
      const sample = new TextDecoder('ascii').decode(new Uint8Array(ab, 0, Math.min(512, ab.byteLength)));
      isBinary = !sample.includes('facet normal');
    }
  }
  const positions = [];
  if (isBinary) {
    const count = Math.min(view.getUint32(80, true), Math.floor((ab.byteLength - 84) / 50));
    let off = 84;
    for (let t = 0; t < count; t++) {
      for (let v = 0; v < 3; v++) {
        const vo = off + 12 + v * 12;
        positions.push(
          view.getFloat32(vo, true),
          view.getFloat32(vo + 4, true),
          view.getFloat32(vo + 8, true),
        );
      }
      off += 50;
    }
  } else {
    const text = new TextDecoder('utf-8').decode(ab);
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith('vertex')) {
        const parts = trimmed.split(/\s+/);
        if (parts.length >= 4) {
          positions.push(Number(parts[1]) || 0, Number(parts[2]) || 0, Number(parts[3]) || 0);
        }
      }
    }
  }
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  if (!Number.isFinite(minX)) {
    minX = minY = minZ = maxX = maxY = maxZ = 0;
  }
  return {
    triangleCount: Math.floor(positions.length / 9),
    positions: new Float32Array(positions),
    bounds: {
      min: { x: Number(minX.toFixed(2)), y: Number(minY.toFixed(2)), z: Number(minZ.toFixed(2)) },
      max: { x: Number(maxX.toFixed(2)), y: Number(maxY.toFixed(2)), z: Number(maxZ.toFixed(2)) },
      size: {
        x: Number((maxX - minX).toFixed(2)),
        y: Number((maxY - minY).toFixed(2)),
        z: Number((maxZ - minZ).toFixed(2)),
      },
      center: {
        x: Number(((minX + maxX) / 2).toFixed(2)),
        y: Number(((minY + maxY) / 2).toFixed(2)),
        z: Number(((minZ + maxZ) / 2).toFixed(2)),
      },
    },
  };
}

function computeKinematicsCli(flags) {
  const mode = String(flags.mode || 'hinge');
  const stroke = Math.max(0, Math.min(1, Number(flags.stroke ?? 0.25)));
  const maxOpeningDeg = Number(flags['max-opening'] ?? 28);
  const condylarDeg = Number(flags.condylar ?? 32);
  const incisalDeg = Number(flags.incisal ?? 40);
  const bennettDeg = Number(flags.bennett ?? 15);
  const TMJ = { x: 0, y: 28, z: -78 };

  const condRad = (condylarDeg * Math.PI) / 180;
  const incRad = (incisalDeg * Math.PI) / 180;
  const benRad = (bennettDeg * Math.PI) / 180;
  const slide = stroke <= 0.35
    ? (stroke / 0.35) * 0.08
    : 0.08 + 0.92 * Math.pow((stroke - 0.35) / 0.65, 2) * (3 - 2 * ((stroke - 0.35) / 0.65));

  let openingDeg = 0, tx = 0, ty = 0, tz = 0;
  if (mode === 'hinge') {
    openingDeg = stroke * maxOpeningDeg;
    tz = slide * 11.5 * Math.cos(condRad);
    ty = -slide * 11.5 * Math.sin(condRad);
  } else if (mode === 'protrusion') {
    tz = stroke * 8.5;
    ty = -tz * Math.tan(Math.min(incRad, 0.95)) * 0.42;
    openingDeg = stroke * 3.8;
  } else if (mode === 'lateral_left' || mode === 'lateral_right') {
    const sign = mode === 'lateral_left' ? 1 : -1;
    tx = sign * stroke * 7.5;
    tz = Math.abs(tx) * Math.sin(benRad) * 0.85;
    ty = -Math.abs(tx) * Math.sin(condRad) * 0.35;
    openingDeg = stroke * 2.8;
  } else if (mode === 'parallel') {
    ty = -stroke * 16.0;
  } else if (mode === 'chewing') {
    const phase = stroke * Math.PI * 2;
    const w = (1 - Math.cos(phase)) * 0.5;
    openingDeg = w * Math.min(maxOpeningDeg, 18);
    tx = Math.sin(phase) * 4.8;
    tz = Math.sin(phase * 0.5) * 2.2;
    ty = -w * 2.6;
  }

  const rad = (openingDeg * Math.PI) / 180;
  const incZ = 24 - TMJ.z;
  const incY = 0 - TMJ.y;
  const newY = incY * Math.cos(rad) - incZ * Math.sin(rad) + TMJ.y + ty;
  const newZ = incY * Math.sin(rad) + incZ * Math.cos(rad) + TMJ.z + tz;

  return {
    mode,
    stroke,
    openingDeg: Number(openingDeg.toFixed(2)),
    hingeAxisOriginMm: TMJ,
    translationMm: { x: Number(tx.toFixed(2)), y: Number(ty.toFixed(2)), z: Number(tz.toFixed(2)) },
    incisalDisplacementMm: { x: Number(tx.toFixed(2)), y: Number(newY.toFixed(2)), z: Number((newZ - 24).toFixed(2)) },
  };
}

function auditZeroPhi(targetDir) {
  const abs = path.resolve(targetDir);
  if (!fs.existsSync(abs)) {
    return { ok: false, dir: abs, error: `Directory not found: ${abs}`, violations: [] };
  }
  const violations = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.impeccable') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (PROHIBITED_PHI_EXTENSIONS.has(ext)) {
          violations.push({ file: path.relative(abs, full), reason: `Prohibited clinical scan/record file (${ext})` });
        }
      }
    }
  };
  walk(abs);
  return { ok: violations.length === 0, dir: abs, scannedAt: new Date().toISOString(), violations };
}

function inspectPath(targetPath) {
  const abs = path.resolve(targetPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`File not found: ${abs}`);
  }
  const ext = path.extname(abs).toLowerCase();
  const buf = fs.readFileSync(abs);
  if (ext === '.zip') {
    const unzipped = unzipSync(new Uint8Array(buf));
    const entries = Object.entries(unzipped).filter(([name, d]) => d.byteLength > 0 && !name.endsWith('/'));
    const meshes = [];
    for (const [name, data] of entries) {
      if (name.toLowerCase().endsWith('.stl')) {
        const parsed = parseStlBuffer(data);
        meshes.push({ name, triangleCount: parsed.triangleCount, boundsMm: parsed.bounds });
      }
    }
    return {
      file: path.basename(abs),
      type: 'zip-bundle',
      entryCount: entries.length,
      meshes,
    };
  }
  if (ext === '.stl') {
    const parsed = parseStlBuffer(buf);
    return {
      file: path.basename(abs),
      type: 'stl',
      triangleCount: parsed.triangleCount,
      boundsMm: parsed.bounds,
    };
  }
  throw new Error(`Unsupported file extension (${ext}). Expected .stl or .zip`);
}

function startStaticServer(dir, port) {
  const abs = path.resolve(dir);
  if (!fs.existsSync(abs)) {
    console.error(`Error: Directory does not exist: ${abs}`);
    process.exit(1);
  }
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    let filePath = path.join(abs, urlPath === '/' ? 'index.html' : urlPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'content-type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`DentalCAD Pages static preview running at http://127.0.0.1:${port}/ (serving ${abs})`);
  });
}

function printHelp() {
  console.log(`dentalcad — Zero-PHI DentalCAD Pages CLI

USAGE:
  dentalcad <command> [options]

COMMANDS:
  info                             Show capabilities, FDI coverage, and Zero-PHI policy
  inspect <file.stl|bundle.zip>    Inspect binary/ASCII STL or intraoral scanner ZIP bundle
  kinematics [options]             Compute 6-DOF TMJ mandibular kinematics
    --mode <hinge|protrusion|lateral_left|lateral_right|chewing|parallel>
    --stroke <0..1>                Normalized excursion stroke (default: 0.25)
    --max-opening <deg>            Max opening angle (default: 28)
    --condylar <deg>               Sagittal condylar guidance angle (default: 32)
    --bennett <deg>                Bennett lateral angle (default: 15)
  audit-phi [dir]                  Verify Zero-PHI compliance on build/repo directory (default: dist)
  serve [dir] [--port 4173]        Serve static DentalCAD Pages build locally
  help                             Show this help message

GLOBAL OPTIONS:
  --json                           Format output as machine-readable JSON
`);
}

function output(data, asJson) {
  if (asJson) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

const { command, args, flags } = parseArgs(process.argv.slice(2));
const asJson = Boolean(flags.json);

if (flags.help || command === 'help' || command === '--help') {
  printHelp();
  process.exit(0);
}

try {
  switch (command) {
    case 'info':
      output(
        {
          name: 'dentalcad-pages2',
          zeroPhi: true,
          fdiPermanentTeeth: 28,
          supportedScanners: ['3Shape TRIOS', 'Medit', 'Shining 3D', 'Carestream', 'Generic STL/ZIP'],
          capabilities: [
            '3D Dual-Arch Viewport',
            '5-View Clinical Photo Projection',
            '6-DOF Virtual Articulator',
            'Live Occlusogram',
            'Automated Orthodontic Biometrics & 3D Caliper',
            '3D Model Diff Comparison',
            'Interactive 28-FDI Tooth & Alveolar Ridge Editor',
            'MCP Pages (WebMCP)',
            'Covpages Coverage',
          ],
        },
        asJson,
      );
      break;
    case 'inspect': {
      if (!args[0]) {
        console.error('Usage: dentalcad inspect <file.stl|bundle.zip> [--json]');
        process.exit(1);
      }
      output(inspectPath(args[0]), asJson);
      break;
    }
    case 'kinematics':
      output(computeKinematicsCli(flags), asJson);
      break;
    case 'audit-phi': {
      const target = args[0] || 'dist';
      const result = auditZeroPhi(target);
      output(result, asJson);
      process.exit(result.ok ? 0 : 1);
      break;
    }
    case 'serve': {
      const dir = args[0] || 'dist';
      const port = Number(flags.port || 4173);
      startStaticServer(dir, port);
      break;
    }
    default:
      console.error(`Unknown command: ${command}`);
      printHelp();
      process.exit(1);
  }
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
