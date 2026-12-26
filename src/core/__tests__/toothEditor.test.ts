import { describe, expect, it } from 'vitest';
import {
  buildEditedArchMesh,
  createEmptyToothEditState,
  createProstheticToothForSlot,
  createSyntheticCalibrationCase,
  exportEditedArchToStl,
  parseStl,
  segmentArchTeeth,
} from '@/core';

describe('Interactive 28-FDI tooth segmentation, edentulous handling, healed ridge, and STL export', () => {
  it('segments all 28 FDI teeth cleanly on full dentition', () => {
    const syn = createSyntheticCalibrationCase();
    const uSeg = segmentArchTeeth(syn.upperMesh!, 'upper');
    const lSeg = segmentArchTeeth(syn.lowerMesh!, 'lower');

    const upperPresent = Object.values(uSeg.teeth).filter((t) => t.present);
    const lowerPresent = Object.values(lSeg.teeth).filter((t) => t.present);
    expect(upperPresent).toHaveLength(14);
    expect(lowerPresent).toHaveLength(14);
    expect(uSeg.teeth[11].crownMesh?.triangleCount).toBeGreaterThan(50);
  });

  it('recognizes genuine edentulous site (#44) without splitting neighboring teeth (#45/#43) even on unlabeled STL', () => {
    const edentCase = createSyntheticCalibrationCase({
      id: 'edent-44',
      missingFdis: [44],
    });
    // Strip synthetic toothIds to simulate an unlabeled real-world binary STL scan!
    const unlabeledLower = parseStl(edentCase.lowerStlBuffer!);
    expect(unlabeledLower.toothIds).toBeUndefined();

    const seg = segmentArchTeeth(unlabeledLower, 'lower');
    expect(seg.teeth[44].edentulous).toBe(true);
    expect(seg.teeth[44].present).toBe(false);
    // Neighboring teeth must remain present and intact
    expect(seg.teeth[45].present).toBe(true);
    expect(seg.teeth[43].present).toBe(true);
  });

  it('heals alveolar ridge when deleting/moving teeth, places library prosthetics, and exports valid binary STL', () => {
    const syn = createSyntheticCalibrationCase({ missingFdis: [44] });
    const lSeg = segmentArchTeeth(syn.lowerMesh!, 'lower');

    const edit = createEmptyToothEditState();
    // Extract #41 (should trigger healed alveolar ridge patch)
    edit.deletedFdis.push(41);
    // Displace #31
    edit.transforms[31] = {
      translate: { x: 0.8, y: 0.4, z: 0.5 },
      rotateDeg: { x: 0, y: 6, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
    };
    // Place prosthetic library tooth in edentulous site #44
    edit.prosthetics.push(
      createProstheticToothForSlot(44, lSeg, {
        morphology: 'premolar',
        emergenceProfile: 'ovate_pontic',
        subgingivalDepthMm: 1.4,
        gingivalAdaptation: 0.85,
      }),
    );

    const built = buildEditedArchMesh(syn.lowerMesh!, lSeg, edit);
    // Gingiva triangle count grew due to healed alveolar ridge patches for #41 & #31
    expect(built.gingivaWithHealing.triangleCount).toBeGreaterThan(lSeg.gingivaTriangleIndices.length);
    // Extracted #41 is omitted from tooth meshes, prosthetic #44 is included
    expect(built.toothMeshes.some((t) => t.fdi === 41 && !t.isProsthetic)).toBe(false);
    expect(built.toothMeshes.some((t) => t.fdi === 44 && t.isProsthetic)).toBe(true);

    // Export edited binary STL & verify round-trip parsing
    const stlBuf = exportEditedArchToStl(syn.lowerMesh!, lSeg, edit);
    const parsedExport = parseStl(stlBuf);
    expect(parsedExport.triangleCount).toBe(built.mergedForExport.triangleCount);
  });
});
