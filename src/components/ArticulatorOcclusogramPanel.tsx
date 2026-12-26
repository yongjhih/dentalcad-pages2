import React from 'react';
import {
  computeMandibularTransform,
  evaluatePhysiologicalCurve,
  type ArticulatorMode,
  type ArticulatorParams,
  type Locale,
  type OcclusogramResult,
  type PhysiologicalCurvePreset,
} from '@/core';
import { t } from '@/core/i18n';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Field, FieldLabel } from '@/components/ui/field';
import { Play, Pause, RotateCcw, Flame, Compass } from 'lucide-react';

interface ArticulatorOcclusogramPanelProps {
  articulator: ArticulatorParams;
  occlusogramEnabled: boolean;
  occlusogramRangeMm: number;
  occlusogram: OcclusogramResult | null;
  locale: Locale;
  onArticulatorChange: (patch: Partial<ArticulatorParams>) => void;
  onResetPose: () => void;
  onOcclusogramEnabledChange: (v: boolean) => void;
  onOcclusogramRangeChange: (v: number) => void;
}

export const ArticulatorOcclusogramPanel: React.FC<ArticulatorOcclusogramPanelProps> = ({
  articulator,
  occlusogramEnabled,
  occlusogramRangeMm,
  occlusogram,
  locale,
  onArticulatorChange,
  onResetPose,
  onOcclusogramEnabledChange,
  onOcclusogramRangeChange,
}) => {
  const tf = computeMandibularTransform(articulator);

  const modes: Array<{ value: ArticulatorMode; label: string }> = [
    { value: 'hinge', label: t(locale, 'modeHinge') },
    { value: 'protrusion', label: t(locale, 'modeProtrusion') },
    { value: 'lateral_left', label: t(locale, 'modeLatLeft') },
    { value: 'lateral_right', label: t(locale, 'modeLatRight') },
    { value: 'chewing', label: t(locale, 'modeChewing') },
    { value: 'parallel', label: t(locale, 'modeParallel') },
    { value: 'compound', label: t(locale, 'modeCompound') },
  ];

  const curveItems: Array<{ value: PhysiologicalCurvePreset; label: string }> = [
    { value: 'posselt', label: 'Posselt Biphasic' },
    { value: 'pure_hinge', label: 'Pure Terminal Hinge' },
    { value: 'early_translation', label: 'Early Translation' },
    { value: 'deep_bite', label: 'Deep-Bite Steep' },
    { value: 'custom', label: 'Custom Control Curve' },
  ];

  // Full-width SVG polyline points for live physiological curve visualization (viewBox 0 0 360 64)
  const curvePolyline = Array.from({ length: 32 }, (_, i) => {
    const u = i / 31;
    const y = evaluatePhysiologicalCurve(u, articulator.curvePreset, articulator.customCurve);
    return `${(u * 340 + 10).toFixed(1)},${(56 - y * 46).toFixed(1)}`;
  }).join(' ');

  const currentT = articulator.mode === 'compound' ? articulator.compoundOpen : articulator.stroke;
  const currentCurveY = evaluatePhysiologicalCurve(
    currentT,
    articulator.curvePreset,
    articulator.customCurve,
  );

  return (
    <div className="flex flex-col gap-1.5">
      {/* 6-DOF Virtual Articulator Module */}
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            <Compass className="size-3 text-foreground/70" />
            {t(locale, 'articulator')}
          </span>
          <Badge variant="default" className="h-4 rounded-xs px-1.5 font-mono text-[9px] tabular-nums">
            {tf.openingDeg.toFixed(1)}°
          </Badge>
        </div>

        <div className="flex flex-col gap-2 p-2">
          <ToggleGroup
            value={[articulator.mode]}
            onValueChange={(vals) => {
              const next = vals[0] as ArticulatorMode | undefined;
              if (next) onArticulatorChange({ mode: next });
            }}
            className="grid w-full grid-cols-4 gap-1"
          >
            {modes.map((m) => (
              <ToggleGroupItem
                key={m.value}
                value={m.value}
                variant="outline"
                size="sm"
                className="h-6 rounded-xs px-1 text-[10px] font-semibold data-[pressed]:border-primary data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
              >
                {m.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          {/* Playback & Reset Bar */}
          <div className="flex items-center gap-1">
            <Button
              size="xs"
              variant={articulator.playing ? 'default' : 'outline'}
              className="flex-1"
              onClick={() => onArticulatorChange({ playing: !articulator.playing })}
            >
              {articulator.playing ? <Pause data-icon="inline-start" /> : <Play data-icon="inline-start" />}
              {articulator.playing ? t(locale, 'pause') : t(locale, 'play')}
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                onArticulatorChange({
                  speed: articulator.speed >= 2 ? 0.5 : Number((articulator.speed + 0.5).toFixed(1)),
                })
              }
              className="font-mono tabular-nums"
            >
              {articulator.speed.toFixed(1)}×
            </Button>
            <Button size="xs" variant="outline" onClick={onResetPose}>
              <RotateCcw data-icon="inline-start" />
              {t(locale, 'resetPose')}
            </Button>
          </div>

          {/* Primary Stroke or 4-Axis Compound Mixer */}
          {articulator.mode !== 'compound' ? (
            <div className="flex flex-col gap-1 border border-border bg-muted/35 p-2">
              <div className="flex justify-between font-mono text-[10px] font-semibold tabular-nums">
                <span>{t(locale, 'stroke')}</span>
                <span className="text-primary">{Math.round(articulator.stroke * 100)}%</span>
              </div>
              <Slider
                value={articulator.stroke}
                min={0}
                max={1}
                step={0.01}
                onValueChange={(v) =>
                  onArticulatorChange({ stroke: typeof v === 'number' ? v : v[0] })
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 border border-border bg-muted/35 p-2">
              <div className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px] tabular-nums">
                  <span>OPEN</span>
                  <span>{Math.round(articulator.compoundOpen * 100)}%</span>
                </div>
                <Slider
                  value={articulator.compoundOpen}
                  min={0}
                  max={1}
                  step={0.01}
                  onValueChange={(v) =>
                    onArticulatorChange({ compoundOpen: typeof v === 'number' ? v : v[0] })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px] tabular-nums">
                  <span>PROTRUS</span>
                  <span>{Math.round(articulator.compoundProtrusion * 100)}%</span>
                </div>
                <Slider
                  value={articulator.compoundProtrusion}
                  min={0}
                  max={1}
                  step={0.01}
                  onValueChange={(v) =>
                    onArticulatorChange({ compoundProtrusion: typeof v === 'number' ? v : v[0] })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px] tabular-nums">
                  <span>LATERAL</span>
                  <span>{articulator.compoundLateral.toFixed(2)}</span>
                </div>
                <Slider
                  centered
                  value={articulator.compoundLateral}
                  min={-1}
                  max={1}
                  step={0.02}
                  onValueChange={(v) =>
                    onArticulatorChange({ compoundLateral: typeof v === 'number' ? v : v[0] })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px] tabular-nums">
                  <span>VERT SEP</span>
                  <span>{articulator.compoundVertical.toFixed(1)}mm</span>
                </div>
                <Slider
                  value={articulator.compoundVertical}
                  min={0}
                  max={15}
                  step={0.5}
                  onValueChange={(v) =>
                    onArticulatorChange({ compoundVertical: typeof v === 'number' ? v : v[0] })
                  }
                />
              </div>
            </div>
          )}

          {/* Biomechanical Parameters */}
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { key: 'maxOpeningDeg' as const, label: t(locale, 'maxOpening'), min: 5, max: 45 },
              { key: 'condylarGuidanceDeg' as const, label: t(locale, 'condylarAngle'), min: 0, max: 60 },
              { key: 'incisalGuidanceDeg' as const, label: t(locale, 'incisalAngle'), min: 0, max: 60 },
              { key: 'bennettAngleDeg' as const, label: t(locale, 'bennettAngle'), min: 0, max: 30 },
            ].map((p) => (
              <div key={p.key} className="flex flex-col gap-1 border border-border px-1.5 py-1">
                <div className="flex justify-between text-[10px]">
                  <span className="truncate font-medium text-muted-foreground">{p.label}</span>
                  <span className="font-mono font-bold tabular-nums">{articulator[p.key]}°</span>
                </div>
                <Slider
                  value={articulator[p.key]}
                  min={p.min}
                  max={p.max}
                  step={1}
                  onValueChange={(v) =>
                    onArticulatorChange({ [p.key]: typeof v === 'number' ? v : v[0] })
                  }
                />
              </div>
            ))}
          </div>

          {/* Physiological Curve Preset + Live Curve Plot */}
          <div className="flex flex-col gap-1.5 border border-border p-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase">
                {t(locale, 'curvePreset')}
              </span>
              <Select
                items={curveItems}
                value={articulator.curvePreset}
                onValueChange={(val) => {
                  if (val) onArticulatorChange({ curvePreset: val as PhysiologicalCurvePreset });
                }}
              >
                <SelectTrigger className="h-6 w-40 rounded-xs text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {curveItems.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <svg
              viewBox="0 0 360 64"
              preserveAspectRatio="none"
              className="h-14 w-full border border-border bg-muted/40"
            >
              <line x1="10" y1="56" x2="350" y2="56" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
              <line x1="10" y1="33" x2="350" y2="33" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="3 3" strokeWidth="1" />
              <line x1="10" y1="10" x2="350" y2="10" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
              <line x1="10" y1="10" x2="10" y2="56" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
              <line x1="180" y1="10" x2="180" y2="56" stroke="currentColor" strokeOpacity="0.12" strokeDasharray="3 3" strokeWidth="1" />
              <line x1="350" y1="10" x2="350" y2="56" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
              <polyline
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                points={curvePolyline}
              />
              <circle
                cx={currentT * 340 + 10}
                cy={56 - currentCurveY * 46}
                r="4"
                fill="var(--primary)"
              />
            </svg>
            <div className="flex items-center justify-between pt-0.5">
              <Field orientation="horizontal" className="items-center gap-2">
                <Switch
                  id="sw-guides"
                  checked={articulator.showGuides}
                  onCheckedChange={(showGuides) => onArticulatorChange({ showGuides })}
                />
                <FieldLabel htmlFor="sw-guides" className="text-[11px] font-medium">
                  {t(locale, 'showGuides')}
                </FieldLabel>
              </Field>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                ΔINC {tf.incisalDisplacementMm.y.toFixed(1)}mm
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Dynamic Occlusogram Module */}
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            <Flame className="size-3 text-foreground/70" />
            {t(locale, 'occlusogram')}
          </span>
          <Switch
            aria-label="Enable live occlusogram"
            checked={occlusogramEnabled}
            onCheckedChange={onOcclusogramEnabledChange}
          />
        </div>
        <div className="flex flex-col gap-2 p-2">
          <div className="flex flex-col gap-1">
            <div className="flex justify-between font-mono text-[10px] tabular-nums">
              <span className="font-semibold text-muted-foreground">{t(locale, 'occlusogramRange')}</span>
              <span className="font-bold">{occlusogramRangeMm.toFixed(1)} mm</span>
            </div>
            <Slider
              value={occlusogramRangeMm}
              min={0.5}
              max={4.0}
              step={0.1}
              onValueChange={(v) =>
                onOcclusogramRangeChange(typeof v === 'number' ? v : v[0])
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-1 font-mono tabular-nums">
            <div className="border border-border bg-muted/35 px-2 py-1.5">
              <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                {t(locale, 'minClearance')}
              </div>
              <div className="text-lg font-extrabold tracking-tight leading-tight text-foreground">
                {occlusogram ? `${occlusogram.stats.minClearanceMm.toFixed(2)} mm` : '—'}
              </div>
            </div>
            <div className="border border-border bg-muted/35 px-2 py-1.5">
              <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                {t(locale, 'meanContact')}
              </div>
              <div className="text-lg font-extrabold tracking-tight leading-tight text-foreground">
                {occlusogram ? `${occlusogram.stats.meanContactMm.toFixed(2)} mm` : '—'}
              </div>
            </div>
            <div className="border border-border bg-muted/35 px-2 py-1.5">
              <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                {t(locale, 'contactArea')}
              </div>
              <div className="text-lg font-extrabold tracking-tight leading-tight text-foreground">
                {occlusogram ? `${occlusogram.stats.contactAreaMm2.toFixed(1)} mm²` : '—'}
              </div>
            </div>
            <div className="border border-border bg-muted/35 px-2 py-1.5">
              <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                {t(locale, 'heavyBite')}
              </div>
              <div className="text-lg font-extrabold tracking-tight leading-tight text-primary">
                {occlusogram ? `${occlusogram.stats.heavyBiteAreaMm2.toFixed(1)} mm²` : '—'}
              </div>
            </div>
          </div>

          {/* Left/Right & Anterior/Posterior Balance Bars (strict monochrome ink/slate with hairline center mark) */}
          {occlusogram && (
            <div className="flex flex-col gap-1.5 border border-border p-1.5 font-mono text-[10px] tabular-nums">
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between font-semibold">
                  <span>R {occlusogram.stats.rightPercent}%</span>
                  <span className="font-sans text-[9px] font-medium text-muted-foreground">{t(locale, 'lrBalance')}</span>
                  <span>L {occlusogram.stats.leftPercent}%</span>
                </div>
                <div className="relative flex h-2 w-full overflow-hidden border border-border bg-muted">
                  <div className="bg-foreground/85" style={{ width: `${occlusogram.stats.rightPercent}%` }} />
                  <div className="bg-muted-foreground/35" style={{ width: `${occlusogram.stats.leftPercent}%` }} />
                  <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-card" />
                </div>
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between font-semibold">
                  <span>ANT {occlusogram.stats.anteriorPercent}%</span>
                  <span className="font-sans text-[9px] font-medium text-muted-foreground">{t(locale, 'apBalance')}</span>
                  <span>POST {occlusogram.stats.posteriorPercent}%</span>
                </div>
                <div className="relative flex h-2 w-full overflow-hidden border border-border bg-muted">
                  <div className="bg-foreground/85" style={{ width: `${occlusogram.stats.anteriorPercent}%` }} />
                  <div className="bg-muted-foreground/35" style={{ width: `${occlusogram.stats.posteriorPercent}%` }} />
                  <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-card" />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
