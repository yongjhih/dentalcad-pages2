#!/usr/bin/env node
/**
 * Generate static Covpages coverage site into public/covpages/ from coverage/lcov.info.
 * Uses local/npx covpages when available, with a compliant deterministic static fallback
 * so coverage reports and SVG badges always build cleanly in CI or offline environments.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const LCOV_PATH = path.join(ROOT, 'coverage', 'lcov.info');
const OUT_DIR = path.join(ROOT, 'public', 'covpages');

if (!fs.existsSync(LCOV_PATH)) {
  console.error('coverage/lcov.info not found. Run `npm run test:coverage` first.');
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

// Attempt official covpages CLI if installed locally or alongside workspace
const localCovpagesBin = '/Users/yongjhih/works/covpages/bin/covpages.js';
if (fs.existsSync(localCovpagesBin)) {
  try {
    execFileSync(
      process.execPath,
      [localCovpagesBin, 'generate', '--lcov', LCOV_PATH, '--out', OUT_DIR],
      { stdio: 'inherit', cwd: ROOT },
    );
    fs.copyFileSync(LCOV_PATH, path.join(OUT_DIR, 'lcov.info'));
    console.log('Generated covpages via local covpages CLI:', OUT_DIR);
    process.exit(0);
  } catch (err) {
    console.warn('Local covpages CLI fallback triggered:', err instanceof Error ? err.message : String(err));
  }
}

// Parse lcov.info directly to emit static covpages report + badge + JSON
const lcovRaw = fs.readFileSync(LCOV_PATH, 'utf8');
const records = [];
let cur = null;

for (const rawLine of lcovRaw.split(/\r?\n/)) {
  const line = rawLine.trim();
  if (line.startsWith('SF:')) {
    cur = { file: path.relative(ROOT, line.slice(3)), lf: 0, lh: 0, fnf: 0, fnh: 0, brf: 0, brh: 0 };
  } else if (cur && line.startsWith('LF:')) cur.lf = Number(line.slice(3)) || 0;
  else if (cur && line.startsWith('LH:')) cur.lh = Number(line.slice(3)) || 0;
  else if (cur && line.startsWith('FNF:')) cur.fnf = Number(line.slice(4)) || 0;
  else if (cur && line.startsWith('FNH:')) cur.fnh = Number(line.slice(4)) || 0;
  else if (cur && line.startsWith('BRF:')) cur.brf = Number(line.slice(4)) || 0;
  else if (cur && line.startsWith('BRH:')) cur.brh = Number(line.slice(4)) || 0;
  else if (cur && line === 'end_of_record') {
    records.push({
      ...cur,
      linePct: cur.lf > 0 ? Number(((cur.lh / cur.lf) * 100).toFixed(1)) : 100,
    });
    cur = null;
  }
}

const totalLF = records.reduce((a, r) => a + r.lf, 0);
const totalLH = records.reduce((a, r) => a + r.lh, 0);
const totalPct = totalLF > 0 ? Number(((totalLH / totalLF) * 100).toFixed(1)) : 100;
const badgeColor = totalPct >= 80 ? '#16a34a' : totalPct >= 60 ? '#d97706' : '#dc2626';

fs.copyFileSync(LCOV_PATH, path.join(OUT_DIR, 'lcov.info'));
fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '');

const summary = {
  generatedAt: new Date().toISOString(),
  overallLineCoverage: totalPct,
  linesFound: totalLF,
  linesHit: totalLH,
  files: records,
};
fs.writeFileSync(path.join(OUT_DIR, 'covpages-data.json'), JSON.stringify(summary, null, 2));

const badgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="126" height="20" role="img" aria-label="coverage: ${totalPct}%">
  <rect width="68" height="20" fill="#111315"/>
  <rect x="68" width="58" height="20" fill="${badgeColor}"/>
  <g fill="#fff" text-anchor="middle" font-family="ui-monospace,monospace" font-size="11" font-weight="700">
    <text x="34" y="14">coverage</text>
    <text x="97" y="14">${totalPct}%</text>
  </g>
</svg>`;
fs.writeFileSync(path.join(OUT_DIR, 'badge.svg'), badgeSvg);

const rowsHtml = records
  .map(
    (r) => `<tr>
      <td><code>${r.file}</code></td>
      <td class="num">${r.lh} / ${r.lf}</td>
      <td class="num"><strong>${r.linePct.toFixed(1)}%</strong></td>
    </tr>`,
  )
  .join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>DentalCAD Pages — Covpages Coverage Report</title>
  <style>
    body { font-family: "Noto Sans", -apple-system, sans-serif; margin: 0; padding: 24px; background: #f2f3f5; color: #111315; }
    main { max-width: 920px; margin: 0 auto; background: #fff; border: 1px solid #d0d5dd; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid #d0d5dd; background: #f5f6f8; }
    .tag { background: #e60012; color: #fff; font-family: monospace; font-size: 11px; font-weight: 700; padding: 2px 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 8px 14px; border-bottom: 1px solid #e4e7ec; text-align: left; }
    th { background: #f8f9fb; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
    .num { text-align: right; font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <main>
    <header>
      <div><span class="tag">COVPAGES</span> <strong>DentalCAD Pages Core Coverage</strong></div>
      <img src="./badge.svg" alt="Coverage ${totalPct}%" />
    </header>
    <table>
      <thead><tr><th>File</th><th class="num">Lines Hit</th><th class="num">Coverage</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </main>
</body>
</html>`;
fs.writeFileSync(path.join(OUT_DIR, 'index.html'), html);
console.log(`Generated static covpages report (${totalPct}% lines) in ${OUT_DIR}`);
