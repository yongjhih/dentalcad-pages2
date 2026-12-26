import React, { useState } from 'react';
import type { CameraPreset, ClinicalPhoto, ClinicalViewAngle, Locale } from '@/core/types';
import { t } from '@/core/i18n';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Camera, Maximize2 } from 'lucide-react';

interface PentaPhotosPanelProps {
  photos: ClinicalPhoto[];
  photoProjection: boolean;
  locale: Locale;
  onPhotoProjectionChange: (v: boolean) => void;
  onSyncCamera: (preset: CameraPreset) => void;
}

const VIEW_ORDER: ClinicalViewAngle[] = ['front', 'upper', 'lower', 'right', 'left'];

export const PentaPhotosPanel: React.FC<PentaPhotosPanelProps> = ({
  photos,
  photoProjection,
  locale,
  onPhotoProjectionChange,
  onSyncCamera,
}) => {
  const [lightboxPhoto, setLightboxPhoto] = useState<ClinicalPhoto | null>(null);

  const labelForView = (v: ClinicalViewAngle) => {
    switch (v) {
      case 'front':
        return t(locale, 'camFront');
      case 'upper':
        return t(locale, 'camUpper');
      case 'lower':
        return t(locale, 'camLower');
      case 'right':
        return t(locale, 'camRight');
      case 'left':
        return t(locale, 'camLeft');
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <section className="clinical-module flex flex-col">
        <div className="clinical-module-header">
          <span className="flex items-center gap-1">
            <Camera className="size-3 text-foreground/70" />
            {t(locale, 'photoGallery')}
          </span>
          <Badge variant="secondary" className="h-4 rounded-xs px-1.5 font-mono text-[9px]">
            {photos.length} / 5
          </Badge>
        </div>

        <div className="flex flex-col gap-2 p-2">
          <Field orientation="horizontal" className="items-center justify-between border border-border bg-muted/40 px-2 py-1.5">
            <FieldLabel htmlFor="sw-photo-proj" className="text-[11px] font-semibold">
              {t(locale, 'photoProjection')}
            </FieldLabel>
            <Switch
              id="sw-photo-proj"
              checked={photoProjection}
              onCheckedChange={onPhotoProjectionChange}
            />
          </Field>

          <p className="text-[11px] text-muted-foreground">{t(locale, 'photoHint')}</p>

          {photos.length === 0 ? (
            <Empty className="border border-dashed border-border p-4">
              <EmptyHeader>
                <EmptyTitle className="text-xs">No clinical photos attached</EmptyTitle>
                <EmptyDescription className="text-[11px]">
                  Import a 5-view clinical photo set (front, upper, lower, right, left) to enable 3D orthographic projection.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {VIEW_ORDER.map((view) => {
                const photo = photos.find((p) => p.view === view);
                if (!photo) return null;
                return (
                  <div
                    key={photo.id}
                    className={`group relative flex flex-col overflow-hidden border border-border bg-card ${
                      view === 'front' ? 'col-span-2' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSyncCamera(view)}
                      className="relative aspect-[3/2] w-full overflow-hidden bg-muted"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={`${labelForView(view)} clinical intraoral photograph`}
                        className="size-full object-cover transition-transform duration-150 group-hover:scale-[1.03]"
                      />
                    </button>
                    <div className="flex items-center justify-between border-t border-border bg-muted/50 px-1.5 py-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => onSyncCamera(view)}
                        className="font-semibold uppercase hover:text-primary"
                      >
                        {labelForView(view)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(photo)}
                        className="inline-flex items-center gap-0.5 text-muted-foreground hover:text-foreground"
                        aria-label={`Open ${labelForView(view)} in lightbox`}
                      >
                        <Maximize2 className="size-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <Dialog open={lightboxPhoto !== null} onOpenChange={(open) => !open && setLightboxPhoto(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {lightboxPhoto ? `${labelForView(lightboxPhoto.view)} — ${lightboxPhoto.filename}` : ''}
            </DialogTitle>
            <DialogDescription>
              {lightboxPhoto?.synthetic
                ? 'Synthetic Zero-PHI calibration reference view'
                : 'Local browser-resident clinical intraoral photograph'}
            </DialogDescription>
          </DialogHeader>
          {lightboxPhoto && (
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.filename}
              className="w-full border border-border object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
