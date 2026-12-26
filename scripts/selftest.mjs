#!/usr/bin/env node
/**
 * DentalCAD Pages Self-Test Runner (`npm run selftest`)
 * Verifies every quality gate end-to-end:
 *   1. TypeScript typecheck
 *   2. Vitest unit + component + CLI + ecosystem tests with V8 coverage
 *   3. Covpages static coverage report generation
 *   4. Static Vite production build
 *   5. Zero-PHI build output audit
 *   6. MCP Pages compliance (`ai-proxy doctor --dir dist` when installed)
 *   7. Playwright real-browser E2E suite (desktop + mobile + showcase + mcp + covpages)
 */

import { execFileSync } from 'node:child_process';

const steps = [
  { name: 'TypeScript Typecheck', cmd: 'npm', args: ['run', 'typecheck'] },
  { name: 'Unit & Component Tests + Coverage', cmd: 'npm', args: ['run', 'test:coverage'] },
  { name: 'Covpages Generation', cmd: 'npm', args: ['run', 'covpages'] },
  { name: 'Static Production Build', cmd: 'npm', args: ['run', 'build'] },
  { name: 'Zero-PHI Build Audit', cmd: 'npm', args: ['run', 'audit:phi'] },
  { name: 'MCP Pages Doctor (dist)', cmd: 'ai-proxy', args: ['doctor', '--dir', 'dist'], optional: true },
  { name: 'Playwright Real-Browser E2E', cmd: 'npm', args: ['run', 'test:e2e'] },
];

const results = [];
let failed = false;

for (const step of steps) {
  const start = Date.now();
  console.log(`\n▶ [${step.name}] ${step.cmd} ${step.args.join(' ')}`);
  try {
    execFileSync(step.cmd, step.args, { stdio: 'inherit' });
    const ms = Date.now() - start;
    results.push({ name: step.name, status: 'PASS', ms });
  } catch (err) {
    const ms = Date.now() - start;
    if (step.optional && err?.code === 'ENOENT') {
      results.push({ name: step.name, status: 'SKIP (not installed)', ms });
    } else {
      results.push({ name: step.name, status: 'FAIL', ms });
      failed = true;
      break;
    }
  }
}

console.log('\n================ DENTALCAD SELF-TEST SUMMARY ================');
for (const r of results) {
  console.log(`  [${r.status}] ${r.name} (${(r.ms / 1000).toFixed(2)}s)`);
}
console.log('=============================================================\n');

if (failed) {
  process.exit(1);
}
