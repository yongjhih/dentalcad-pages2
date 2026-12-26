import React from 'react';
import {
  anonymizeMetadata,
  type ArchBiometrics,
  type DentalCase,
  type Locale,
} from '@/core';
import { t } from '@/core/i18n';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Field, FieldLabel } from '@/components/ui/field';
import { ShieldCheck, ShieldAlert, FileCode2, Activity } from 'lucide-react';

interface CaseDossierPanelProps {
  activeCase: DentalCase;
  biometrics: ArchBiometrics;
  phiMaskEnabled: boolean;
  locale: Locale;
  onPhiMaskChange: (v: boolean) => void;
}

export const CaseDossierPanel: React.FC<CaseDossierPanelProps> = ({
  activeCase,
  biometrics,
  phiMaskEnabled,
  locale,
  onPhiMaskChange,
}) => {
  const meta = anonymizeMetadata(activeCase.metadata, phiMaskEnabled);

  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: t(locale, 'orderNo'), value: meta.orderNumber, mono: true },
    { label: t(locale, 'vendor'), value: meta.vendor.toUpperCase(), mono: true },
    { label: t(locale, 'scanDate'), value: meta.scanDate, mono: true },
    { label: t(locale, 'patient'), value: meta.patientName },
    { label: t(locale, 'doctor'), value: meta.doctorName },
    { label: t(locale, 'clinic'), value: meta.clinicName },
    { label: t(locale, 'treatment'), value: meta.treatmentType },
    { label: t(locale, 'toothRange'), value: meta.toothRange, mono: true },
  ];

  const metricCells = [
    { label: 'U3–U3', value: `${biometrics.upperInterCanineMm.toFixed(1)} mm` },
    { label: 'L3–L3', value: `${biometrics.lowerInterCanineMm.toFixed(1)} mm` },
    { label: 'U6–U6', value: `${biometrics.upperInterMolarMm.toFixed(1)} mm` },
    { label: 'L6–L6', value: `${biometrics.lowerInterMolarMm.toFixed(1)} mm` },
    { label: t(locale, 'overjet'), value: `${biometrics.overjetMm.toFixed(1)} mm` },
    { label: t(locale, 'overbite'), value: `${biometrics.overbiteMm.toFixed(1)} mm` },
    { label: t(locale, 'midline'), value: `${biometrics.midlineDeviationMm >= 0 ? '+' : ''}${biometrics.midlineDeviationMm.toFixed(1)} mm` },
    { label: t(locale, 'archRatio'), value: `${biometrics.upperArchRatio.toFixed(2)} / ${biometrics.lowerArchRatio.toFixed(2)}` },
  ];

  return (
    <div className="flex flex-col gap-1.5">
      {/* Zero-PHI Guard & Case Metadata */}
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            {phiMaskEnabled ? (
              <ShieldCheck className="size-3 text-emerald-600" />
            ) : (
              <ShieldAlert className="size-3 text-primary" />
            )}
            {t(locale, 'caseSummary')}
          </span>
          <Badge
            variant={phiMaskEnabled ? 'secondary' : 'default'}
            className="h-4 rounded-xs px-1.5 font-mono text-[9px]"
          >
            {phiMaskEnabled ? t(locale, 'zeroPhiActive') : t(locale, 'zeroPhiOff')}
          </Badge>
        </div>

        <div className="flex flex-col gap-2 p-2">
          <Field orientation="horizontal" className="items-center justify-between border border-border bg-muted/50 px-2 py-1.5">
            <FieldLabel htmlFor="sw-phi-mask" className="text-[11px] font-semibold">
              {t(locale, 'privacyMask')}
            </FieldLabel>
            <Switch id="sw-phi-mask" checked={phiMaskEnabled} onCheckedChange={onPhiMaskChange} />
          </Field>

          <div className="grid grid-cols-1 divide-y divide-border border border-border">
            {rows.map((r) => (
              <div key={r.label} className="grid grid-cols-[96px_1fr] items-center gap-2 px-2 py-1 text-[11px]">
                <span className="font-semibold text-muted-foreground">{r.label}</span>
                <span className={`truncate ${r.mono ? 'font-mono tabular-nums' : 'font-medium'}`}>
                  {r.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Automated Orthodontic Arch Biometrics */}
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            <Activity className="size-3 text-foreground/70" />
            {t(locale, 'biometrics')}
          </span>
          <span className="font-mono text-[9px] text-muted-foreground">MM / RATIO</span>
        </div>
        <div className="grid grid-cols-2 gap-1 p-2">
          {metricCells.map((m) => (
            <div
              key={m.label}
              className="flex flex-col border border-border bg-muted/35 px-2 py-1.5"
            >
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                {m.label}
              </span>
              <span className="font-mono text-lg font-extrabold tracking-tight tabular-nums leading-tight text-foreground">
                {m.value}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Raw Prescription XML Inspector (PHI-synced) */}
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            <FileCode2 className="size-3 text-foreground/70" />
            {t(locale, 'rawXml')}
          </span>
          <span className="font-mono text-[9px] text-muted-foreground">
            {phiMaskEnabled ? 'MASKED' : 'RAW'}
          </span>
        </div>
        <pre className="max-h-44 overflow-auto bg-muted/40 p-2 font-mono text-[10px] leading-relaxed text-foreground">
          {meta.rawXml || '<!-- No XML prescription attached to this scan -->'}
        </pre>
      </section>
    </div>
  );
};
