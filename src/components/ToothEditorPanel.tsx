import React, { useState } from 'react';
import {
  createIdentityTransform,
  getFdiSpec,
  isTransformNonIdentity,
  type ArchSegmentationResult,
  type EmergenceProfileMode,
  type Locale,
  type ToothEditState,
  type ToothMorphology,
  type ToothTransform,
} from '@/core';
import { t } from '@/core/i18n';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Copy,
  ClipboardPaste,
  Download,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  Wrench,
} from 'lucide-react';

interface ToothEditorPanelProps {
  editMode: boolean;
  selectedFdi: number | null;
  upperSeg: ArchSegmentationResult | null;
  lowerSeg: ArchSegmentationResult | null;
  editState: ToothEditState;
  canUndo: boolean;
  canRedo: boolean;
  hasClipboard: boolean;
  locale: Locale;
  onEditModeChange: (v: boolean) => void;
  onUpdateTransform: (fdi: number, tf: ToothTransform) => void;
  onDeleteTooth: (fdi: number) => void;
  onRestoreTooth: (fdi: number) => void;
  onCopyTooth: (fdi: number) => void;
  onPasteTooth: (targetFdi: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onPlaceProsthetic: (
    fdi: number,
    opts: {
      morphology: ToothMorphology;
      emergenceProfile: EmergenceProfileMode;
      subgingivalDepthMm: number;
      gingivalAdaptation: number;
    },
  ) => void;
  onRemoveProsthetic: (fdi: number) => void;
  onExportStl: (arch: 'upper' | 'lower') => void;
}

const MORPHOLOGY_OPTIONS: Array<{ value: ToothMorphology; label: string }> = [
  { value: 'central_incisor', label: 'Central Incisor' },
  { value: 'lateral_incisor', label: 'Lateral Incisor' },
  { value: 'canine', label: 'Canine' },
  { value: 'premolar', label: 'Premolar' },
  { value: 'first_molar', label: 'First Molar' },
  { value: 'second_molar', label: 'Second Molar' },
];

const EMERGENCE_OPTIONS: Array<{ value: EmergenceProfileMode; label: string }> = [
  { value: 'anatomic', label: 'Anatomic Natural' },
  { value: 'ovate_pontic', label: 'Ovate Pontic' },
  { value: 'implant', label: 'Implant Collar' },
];

export const ToothEditorPanel: React.FC<ToothEditorPanelProps> = ({
  editMode,
  selectedFdi,
  upperSeg,
  lowerSeg,
  editState,
  canUndo,
  canRedo,
  hasClipboard,
  locale,
  onEditModeChange,
  onUpdateTransform,
  onDeleteTooth,
  onRestoreTooth,
  onCopyTooth,
  onPasteTooth,
  onUndo,
  onRedo,
  onPlaceProsthetic,
  onRemoveProsthetic,
  onExportStl,
}) => {
  const [libraryMorph, setLibraryMorph] = useState<ToothMorphology>('premolar');
  const [emergence, setEmergence] = useState<EmergenceProfileMode>('anatomic');
  const [subgingival, setSubgingival] = useState(1.2);
  const [adaptation, setAdaptation] = useState(0.75);

  const spec = selectedFdi ? getFdiSpec(selectedFdi) : undefined;
  const seg = spec?.arch === 'upper' ? upperSeg : spec?.arch === 'lower' ? lowerSeg : null;
  const segTooth = selectedFdi && seg ? seg.teeth[selectedFdi] : undefined;
  const isDeleted = selectedFdi ? editState.deletedFdis.includes(selectedFdi) : false;
  const prosthetic = selectedFdi
    ? editState.prosthetics.find((p) => p.fdi === selectedFdi)
    : undefined;
  const activeTf =
    (selectedFdi ? editState.transforms[selectedFdi] : undefined) ?? createIdentityTransform();
  const isMoved = isTransformNonIdentity(activeTf);

  const statusLabel = !selectedFdi
    ? ''
    : prosthetic
      ? t(locale, 'statusProsthetic')
      : isDeleted
        ? t(locale, 'statusDeleted')
        : segTooth?.edentulous
          ? t(locale, 'statusEdentulous')
          : isMoved
            ? t(locale, 'statusDisplaced')
            : t(locale, 'statusPresent');

  return (
    <div className="flex flex-col gap-1.5">
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            <Wrench className="size-3 text-foreground/70" />
            {t(locale, 'toothEditor')}
          </span>
          <Switch
            aria-label="Enable interactive tooth editor"
            checked={editMode}
            onCheckedChange={onEditModeChange}
          />
        </div>

        <div className="flex flex-col gap-2 p-2">
          {/* History & Clipboard Bar */}
          <div className="grid grid-cols-4 gap-1">
            <Button size="xs" variant="outline" disabled={!canUndo} onClick={onUndo}>
              <Undo2 data-icon="inline-start" />
              {t(locale, 'undo')}
            </Button>
            <Button size="xs" variant="outline" disabled={!canRedo} onClick={onRedo}>
              <Redo2 data-icon="inline-start" />
              {t(locale, 'redo')}
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={!selectedFdi}
              onClick={() => selectedFdi && onCopyTooth(selectedFdi)}
            >
              <Copy data-icon="inline-start" />
              {t(locale, 'copyTooth')}
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={!selectedFdi || !hasClipboard}
              onClick={() => selectedFdi && onPasteTooth(selectedFdi)}
            >
              <ClipboardPaste data-icon="inline-start" />
              {t(locale, 'pasteTooth')}
            </Button>
          </div>

          {/* Selected Tooth Inspector */}
          {!selectedFdi || !spec ? (
            <div className="border border-dashed border-border bg-muted/40 p-3 text-center text-[11px] text-muted-foreground">
              {t(locale, 'noToothSelected')}
            </div>
          ) : (
            <div className="flex flex-col gap-2 border border-border bg-muted/25 p-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="font-mono text-xs font-bold">
                    FDI #{selectedFdi} · {locale === 'zh-TW' ? spec.nameZh : spec.nameEn}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{statusLabel}</span>
                </div>
                <Badge
                  variant={isDeleted || segTooth?.edentulous ? 'destructive' : 'default'}
                  className="h-4 rounded-xs px-1.5 font-mono text-[9px]"
                >
                  {spec.arch.toUpperCase()}
                </Badge>
              </div>

              {/* Action buttons: Extract / Restore / Reset transform */}
              <div className="flex gap-1">
                {segTooth?.present && !isDeleted && (
                  <Button
                    size="xs"
                    variant="destructive"
                    className="flex-1"
                    onClick={() => onDeleteTooth(selectedFdi)}
                  >
                    <Trash2 data-icon="inline-start" />
                    {t(locale, 'extractTooth')}
                  </Button>
                )}
                {(isDeleted || isMoved) && (
                  <Button
                    size="xs"
                    variant="outline"
                    className="flex-1"
                    onClick={() => onRestoreTooth(selectedFdi)}
                  >
                    <RotateCcw data-icon="inline-start" />
                    {t(locale, 'restoreTooth')}
                  </Button>
                )}
                {prosthetic && (
                  <Button
                    size="xs"
                    variant="destructive"
                    className="flex-1"
                    onClick={() => onRemoveProsthetic(selectedFdi)}
                  >
                    <Trash2 data-icon="inline-start" />
                    Remove Prosthetic
                  </Button>
                )}
              </div>

              {/* Rigid 3D Transform Sliders (Translate mm + Rotate deg + Uniform Scale) */}
              {(!isDeleted && segTooth?.present) || prosthetic ? (
                <div className="flex flex-col gap-1.5 border-t border-border pt-2">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">
                    Translate (mm)
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['x', 'y', 'z'] as const).map((axis) => (
                      <div key={axis} className="flex flex-col gap-1 border border-border bg-card px-1.5 py-1">
                        <div className="flex justify-between font-mono text-[10px] tabular-nums">
                          <span className="font-bold uppercase">{axis}</span>
                          <span>{activeTf.translate[axis].toFixed(1)}</span>
                        </div>
                        <Slider
                          centered
                          value={activeTf.translate[axis]}
                          min={-8}
                          max={8}
                          step={0.2}
                          onValueChange={(v) =>
                            onUpdateTransform(selectedFdi, {
                              ...activeTf,
                              translate: {
                                ...activeTf.translate,
                                [axis]: typeof v === 'number' ? v : v[0],
                              },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <span className="pt-1 text-[10px] font-bold text-muted-foreground uppercase">
                    Rotate (°)
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['x', 'y', 'z'] as const).map((axis) => (
                      <div key={axis} className="flex flex-col gap-1 border border-border bg-card px-1.5 py-1">
                        <div className="flex justify-between font-mono text-[10px] tabular-nums">
                          <span className="font-bold uppercase">R{axis}</span>
                          <span>{activeTf.rotateDeg[axis].toFixed(0)}°</span>
                        </div>
                        <Slider
                          centered
                          value={activeTf.rotateDeg[axis]}
                          min={-30}
                          max={30}
                          step={1}
                          onValueChange={(v) =>
                            onUpdateTransform(selectedFdi, {
                              ...activeTf,
                              rotateDeg: {
                                ...activeTf.rotateDeg,
                                [axis]: typeof v === 'number' ? v : v[0],
                              },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col gap-1 border border-border bg-card px-1.5 py-1">
                    <div className="flex justify-between font-mono text-[10px] tabular-nums">
                      <span className="font-sans font-bold text-muted-foreground uppercase">
                        Uniform Scale
                      </span>
                      <span>{activeTf.scale.x.toFixed(2)}×</span>
                    </div>
                    <Slider
                      value={activeTf.scale.x}
                      min={0.7}
                      max={1.35}
                      step={0.02}
                      onValueChange={(v) => {
                        const s = typeof v === 'number' ? v : v[0];
                        onUpdateTransform(selectedFdi, {
                          ...activeTf,
                          scale: { x: s, y: s, z: s },
                        });
                      }}
                    />
                  </div>
                </div>
              ) : null}

              {/* 6-Morphology Prosthetic Library Placement */}
              <div className="flex flex-col gap-1.5 border-t border-border pt-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase">
                  3D Tooth Library &amp; Emergence Profile
                </span>
                <div className="grid grid-cols-2 gap-1">
                  <Select
                    items={MORPHOLOGY_OPTIONS}
                    value={libraryMorph}
                    onValueChange={(v) => v && setLibraryMorph(v as ToothMorphology)}
                  >
                    <SelectTrigger className="h-6 rounded-xs text-[10px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {MORPHOLOGY_OPTIONS.map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <Select
                    items={EMERGENCE_OPTIONS}
                    value={emergence}
                    onValueChange={(v) => v && setEmergence(v as EmergenceProfileMode)}
                  >
                    <SelectTrigger className="h-6 rounded-xs text-[10px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {EMERGENCE_OPTIONS.map((e) => (
                          <SelectItem key={e.value} value={e.value}>
                            {e.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex justify-between font-mono text-[9px] tabular-nums">
                      <span className="font-sans text-muted-foreground">{t(locale, 'subgingivalDepth')}</span>
                      <span>{subgingival.toFixed(1)}mm</span>
                    </div>
                    <Slider
                      value={subgingival}
                      min={0}
                      max={3}
                      step={0.1}
                      onValueChange={(v) => setSubgingival(typeof v === 'number' ? v : v[0])}
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex justify-between font-mono text-[9px] tabular-nums">
                      <span className="font-sans text-muted-foreground">{t(locale, 'gingivalAdapt')}</span>
                      <span>{Math.round(adaptation * 100)}%</span>
                    </div>
                    <Slider
                      value={adaptation}
                      min={0}
                      max={1}
                      step={0.05}
                      onValueChange={(v) => setAdaptation(typeof v === 'number' ? v : v[0])}
                    />
                  </div>
                </div>

                <Button
                  size="xs"
                  variant="default"
                  onClick={() =>
                    onPlaceProsthetic(selectedFdi, {
                      morphology: spec.morphology ?? libraryMorph,
                      emergenceProfile: emergence,
                      subgingivalDepthMm: subgingival,
                      gingivalAdaptation: adaptation,
                    })
                  }
                >
                  <Plus data-icon="inline-start" />
                  {t(locale, 'placeProsthetic')} (#{selectedFdi})
                </Button>
              </div>
            </div>
          )}

          {/* Export Edited Binary STL */}
          <div className="grid grid-cols-2 gap-1 pt-1">
            <Button size="xs" variant="outline" onClick={() => onExportStl('upper')}>
              <Download data-icon="inline-start" />
              {t(locale, 'exportUpperStl')}
            </Button>
            <Button size="xs" variant="outline" onClick={() => onExportStl('lower')}>
              <Download data-icon="inline-start" />
              {t(locale, 'exportLowerStl')}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
};
