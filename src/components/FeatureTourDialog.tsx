import React from 'react';
import type { Locale } from '@/core/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Camera, Compass, Flame, GitCompareArrows, Wrench } from 'lucide-react';

export type TourScenarioId =
  | 'open_photo_occlusogram'
  | 'chewing_articulator'
  | 'model_diff_expansion'
  | 'edentulous_tooth_editor';

interface FeatureTourDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: Locale;
  onLaunchScenario: (scenario: TourScenarioId) => void;
}

export const FeatureTourDialog: React.FC<FeatureTourDialogProps> = ({
  open,
  onOpenChange,
  locale,
  onLaunchScenario,
}) => {
  const scenarios: Array<{
    id: TourScenarioId;
    tag: string;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'open_photo_occlusogram',
      tag: '5-PHOTO + OCC',
      title:
        locale === 'zh-TW'
          ? '張口五方照片 3D 貼圖 + 咬合熱力圖'
          : 'Open-Bite 5-View Photo Projection + Occlusogram',
      desc:
        locale === 'zh-TW'
          ? '稍微張開下顎並啟用五方位臨床照片 3D 投影與咬合接觸熱力圖疊加。'
          : 'Open the mandible slightly and inspect unobstructed 5-view clinical photo textures concurrently with live occlusal clearances.',
      icon: Camera,
    },
    {
      id: 'chewing_articulator',
      tag: '6-DOF TMJ',
      title:
        locale === 'zh-TW'
          ? '6-DOF 生理咀嚼循環與髁頭軌跡'
          : '6-DOF Physiological Chewing Cycle & TMJ Guides',
      desc:
        locale === 'zh-TW'
          ? '啟動後上方顳顎關節軸心驅動的動態咀嚼循環，觀察 3D 切端軌跡與左右平衡變化。'
          : 'Play a live anatomical chewing cycle around the posterior-superior TMJ hinge axis with 3D trajectory guides and real-time balance.',
      icon: Compass,
    },
    {
      id: 'model_diff_expansion',
      tag: 'MODEL DIFF',
      title:
        locale === 'zh-TW'
          ? '3D 擴弓治療偏差熱力圖與幽靈疊合'
          : '3D Arch Expansion Signed Deviation & Ghost Overlay',
      desc:
        locale === 'zh-TW'
          ? '比對治療前後牙弓擴張偏差，檢視 RMSD、容差內比例與有號色彩分布。'
          : 'Compare baseline vs simulated transverse arch expansion with signed deviation heatmap, wireframe ghost, and RMSD telemetry.',
      icon: GitCompareArrows,
    },
    {
      id: 'edentulous_tooth_editor',
      tag: '28-FDI EDIT',
      title:
        locale === 'zh-TW'
          ? '缺牙區辨識（#44）、牙齦癒合與齒庫排牙'
          : 'Edentulous Site (#44) Recognition & Prosthetic Editor',
      desc:
        locale === 'zh-TW'
          ? '切換至內建缺牙示範案例，體驗不誤切鄰牙的缺牙辨識、拔牙齒槽脊癒合與假牙穿齦輪廓排牙。'
          : 'Load the synthetic edentulous demo (#44 missing) to test anti-split tooth selection, healed alveolar ridges, and 3D library pontic placement.',
      icon: Wrench,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm font-bold">
            <Flame className="size-4 text-primary" />
            {locale === 'zh-TW'
              ? 'DentalCAD Pages 臨床情境導覽'
              : 'DentalCAD Pages — Interactive Clinical Scenarios'}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {locale === 'zh-TW'
              ? '一鍵跳轉至任一核心工作流程，全部於本地瀏覽器 100% Zero-PHI 即時運算。'
              : 'Jump directly into verified Zero-PHI clinical workflows running 100% locally in your browser.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1.5">
          {scenarios.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 border border-border bg-card p-2.5 hover:border-primary/60"
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center border border-border bg-muted">
                    <Icon className="size-4 text-primary" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="default" className="h-4 rounded-xs px-1 font-mono text-[9px]">
                        {s.tag}
                      </Badge>
                      <span className="text-xs font-bold">{s.title}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{s.desc}</p>
                  </div>
                </div>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    onLaunchScenario(s.id);
                    onOpenChange(false);
                  }}
                >
                  Run
                  <ArrowRight data-icon="inline-end" />
                </Button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};
