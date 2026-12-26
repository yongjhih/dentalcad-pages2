import type { CaseMetadata } from './types';

const SENSITIVE_XML_TAGS = [
  'PatientName',
  'PatientFirstName',
  'PatientLastName',
  'FirstName',
  'LastName',
  'FullName',
  'PatientID',
  'PatientId',
  'DoctorName',
  'DentistName',
  'Clinician',
  'Operator',
  'PracticeName',
  'ClinicName',
  'LabName',
  'BirthDate',
  'DateOfBirth',
  'DOB',
  'Email',
  'Phone',
  'Telephone',
  'Address',
  'Street',
  'Comments',
];

export function maskPersonName(value: string, fallback = 'REDACTED'): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('SYNTHETIC') || trimmed.startsWith('DEMO')) {
    return `${trimmed.slice(0, 3)}••• (MASKED)`;
  }
  const parts = trimmed.split(/\s+/);
  return parts
    .map((part) => (part.length <= 1 ? '•' : `${part[0]}${'•'.repeat(Math.min(4, part.length - 1))}`))
    .join(' ');
}

export function maskClinicName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'CLINIC-••••';
  return `CLINIC-${trimmed.slice(0, 2).toUpperCase()}••••`;
}

export function anonymizeXml(rawXml: string): string {
  if (!rawXml) return '';
  let masked = rawXml;
  for (const tag of SENSITIVE_XML_TAGS) {
    const elementRe = new RegExp(`(<${tag}\\b[^>]*>)([\\s\\S]*?)(</${tag}>)`, 'gi');
    masked = masked.replace(elementRe, (_match, open: string, inner: string, close: string) => {
      const clean = inner.trim();
      if (!clean) return `${open}${close}`;
      return `${open}[PHI-MASKED]${close}`;
    });
    const attrRe = new RegExp(`(${tag}\\s*=\\s*["'])([^"']*)(["'])`, 'gi');
    masked = masked.replace(attrRe, '$1[PHI-MASKED]$3');
  }
  // Also mask email addresses & phone-like strings anywhere in XML
  masked = masked.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL-MASKED]');
  masked = masked.replace(/\+?\d[\d\s()-]{7,}\d/g, '[PHONE-MASKED]');
  return masked;
}

export function anonymizeMetadata(metadata: CaseMetadata, enabled: boolean): CaseMetadata {
  if (!enabled) return metadata;
  return {
    ...metadata,
    patientName: maskPersonName(metadata.patientName, 'PT-••••'),
    doctorName: maskPersonName(metadata.doctorName, 'DR-••••'),
    clinicName: maskClinicName(metadata.clinicName),
    notes: metadata.notes ? '[CLINICAL NOTES MASKED IN ZERO-PHI MODE]' : '',
    rawXml: anonymizeXml(metadata.rawXml),
  };
}
