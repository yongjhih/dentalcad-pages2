import React, { useRef } from 'react';
import type {
  DentalCase,
  DiffDisplayMode,
  DiffPresetId,
  Locale,
  ModelDiffResult,
  Vec3,
} from '@/core/types';
import { t } from '@/core/i18n';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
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
import { GitCompareArrows, Upload, RotateCcw } from 'lucide-react';

export type DiffSourceKey =
  | `preset:${DiffPresetId}`
  | `case:${string}`
  | 'adhoc';

interface ModelDiffPanelProps {
  enabled: boolean;
  sourceKey: DiffSourceKey;
  mode: DiffDisplayMode;
  autoAlign: boolean;
  toleranceMm: number;
  scaleMaxMm: number;
  ghostOpacity: number;
  manualOffset: Vec3;
  diffResult: ModelDiffResult | null;
  cases: DentalCase[];
  activeCaseId: string;
  adhocLabel: string | null;
  locale: Locale;
  onEnabledChange: (v: boolean) => void;
  onSourceChange: (key: DiffSourceKey) => void;
  onModeChange: (mode: DiffDisplayMode) => void;
  onAutoAlignChange: (v: boolean) => void;
  onToleranceChange: (v: number) => void;
  onScaleMaxChange: (v: number) => void;
  onGhostOpacityChange: (v: number) => void;
  onManualOffsetChange: (next: Vec3) => void;
  onUploadCompareStl: (file: File) => void;
}

export const ModelDiffPanel: React.FC<ModelDiffPanelProps> = ({
  enabled,
  sourceKey,
  mode,
  autoAlign,
  toleranceMm,
  scaleMaxMm,
  ghostOpacity,
  manualOffset,
  diffResult,
  cases,
  activeCaseId,
  adhocLabel,
  locale,
  onEnabledChange,
  onSourceChange,
  onModeChange,
  onAutoAlignChange,
  onToleranceChange,
  onScaleMaxChange,
  onGhostOpacityChange,
  onManualOffsetChange,
  onUploadCompareStl,
}) => {
  const stlInputRef = useRef<HTMLInputElement | null>(null);

  const sourceItems: Array<{ value: DiffSourceKey; label: string }> = [
    { value: 'preset:alignment', label: 'Sim: Orthodontic Alignment (±0.9mm)' },
    { value: 'preset:expansion', label: 'Sim: Arch Expansion (+1.5mm)' },
    { value: 'preset:wear', label: 'Sim: Occlusal Wear (−0.55mm)' },
    ...cases
      .filter((c) => c.id !== activeCaseId)
      .map((c) => ({
        value: `case:${c.id}` as DiffSourceKey,
        label: `Case: ${c.title}`,
      })),
    ...(adhocLabel ? [{ value: 'adhoc' as DiffSourceKey, label: `STL: ${adhocLabel}` }] : []),
  ];

  const stats = diffResult?.stats;

  return (
    <div className="flex flex-col gap-1.5">
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            <GitCompareArrows className="size-3 text-foreground/70" />
            {t(locale, 'modelDiff')}
          </span>
          <Switch
            aria-label="Enable 3D model diff"
            checked={enabled}
            onCheckedChange={onEnabledChange}
          />
        </div>

        <div className="flex flex-col gap-2 p-2">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase">
              {t(locale, 'diffTarget')}
            </span>
            <div className="flex gap-1">
              <Select
                items={sourceItems}
                value={sourceKey}
                onValueChange={(v) => {
                  if (v) onSourceChange(v as DiffSourceKey);
                }}
              >
                <SelectTrigger className="h-7 flex-1 rounded-xs text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {sourceItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <input
                ref={stlInputRef}
                type="file"
                accept=".stl"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onUploadCompareStl(file);
                    e.target.value = '';
                  }
                }}
              />
              <Button
                size="icon-sm"
                variant="outline"
                title="Upload ad-hoc comparison STL"
                onClick={() => stlInputRef.current?.click()}
              >
                <Upload />
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase">
              {t(locale, 'diffMode')}
            </span>
            <ToggleGroup
              value={[mode]}
              onValueChange={(vals) => {
                const next = vals[0] as DiffDisplayMode | undefined;
                if (next) onModeChange(next);
              }}
              className="grid w-full grid-cols-3 gap-1"
            >
              <ToggleGroupItem
                value="heatmap"
                variant="outline"
                size="sm"
                className="h-6 rounded-xs text-[10px] font-semibold data-[pressed]:border-primary data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
              >
                {t(locale, 'diffHeatmap')}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="ghost"
                variant="outline"
                size="sm"
                className="h-6 rounded-xs text-[10px] font-semibold data-[pressed]:border-primary data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
              >
                {t(locale, 'diffGhost')}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="both"
                variant="outline"
                size="sm"
                className="h-6 rounded-xs text-[10px] font-semibold data-[pressed]:border-primary data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
              >
                {t(locale, 'diffBoth')}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="flex flex-col gap-1 border border-border p-1.5">
              <div className="flex justify-between font-mono text-[10px] tabular-nums">
                <span className="font-sans text-muted-foreground">{t(locale, 'diffTolerance')}</span>
                <span className="font-bold">±{toleranceMm.toFixed(2)}</span>
              </div>
              <Slider
                value={toleranceMm}
                min={0.05}
                max={0.8}
                step={0.05}
                onValueChange={(v) => onToleranceChange(typeof v === 'number' ? v : v[0])}
              />
            </div>
            <div className="flex flex-col gap-1 border border-border p-1.5">
              <div className="flex justify-between font-mono text-[10px] tabular-nums">
                <span className="font-sans text-muted-foreground">{t(locale, 'diffScale')}</span>
                <span className="font-bold">±{scaleMaxMm.toFixed(1)}</span>
              </div>
              <Slider
                value={scaleMaxMm}
                min={0.5}
                max={4.0}
                step={0.1}
                onValueChange={(v) => onScaleMaxChange(typeof v === 'number' ? v : v[0])}
              />
            </div>
          </div>

          {(mode === 'ghost' || mode === 'both') && (
            <div className="flex flex-col gap-1 border border-border p-1.5">
              <div className="flex justify-between font-mono text-[10px] tabular-nums">
                <span className="font-sans text-muted-foreground">{t(locale, 'diffGhostOpacity')}</span>
                <span className="font-bold">{Math.round(ghostOpacity * 100)}%</span>
              </div>
              <Slider
                value={ghostOpacity}
                min={0.1}
                max={0.9}
                step={0.05}
                onValueChange={(v) => onGhostOpacityChange(typeof v === 'number' ? v : v[0])}
              />
            </div>
          )}

          {/* Auto-align & 3-axis manual nudge */}
          <div className="flex flex-col gap-1.5 border border-border bg-muted/35 p-1.5">
            <div className="flex items-center justify-between">
              <Field orientation="horizontal" className="items-center gap-2">
                <Switch
                  id="sw-auto-align"
                  checked={autoAlign}
                  onCheckedChange={onAutoAlignChange}
                />
                <FieldLabel htmlFor="sw-auto-align" className="text-[11px] font-semibold">
                  {t(locale, 'diffAutoAlign')}
                </FieldLabel>
              </Field>
              <Button
                size="icon-xs"
                variant="outline"
                onClick={() => onManualOffsetChange({ x: 0, y: 0, z: 0 })}
                title="Reset manual offset"
              >
                <RotateCcw />
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['x', 'y', 'z'] as const).map((axis) => (
                <div key={axis} className="flex flex-col gap-1 border border-border bg-card px-1.5 py-1">
                  <div className="flex justify-between font-mono text-[10px] tabular-nums">
                    <span className="font-bold uppercase">Δ{axis}</span>
                    <span>{manualOffset[axis].toFixed(1)}</span>
                  </div>
                  <Slider
                    centered
                    value={manualOffset[axis]}
                    min={-5}
                    max={5}
                    step={0.1}
                    onValueChange={(v) =>
                      onManualOffsetChange({
                        ...manualOffset,
                        [axis]: typeof v === 'number' ? v : v[0],
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Quantitative Telemetry */}
          {stats && (
            <div className="grid grid-cols-3 gap-1 font-mono tabular-nums">
              <div className="border border-border bg-card px-2 py-1.5">
                <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {t(locale, 'diffRmsd')}
                </div>
                <div className="text-sm font-extrabold tracking-tight leading-tight">{stats.rmsdMm.toFixed(3)} mm</div>
              </div>
              <div className="border border-border bg-card px-2 py-1.5">
                <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {t(locale, 'diffMad')}
                </div>
                <div className="text-sm font-extrabold tracking-tight leading-tight">{stats.meanAbsDevMm.toFixed(3)} mm</div>
              </div>
              <div className="border border-border bg-card px-2 py-1.5">
                <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {t(locale, 'diffWithinTol')}
                </div>
                <div className="text-sm font-extrabold tracking-tight leading-tight text-emerald-600 dark:text-emerald-400">
                  {stats.withinTolerancePercent.toFixed(1)}%
                </div>
              </div>
              <div className="border border-border bg-card px-2 py-1.5">
                <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {t(locale, 'diffMeanSigned')}
                </div>
                <div className="text-sm font-bold">
                  {stats.meanSignedDevMm >= 0 ? '+' : ''}
                  {stats.meanSignedDevMm.toFixed(3)} mm
                </div>
              </div>
              <div className="border border-border bg-card px-2 py-1.5">
                <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {t(locale, 'diffMaxPos')}
                </div>
                <div className="text-sm font-bold text-primary">
                  +{stats.maxPositiveMm.toFixed(2)} mm
                </div>
              </div>
              <div className="border border-border bg-card px-2 py-1.5">
                <div className="font-sans text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {t(locale, 'diffMaxNeg')}
                </div>
                <div className="text-sm font-bold text-sky-600 dark:text-sky-400">
                  {stats.maxNegativeMm.toFixed(2)} mm
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
