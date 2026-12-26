import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ARTICULATOR_PARAMS,
  TMJ_HINGE_ORIGIN,
  computeArchBiometrics,
  computeMandibularTransform,
  computeModelDiff,
  computeOcclusogram,
  createCaliperMeasurement,
  createClinicalDiffSimulationMesh,
  createSyntheticCalibrationCase,
  evaluatePhysiologicalCurve,
  sampleIncisalTrajectory,
} from '@/core';

describe('6-DOF virtual articulator, live occlusogram, biometrics, and 3D model diff', () => {
  it('drives mandibular opening from posterior-superior TMJ hinge axis with condylar translation', () => {
    expect(TMJ_HINGE_ORIGIN.z).toBeLessThan(-50);
    expect(TMJ_HINGE_ORIGIN.y).toBeGreaterThan(15);

    const closed = computeMandibularTransform({ ...DEFAULT_ARTICULATOR_PARAMS, mode: 'hinge', stroke: 0 });
    expect(closed.openingDeg).toBe(0);
    expect(closed.incisalDisplacementMm.y).toBeCloseTo(0, 4);

    const open = computeMandibularTransform({ ...DEFAULT_ARTICULATOR_PARAMS, mode: 'hinge', stroke: 0.5 });
    expect(open.openingDeg).toBeCloseTo(14, 1);
    // Anterior incisors drop significantly (-Y) as mandible swings open around posterior TMJ
    expect(open.incisalDisplacementMm.y).toBeLessThan(-15);
    // Condylar translation advances anteriorly (+Z) and slightly downward (-Y)
    expect(open.translationMm.z).toBeGreaterThan(0);

    // Check all modes produce finite 4x4 matrices
    for (const mode of ['protrusion', 'lateral_left', 'lateral_right', 'chewing', 'parallel', 'compound'] as const) {
      const tf = computeMandibularTransform({
        ...DEFAULT_ARTICULATOR_PARAMS,
        mode,
        stroke: 0.4,
        compoundOpen: 0.3,
        compoundProtrusion: 0.4,
        compoundLateral: 0.25,
        compoundVertical: 3,
      });
      expect(tf.matrix).toHaveLength(16);
      expect(tf.matrix.every((n) => Number.isFinite(n))).toBe(true);
    }

    const traj = sampleIncisalTrajectory({ ...DEFAULT_ARTICULATOR_PARAMS, mode: 'chewing' }, 16);
    expect(traj).toHaveLength(17);
  });

  it('evaluates all physiological curves monotonically in [0, 1]', () => {
    for (const preset of ['posselt', 'pure_hinge', 'early_translation', 'deep_bite', 'custom'] as const) {
      const y0 = evaluatePhysiologicalCurve(0, preset);
      const yMid = evaluatePhysiologicalCurve(0.5, preset);
      const y1 = evaluatePhysiologicalCurve(1, preset);
      expect(y0).toBeGreaterThanOrEqual(0);
      expect(yMid).toBeGreaterThanOrEqual(y0);
      expect(y1).toBeGreaterThanOrEqual(yMid);
    }
  });

  it('updates occlusogram clearances dynamically when opening the mandible', () => {
    const syn = createSyntheticCalibrationCase();
    const closedTf = computeMandibularTransform({ ...DEFAULT_ARTICULATOR_PARAMS, mode: 'hinge', stroke: 0 });
    const openTf = computeMandibularTransform({ ...DEFAULT_ARTICULATOR_PARAMS, mode: 'parallel', stroke: 0.6 });

    const occClosed = computeOcclusogram(syn.upperMesh, syn.lowerMesh, closedTf.matrix, 2.5);
    const occOpen = computeOcclusogram(syn.upperMesh, syn.lowerMesh, openTf.matrix, 2.5);

    expect(occClosed.stats.contactAreaMm2).toBeGreaterThan(0);
    expect(occClosed.stats.leftPercent + occClosed.stats.rightPercent).toBe(100);
    expect(occClosed.stats.anteriorPercent + occClosed.stats.posteriorPercent).toBe(100);
    // Opening the jaw by ~9.6mm clears occlusal contacts cleanly
    expect(occOpen.stats.contactAreaMm2).toBeLessThan(occClosed.stats.contactAreaMm2);
  });

  it('computes clinical orthodontic arch biometrics and 3D digital caliper distances', () => {
    const syn = createSyntheticCalibrationCase();
    const bio = computeArchBiometrics(syn.upperMesh, syn.lowerMesh);
    expect(bio.upperInterCanineMm).toBeGreaterThan(22);
    expect(bio.upperInterMolarMm).toBeGreaterThan(bio.upperInterCanineMm);
    expect(bio.lowerInterMolarMm).toBeGreaterThan(25);
    expect(bio.overjetMm).toBeGreaterThan(0);
    expect(bio.upperArchRatio).toBeGreaterThan(0.5);

    const cal = createCaliperMeasurement({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 12 });
    expect(cal.distanceMm).toBeCloseTo(13, 2);
    expect(cal.delta).toEqual({ x: 3, y: 4, z: 12 });
  });

  it('computes signed 3D model diff statistics for expansion, wear, and alignment presets', () => {
    const syn = createSyntheticCalibrationCase();
    const upper = syn.upperMesh!;

    const expanded = createClinicalDiffSimulationMesh(upper, 'expansion');
    const diffExp = computeModelDiff(upper, expanded, { autoAlign: true, toleranceMm: 0.2, scaleMaxMm: 2.0 });
    expect(diffExp.stats.rmsdMm).toBeGreaterThan(0.1);
    expect(diffExp.stats.maxPositiveMm).toBeGreaterThan(0.2);

    const worn = createClinicalDiffSimulationMesh(upper, 'wear');
    const diffWear = computeModelDiff(upper, worn, { autoAlign: false, toleranceMm: 0.2, scaleMaxMm: 2.0 });
    expect(diffWear.stats.maxNegativeMm).toBeLessThan(-0.1);

    // Self-comparison should have ~100% within tolerance and ~0 RMSD
    const diffSelf = computeModelDiff(upper, upper, { autoAlign: true, toleranceMm: 0.2, scaleMaxMm: 2.0 });
    expect(diffSelf.stats.rmsdMm).toBeCloseTo(0, 2);
    expect(diffSelf.stats.withinTolerancePercent).toBeGreaterThan(99);
  });
});
