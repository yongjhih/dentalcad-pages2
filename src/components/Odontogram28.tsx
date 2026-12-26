import React from 'react';
import {
  FDI_LOWER_ORDER,
  FDI_UPPER_ORDER,
  getFdiSpec,
  isTransformNonIdentity,
  type ArchSegmentationResult,
  type Locale,
  type ToothEditState,
} from '@/core';
import { t } from '@/core/i18n';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface Odontogram28Props {
  upperSeg: ArchSegmentationResult | null;
  lowerSeg: ArchSegmentationResult | null;
  editState: ToothEditState;
  selectedFdi: number | null;
  locale: Locale;
  onSelectFdi: (fdi: number) => void;
}

export const Odontogram28: React.FC<Odontogram28Props> = ({
  upperSeg,
  lowerSeg,
  editState,
  selectedFdi,
  locale,
  onSelectFdi,
}) => {
  const deletedSet = new Set(editState.deletedFdis);
  const prostheticFdis = new Set(editState.prosthetics.map((p) => p.fdi));

  const renderRow = (fdis: readonly number[], seg: ArchSegmentationResult | null, label: string) => (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        <span>{label}</span>
        <span className="font-mono">R ← | → L</span>
      </div>
      <div className="grid grid-cols-14 gap-0.5">
        {fdis.map((fdi, index) => {
          const tooth = seg?.teeth[fdi];
          const isEdentulous = tooth ? tooth.edentulous : false;
          const isDeleted = deletedSet.has(fdi);
          const hasProsthetic = prostheticFdis.has(fdi);
          const isMoved = isTransformNonIdentity(editState.transforms[fdi]);
          const isSelected = selectedFdi === fdi;
          const spec = getFdiSpec(fdi);

          return (
            <button
              key={fdi}
              type="button"
              title={`#${fdi} ${locale === 'zh-TW' ? spec?.nameZh : spec?.nameEn}${
                isEdentulous ? ' (Edentulous)' : isDeleted ? ' (Extracted)' : ''
              }`}
              onClick={() => onSelectFdi(fdi)}
              className={cn(
                'relative flex h-6 items-center justify-center border font-mono text-[10px] font-semibold tabular-nums transition-colors',
                index === 6 && 'mr-0.5',
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : isDeleted
                    ? 'border-dashed border-destructive/60 bg-destructive/10 text-destructive line-through'
                    : isEdentulous
                      ? 'border-dashed border-border bg-muted text-muted-foreground'
                      : hasProsthetic
                        ? 'border-emerald-600/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : isMoved
                          ? 'border-amber-600/60 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'border-border bg-card text-foreground hover:border-foreground/50 hover:bg-muted',
              )}
            >
              {fdi}
              {(isMoved || hasProsthetic) && !isSelected && (
                <span
                  className={cn(
                    'absolute top-0.5 right-0.5 size-1 rounded-full',
                    hasProsthetic ? 'bg-emerald-600' : 'bg-amber-500',
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="clinical-module flex flex-col">
      <div className="clinical-module-header">
        <span>{t(locale, 'odontogram')}</span>
        <div className="flex items-center gap-1">
          {selectedFdi ? (
            <Badge variant="default" className="h-4 rounded-xs px-1.5 font-mono text-[10px]">
              #{selectedFdi}
            </Badge>
          ) : (
            <Badge variant="secondary" className="h-4 rounded-xs px-1.5 font-mono text-[10px]">
              28 FDI
            </Badge>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1.5 p-2">
        {renderRow(FDI_UPPER_ORDER, upperSeg, locale === 'zh-TW' ? '上顎 Q1 / Q2' : 'MAXILLA Q1 / Q2')}
        {renderRow(FDI_LOWER_ORDER, lowerSeg, locale === 'zh-TW' ? '下顎 Q4 / Q3' : 'MANDIBLE Q4 / Q3')}
      </div>
    </div>
  );
};
