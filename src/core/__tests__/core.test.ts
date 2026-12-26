import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import {
  anonymizeMetadata,
  anonymizeXml,
  clearAllLocalCases,
  createSyntheticCalibrationCase,
  deleteLocalCase,
  detectScannerVendor,
  listLocalCases,
  loadActiveCaseId,
  parseBundleEntries,
  parseStl,
  parseViewerUrlState,
  saveActiveCaseId,
  saveLocalCase,
  serializeBinaryStl,
  serializeViewerUrlState,
} from '@/core';

const ASCII_TRI_STL = `solid test_tooth
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 10 0 0
      vertex 0 10 0
    endloop
  endfacet
endsolid test_tooth`;

describe('STL parser, procedural arch, bundle parser, anonymizer, storage, URL state', () => {
  it('parses ASCII STL and round-trips binary STL cleanly', () => {
    const asciiBuf = new TextEncoder().encode(ASCII_TRI_STL).buffer;
    const mesh = parseStl(asciiBuf);
    expect(mesh.triangleCount).toBe(1);
    expect(mesh.bounds.size.x).toBeCloseTo(10, 4);
    expect(mesh.bounds.size.y).toBeCloseTo(10, 4);

    const binBuf = serializeBinaryStl(mesh, 'UnitTest');
    const reparsed = parseStl(binBuf);
    expect(reparsed.triangleCount).toBe(1);
    expect(reparsed.bounds.max.x).toBeCloseTo(10, 4);
  });

  it('generates realistic synthetic dual-arch calibration case with 5 clinical photos', () => {
    const syn = createSyntheticCalibrationCase();
    expect(syn.synthetic).toBe(true);
    expect(syn.upperMesh).not.toBeNull();
    expect(syn.lowerMesh).not.toBeNull();
    expect(syn.upperMesh!.triangleCount).toBeGreaterThan(2000);
    expect(syn.lowerMesh!.triangleCount).toBeGreaterThan(2000);
    expect(syn.upperMesh!.bounds.size.x).toBeGreaterThan(45);
    expect(syn.photos).toHaveLength(5);
  });

  it('detects scanner vendors and parses zipped multi-file scanner bundles with deduplication', () => {
    expect(detectScannerVendor(['UpperJawScan.stl', 'order.3ox'])).toBe('3shape');
    expect(detectScannerVendor(['maxilla_scan.stl'], '<MeditLink/>')).toBe('medit');
    expect(detectScannerVendor(['aoralscan_upper.stl'])).toBe('shining3d');
    expect(detectScannerVendor(['cs3800_lower.stl'])).toBe('carestream');

    const syn = createSyntheticCalibrationCase();
    const upperBytes = new Uint8Array(syn.upperStlBuffer!);
    const lowerBytes = new Uint8Array(syn.lowerStlBuffer!);
    const xmlBytes = new TextEncoder().encode(
      '<Order><OrderNumber>TR-991</OrderNumber><PatientName>Jane Doe</PatientName><DoctorName>Dr. Smith</DoctorName></Order>',
    );

    const zipped = zipSync({
      'Case_TR991/UpperJawScan.stl': upperBytes,
      'Case_TR991/LowerJawScan.stl': lowerBytes,
      'Case_TR991/order.xml': xmlBytes,
    });

    const parsed = parseBundleEntries([
      { name: 'trios_export.zip', path: 'trios_export.zip', data: zipped },
    ]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].metadata.vendor).toBe('3shape');
    expect(parsed[0].metadata.orderNumber).toBe('TR-991');
    expect(parsed[0].upperMesh?.triangleCount).toBe(syn.upperMesh?.triangleCount);
    expect(parsed[0].lowerMesh?.triangleCount).toBe(syn.lowerMesh?.triangleCount);
  });

  it('anonymizes PHI in case metadata and raw XML by default', () => {
    const xml =
      '<Order><PatientName>Alice Chen</PatientName><Email>alice@clinic.org</Email><Phone>+886-912-345-678</Phone></Order>';
    const maskedXml = anonymizeXml(xml);
    expect(maskedXml).not.toContain('Alice Chen');
    expect(maskedXml).not.toContain('alice@clinic.org');
    expect(maskedXml).not.toContain('912-345-678');
    expect(maskedXml).toContain('[PHI-MASKED]');

    const syn = createSyntheticCalibrationCase();
    const maskedMeta = anonymizeMetadata(
      {
        ...syn.metadata,
        patientName: 'Alice Chen',
        doctorName: 'Dr. Lin',
        clinicName: 'Taipei Ortho',
        rawXml: xml,
      },
      true,
    );
    expect(maskedMeta.patientName).not.toContain('Alice');
    expect(maskedMeta.doctorName).not.toContain('Lin');
    expect(maskedMeta.clinicName).not.toContain('Taipei');
    expect(maskedMeta.rawXml).not.toContain('Alice Chen');
  });

  it('persists and deletes local cases cleanly', async () => {
    await clearAllLocalCases();
    const syn = createSyntheticCalibrationCase({ id: 'test-stored-case' });
    await saveLocalCase(syn);
    saveActiveCaseId(syn.id);

    const listed = await listLocalCases();
    expect(listed.some((c) => c.id === 'test-stored-case')).toBe(true);
    expect(loadActiveCaseId()).toBe('test-stored-case');

    await deleteLocalCase('test-stored-case');
    const afterDelete = await listLocalCases();
    expect(afterDelete.some((c) => c.id === 'test-stored-case')).toBe(false);
  });

  it('serializes and parses shareable viewer URL query state', () => {
    const qs = serializeViewerUrlState({
      view: 'iso',
      shade: 'photo',
      photo: true,
      mode: 'chewing',
      stroke: 0.42,
      occ: true,
      diff: false,
      edit: true,
      tab: 'editor',
      theme: 'dark',
      lang: 'zh-TW',
    });
    const decoded = parseViewerUrlState(qs);
    expect(decoded.view).toBe('iso');
    expect(decoded.shade).toBe('photo');
    expect(decoded.photo).toBe(true);
    expect(decoded.mode).toBe('chewing');
    expect(decoded.stroke).toBeCloseTo(0.42, 2);
    expect(decoded.occ).toBe(true);
    expect(decoded.edit).toBe(true);
    expect(decoded.tab).toBe('editor');
    expect(decoded.theme).toBe('dark');
    expect(decoded.lang).toBe('zh-TW');
  });
});
