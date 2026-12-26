import React, { useRef } from 'react';
import type {
  CaliperMeasurement,
  DentalCase,
  Locale,
  ShadingMode,
} from '@/core/types';
import { t } from '@/core/i18n';
import type { ClippingState } from './DentalViewport3D';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Field, FieldLabel } from '@/components/ui/field';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  FolderOpen,
  Ruler,
  Trash2,
  RotateCcw,
  Scissors,
  Layers,
  Upload,
} from 'lucide-react';

interface LeftToolRailProps {
  locale: Locale;
  shadingMode: ShadingMode;
  showUpper: boolean;
  showLower: boolean;
  archTint: boolean;
  wireOverlay: boolean;
  autoRotate: boolean;
  lightIntensity: number;
  clipping: ClippingState;
  caliperActive: boolean;
  calipers: CaliperMeasurement[];
  cases: DentalCase[];
  activeCaseId: string;
  onShadingModeChange: (mode: ShadingMode) => void;
  onShowUpperChange: (v: boolean) => void;
  onShowLowerChange: (v: boolean) => void;
  onArchTintChange: (v: boolean) => void;
  onWireOverlayChange: (v: boolean) => void;
  onAutoRotateChange: (v: boolean) => void;
  onLightIntensityChange: (v: number) => void;
  onClippingChange: (next: ClippingState) => void;
  onToggleCaliper: (v: boolean) => void;
  onClearCalipers: () => void;
  onSelectCase: (id: string) => void;
  onDeleteCase: (id: string) => void;
  onClearLocalCases: () => void;
  onImportFiles: (files: FileList) => void;
}

export const LeftToolRail: React.FC<LeftToolRailProps> = ({
  locale,
  shadingMode,
  showUpper,
  showLower,
  archTint,
  wireOverlay,
  autoRotate,
  lightIntensity,
  clipping,
  caliperActive,
  calipers,
  cases,
  activeCaseId,
  onShadingModeChange,
  onShowUpperChange,
  onShowLowerChange,
  onArchTintChange,
  onWireOverlayChange,
  onAutoRotateChange,
  onLightIntensityChange,
  onClippingChange,
  onToggleCaliper,
  onClearCalipers,
  onSelectCase,
  onDeleteCase,
  onClearLocalCases,
  onImportFiles,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const shadeItems: Array<{ value: ShadingMode; label: string }> = [
    { value: 'enamel', label: t(locale, 'shadeEnamel') },
    { value: 'photo', label: t(locale, 'shadePhoto') },
    { value: 'plaster', label: t(locale, 'shadePlaster') },
    { value: 'normals', label: t(locale, 'shadeNormals') },
    { value: 'wireframe', label: t(locale, 'shadeWireframe') },
    { value: 'translucent', label: t(locale, 'shadeTranslucent') },
  ];

  return (
    <ScrollArea className="h-full border-r border-border bg-background">
      <div className="flex flex-col gap-1.5 p-1.5">
        {/* Shading & Arch Display Module */}
        <section className="clinical-module flex flex-col">
          <div className="clinical-module-header">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <Layers className="size-3 text-foreground/70" />
              {t(locale, 'shading')}
            </span>
          </div>
          <div className="flex flex-col gap-2 p-2">
            <ToggleGroup
              value={[shadingMode]}
              onValueChange={(vals) => {
                const next = vals[0] as ShadingMode | undefined;
                if (next) onShadingModeChange(next);
              }}
              className="grid w-full grid-cols-2 gap-1"
            >
              {shadeItems.map((item) => (
                <ToggleGroupItem
                  key={item.value}
                  value={item.value}
                  variant="outline"
                  size="sm"
                  className="h-6 rounded-xs px-1.5 text-[11px] font-semibold data-[pressed]:border-primary data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
                >
                  {item.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <div className="flex flex-col gap-1.5 pt-1">
              <Field orientation="horizontal" className="items-center justify-between gap-2">
                <FieldLabel htmlFor="sw-upper" className="text-[11px] font-medium">
                  {t(locale, 'upperArch')}
                </FieldLabel>
                <Switch id="sw-upper" checked={showUpper} onCheckedChange={onShowUpperChange} />
              </Field>
              <Field orientation="horizontal" className="items-center justify-between gap-2">
                <FieldLabel htmlFor="sw-lower" className="text-[11px] font-medium">
                  {t(locale, 'lowerArch')}
                </FieldLabel>
                <Switch id="sw-lower" checked={showLower} onCheckedChange={onShowLowerChange} />
              </Field>
              <Field orientation="horizontal" className="items-center justify-between gap-2">
                <FieldLabel htmlFor="sw-tint" className="text-[11px] font-medium">
                  {t(locale, 'archTint')}
                </FieldLabel>
                <Switch id="sw-tint" checked={archTint} onCheckedChange={onArchTintChange} />
              </Field>
              <Field orientation="horizontal" className="items-center justify-between gap-2">
                <FieldLabel htmlFor="sw-wire" className="text-[11px] font-medium">
                  {t(locale, 'wireOverlay')}
                </FieldLabel>
                <Switch id="sw-wire" checked={wireOverlay} onCheckedChange={onWireOverlayChange} />
              </Field>
              <Field orientation="horizontal" className="items-center justify-between gap-2">
                <FieldLabel htmlFor="sw-rot" className="text-[11px] font-medium">
                  {t(locale, 'autoRotate')}
                </FieldLabel>
                <Switch id="sw-rot" checked={autoRotate} onCheckedChange={onAutoRotateChange} />
              </Field>
            </div>

            <div className="flex flex-col gap-1 pt-1">
              <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground">
                <span>{t(locale, 'lighting')}</span>
                <span className="font-mono tabular-nums">{Math.round(lightIntensity * 100)}%</span>
              </div>
              <Slider
                value={lightIntensity}
                min={0.5}
                max={1.6}
                step={0.05}
                onValueChange={(v) => onLightIntensityChange(typeof v === 'number' ? v : v[0])}
              />
            </div>
          </div>
        </section>

        {/* 3-Axis Cross-Section Clipping Module */}
        <section className="clinical-module flex flex-col">
          <div className="clinical-module-header">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <Scissors className="size-3 text-foreground/70" />
              {t(locale, 'clipping')}
            </span>
            <Switch
              aria-label="Enable clipping"
              checked={clipping.enabled}
              onCheckedChange={(enabled) => onClippingChange({ ...clipping, enabled })}
            />
          </div>
          <div className="flex flex-col gap-2 p-2">
            {(['x', 'y', 'z'] as const).map((axis) => (
              <div key={axis} className="flex flex-col gap-1">
                <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                  <span className="font-bold uppercase">{axis}-AXIS</span>
                  <span className="text-muted-foreground">
                    {(clipping[axis] * (axis === 'y' ? 28 : 42)).toFixed(1)} mm
                  </span>
                </div>
                <Slider
                  disabled={!clipping.enabled}
                  value={clipping[axis]}
                  min={-1}
                  max={1}
                  step={0.02}
                  onValueChange={(v) =>
                    onClippingChange({
                      ...clipping,
                      [axis]: typeof v === 'number' ? v : v[0],
                    })
                  }
                />
              </div>
            ))}
            <Button
              size="xs"
              variant="outline"
              onClick={() => onClippingChange({ enabled: false, x: 1, y: 1, z: 1 })}
              className="w-full"
            >
              <RotateCcw data-icon="inline-start" />
              {t(locale, 'clipReset')}
            </Button>
          </div>
        </section>

        {/* 3D Digital Caliper Module */}
        <section className="clinical-module flex flex-col">
          <div className="clinical-module-header">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <Ruler className="size-3 text-foreground/70" />
              {t(locale, 'caliper')}
            </span>
            <Badge
              variant={caliperActive ? 'default' : 'secondary'}
              className="h-4 rounded-xs px-1 font-mono text-[9px]"
            >
              {calipers.length}
            </Badge>
          </div>
          <div className="flex flex-col gap-1.5 p-2">
            <div className="flex gap-1">
              <Button
                size="xs"
                variant={caliperActive ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => onToggleCaliper(!caliperActive)}
              >
                <Ruler data-icon="inline-start" />
                {caliperActive ? 'ACTIVE' : t(locale, 'caliper')}
              </Button>
              {calipers.length > 0 && (
                <Button size="icon-xs" variant="outline" onClick={onClearCalipers} title={t(locale, 'caliperClear')}>
                  <Trash2 />
                </Button>
              )}
            </div>
            {calipers.length > 0 && (
              <div className="flex flex-col gap-1">
                {calipers.map((c, idx) => (
                  <div
                    key={c.id}
                    className="flex flex-col border border-border bg-muted/50 px-1.5 py-1 font-mono text-[10px] tabular-nums"
                  >
                    <div className="flex justify-between font-bold">
                      <span>M{idx + 1}</span>
                      <span className="text-primary">{c.distanceMm.toFixed(2)} mm</span>
                    </div>
                    <div className="text-[9px] text-muted-foreground">
                      Δ {c.delta.x.toFixed(1)}, {c.delta.y.toFixed(1)}, {c.delta.z.toFixed(1)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Local Cases & Zero-PHI Importer */}
        <section className="clinical-module flex flex-col">
          <div className="clinical-module-header">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <FolderOpen className="size-3 text-foreground/70" />
              {t(locale, 'cases')}
            </span>
            <Badge variant="secondary" className="h-4 rounded-xs px-1 font-mono text-[9px]">
              LOCAL
            </Badge>
          </div>
          <div className="flex flex-col gap-1.5 p-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".stl,.zip,.xml,.3ox,.jpg,.jpeg,.png,.webp,.pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  onImportFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <Button
              size="xs"
              variant="default"
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload data-icon="inline-start" />
              {t(locale, 'importFiles')}
            </Button>

            <div className="flex flex-col gap-1">
              {cases.map((c) => {
                const active = c.id === activeCaseId;
                return (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-1 border px-1.5 py-1 text-[11px] ${
                      active
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'border-border bg-card hover:bg-muted'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCase(c.id)}
                      className="flex min-w-0 flex-1 flex-col text-left"
                    >
                      <span className="leading-snug font-semibold">{c.title}</span>
                      <span className="font-mono text-[9px] text-muted-foreground uppercase">
                        {c.metadata.vendor}
                        {c.synthetic ? ' · SYN' : ''}
                      </span>
                    </button>
                    {!c.synthetic && (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        onClick={() => onDeleteCase(c.id)}
                        aria-label={`Delete ${c.title}`}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>

            {cases.some((c) => !c.synthetic) && (
              <Button
                size="xs"
                variant="destructive"
                className="w-full"
                onClick={onClearLocalCases}
              >
                <Trash2 data-icon="inline-start" />
                {t(locale, 'clearLocal')}
              </Button>
            )}
          </div>
        </section>
      </div>
    </ScrollArea>
  );
};
