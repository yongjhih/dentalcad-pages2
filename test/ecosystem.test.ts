import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSyntheticCalibrationCase } from '@/core';

const ROOT = process.cwd();

describe('CLI, Zero-PHI audit, docker-wrapper, devcontainer, skills, and MCP Pages', () => {
  it('runs dentalcad CLI info & kinematics commands cleanly', () => {
    const infoOut = execFileSync(process.execPath, [path.join(ROOT, 'bin/dentalcad.mjs'), 'info', '--json'], {
      encoding: 'utf8',
    });
    const info = JSON.parse(infoOut);
    expect(info.zeroPhi).toBe(true);
    expect(info.fdiPermanentTeeth).toBe(28);

    const kinOut = execFileSync(
      process.execPath,
      [path.join(ROOT, 'bin/dentalcad.mjs'), 'kinematics', '--mode', 'hinge', '--stroke', '0.5', '--json'],
      { encoding: 'utf8' },
    );
    const kin = JSON.parse(kinOut);
    expect(kin.openingDeg).toBeCloseTo(14, 1);
    expect(kin.incisalDisplacementMm.y).toBeLessThan(-10);
  });

  it('inspects STL files and enforces Zero-PHI audit violations accurately', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dentalcad-cli-test-'));
    try {
      const syn = createSyntheticCalibrationCase();
      const stlPath = path.join(tmpDir, 'upper_test.stl');
      fs.writeFileSync(stlPath, Buffer.from(syn.upperStlBuffer!));

      const inspectOut = execFileSync(
        process.execPath,
        [path.join(ROOT, 'bin/dentalcad.mjs'), 'inspect', stlPath, '--json'],
        { encoding: 'utf8' },
      );
      const inspected = JSON.parse(inspectOut);
      expect(inspected.type).toBe('stl');
      expect(inspected.triangleCount).toBe(syn.upperMesh!.triangleCount);

      // audit-phi MUST fail on directory containing an .stl file
      let failed = false;
      try {
        execFileSync(process.execPath, [path.join(ROOT, 'bin/dentalcad.mjs'), 'audit-phi', tmpDir, '--json'], {
          encoding: 'utf8',
        });
      } catch {
        failed = true;
      }
      expect(failed).toBe(true);

      // Remove .stl and confirm audit-phi passes
      fs.unlinkSync(stlPath);
      const cleanOut = execFileSync(
        process.execPath,
        [path.join(ROOT, 'bin/dentalcad.mjs'), 'audit-phi', tmpDir, '--json'],
        { encoding: 'utf8' },
      );
      expect(JSON.parse(cleanOut).ok).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('verifies docker-wrapper, devcontainer, agent skill, and MCP Pages assets', () => {
    const helpOut = execFileSync('bash', [path.join(ROOT, 'bin/dentalcad-docker.sh'), '--help'], {
      encoding: 'utf8',
    });
    expect(helpOut).toContain('dentalcad-docker');
    expect(helpOut).toContain('audit-phi');

    const devcontainer = JSON.parse(
      fs.readFileSync(path.join(ROOT, '.devcontainer/devcontainer.json'), 'utf8'),
    );
    expect(devcontainer.forwardPorts).toContain(5173);
    expect(devcontainer.forwardPorts).toContain(8788);

    const skillMd = fs.readFileSync(path.join(ROOT, 'skills/dentalcad/SKILL.md'), 'utf8');
    expect(skillMd).toContain('name: dentalcad');
    expect(skillMd).toContain('ai-proxy');

    const mcpHtml = fs.readFileSync(path.join(ROOT, 'public/mcp.html'), 'utf8');
    expect(mcpHtml).toContain('mountMcpPageUi');
    expect(mcpHtml).not.toContain('localStorage.setItem');
    expect(fs.existsSync(path.join(ROOT, 'public/web/ui.mjs'))).toBe(true);
  });
});
