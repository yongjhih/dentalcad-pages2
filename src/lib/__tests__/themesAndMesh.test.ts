import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import {
  classifyArchFilename,
  classifyPhotoView,
  createSyntheticCalibrationCase,
  detectScannerVendor,
  isNonClinicalImage,
  parseBundleEntries,
  serializeBinaryStl,
} from '@/core';
import {
  THEME_PRESETS,
  THEME_PRESET_LIST,
  applyThemePreset,
  isValidThemePreset,
} from '@/lib/themes';
import { cn } from '@/lib/utils';
import { buildThreeGeometry, computeSmoothVertexNormals } from '@/lib/three/meshBuilder';

describe('Pluggable theme system, Three.js mesh builder, and iTero Z-up normalization', () => {
  it('validates and applies all pluggable clinical theme presets in both light and dark modes', () => {
    expect(THEME_PRESET_LIST.length).toBeGreaterThanOrEqual(4);
    expect(isValidThemePreset('clinical-matrix')).toBe(true);
    expect(isValidThemePreset('specimen-cobalt')).toBe(true);
    expect(isValidThemePreset('surgical-teal')).toBe(true);
    expect(isValidThemePreset('ortho-graphite')).toBe(true);
    expect(isValidThemePreset('unknown-theme')).toBe(false);

    applyThemePreset('specimen-cobalt', 'dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.themePreset).toBe('specimen-cobalt');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe(
      THEME_PRESETS['specimen-cobalt'].dark['--primary'],
    );

    applyThemePreset('clinical-matrix', 'light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.themePreset).toBe('clinical-matrix');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe(
      THEME_PRESETS['clinical-matrix'].light['--primary'],
    );

    expect(cn('px-2', false && 'hidden', 'px-4')).toBe('px-4');
  });

  it('builds Three.js BufferGeometry with smooth normals, selected crown highlight, occlusogram, and diff colors', () => {
    const syn = createSyntheticCalibrationCase();
    const upper = syn.upperMesh!;

    const smooth = computeSmoothVertexNormals(upper.positions, upper.toothIds);
    expect(smooth.length).toBe(upper.positions.length);

    const geom = buildThreeGeometry(upper, {
      arch: 'upper',
      archTint: true,
      selectedFdi: 11,
      plasterMode: false,
    });
    expect(geom.getAttribute('position').count).toBe(upper.triangleCount * 3);
    expect(geom.getAttribute('color').count).toBe(upper.triangleCount * 3);
    expect(geom.getAttribute('aOccMask').count).toBe(upper.triangleCount * 3);
    geom.dispose();

    const diffColors = new Float32Array(upper.positions.length).fill(0.5);
    const diffGeom = buildThreeGeometry(upper, {
      arch: 'upper',
      archTint: false,
      diffColors,
      plasterMode: true,
    });
    expect(diffGeom.getAttribute('color').getX(0)).toBeCloseTo(0.5, 4);
    diffGeom.dispose();
  });

  it('detects iTero OrthoCAD filenames, strips non-clinical logos, and normalizes Z-up dual-arch scans preserving relative occlusion', () => {
    expect(detectScannerVendor(['itero_export_v50.xml'])).toBe('itero');
    expect(classifyArchFilename('297077963_shell_occlusion_u.stl')).toBe('upper');
    expect(classifyArchFilename('297077963_shell_occlusion_l.stl')).toBe('lower');
    expect(isNonClinicalImage('itero_element_logo.png')).toBe(true);
    expect(classifyPhotoView('itero_element_logo.png')).toBeNull();
    expect(classifyPhotoView('gallery_#297077963_penta_patientleft_m.jpg')).toBe('left');
    expect(classifyPhotoView('gallery_#297077963_penta_patientright_m.jpg')).toBe('right');
    expect(classifyPhotoView('gallery_#297077963_penta_front_m.jpg')).toBe('front');

    // Construct a synthetic Z-up dual-arch pair (X width 64, Y depth 50, Z height 18, upper at +Z, lower at -Z)
    const syn = createSyntheticCalibrationCase();
    const toZUp = (mesh: NonNullable<typeof syn.upperMesh>) => {
      const pos = new Float32Array(mesh.positions.length);
      for (let i = 0; i < mesh.positions.length; i += 3) {
        // Inverse of (x, y, z) -> (x, z, -y): store Y-up (X,Y,Z) as Z-up (X, -Z, Y)
        pos[i] = mesh.positions[i];
        pos[i + 1] = -mesh.positions[i + 2];
        pos[i + 2] = mesh.positions[i + 1];
      }
      return serializeBinaryStl({ ...mesh, positions: pos });
    };

    const uBuf = new Uint8Array(toZUp(syn.upperMesh!));
    const lBuf = new Uint8Array(toZUp(syn.lowerMesh!));
    const origDeltaY = syn.upperMesh!.bounds.center.y - syn.lowerMesh!.bounds.center.y;

    const zipped = zipSync({
      'OrthoCAD_Export/297077963_shell_occlusion_u.stl': uBuf,
      'OrthoCAD_Export/297077963_shell_occlusion_l.stl': lBuf,
      'OrthoCAD_Export/itero_element_logo.png': new Uint8Array([137, 80, 78, 71]),
      'OrthoCAD_Export/gallery_penta_front_m.jpg': new Uint8Array([255, 216, 255]),
      'OrthoCAD_Export/itero_export_v50.xml': new TextEncoder().encode('<iTero><OrderID>297077963</OrderID></iTero>'),
    });

    const cases = parseBundleEntries([{ name: 'itero.zip', path: 'itero.zip', data: zipped }]);
    expect(cases).toHaveLength(1);
    expect(cases[0].metadata.vendor).toBe('itero');
    // Logo must be ignored; only front clinical photo retained
    expect(cases[0].photos).toHaveLength(1);
    expect(cases[0].photos[0].view).toBe('front');
    // After Z-up -> Y-up rigid normalization, upper sits above lower (+Y) with identical inter-arch vertical delta
    const newDeltaY = cases[0].upperMesh!.bounds.center.y - cases[0].lowerMesh!.bounds.center.y;
    expect(newDeltaY).toBeCloseTo(origDeltaY, 1);
  });
});
