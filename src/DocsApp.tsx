import React, { useEffect, useState } from 'react';
import type { Locale, ThemeMode } from '@/core/types';
import {
  THEME_PRESET_LIST,
  applyThemePreset,
  type ThemePresetId,
} from '@/lib/themes';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Languages,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Terminal,
} from 'lucide-react';

interface SectionDef {
  id: string;
  titleEn: string;
  titleZh: string;
}

const SECTIONS: SectionDef[] = [
  { id: 'overview', titleEn: 'Overview & Zero-PHI', titleZh: '產品願景與 Zero-PHI' },
  { id: 'scanners', titleEn: 'Multi-Vendor Scanners', titleZh: '跨廠牌口掃相容' },
  { id: 'articulator', titleEn: '6-DOF Articulator & Occlusogram', titleZh: '6-DOF 咬合器與熱力圖' },
  { id: 'editor', titleEn: 'Model Diff & 28-FDI Editor', titleZh: '模型比對與 28-FDI 編修' },
  { id: 'themes', titleEn: 'Light/Dark & Pluggable Themes', titleZh: '亮暗與可插拔佈景系統' },
  { id: 'ecosystem', titleEn: 'CLI, Skills, MCP & Covpages', titleZh: 'CLI、Skills、MCP 與 Covpages' },
  { id: 'containers', titleEn: 'Dev Container & Docker Wrapper', titleZh: 'Dev Container 與 Docker 封裝' },
];

export const DocsApp: React.FC = () => {
  const [locale, setLocale] = useState<Locale>('en');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [preset, setPreset] = useState<ThemePresetId>('clinical-matrix');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    applyThemePreset(preset, theme);
  }, [preset, theme]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const isZh = locale === 'zh-TW';

  const CodeBlock = ({ id, code }: { id: string; code: string }) => (
    <div className="relative border border-border bg-muted/40">
      <Button
        size="icon-xs"
        variant="outline"
        className="absolute top-1.5 right-1.5"
        onClick={() => copyText(id, code)}
        aria-label="Copy command"
      >
        {copiedKey === id ? <Check className="text-emerald-600" /> : <Copy />}
      </Button>
      <pre className="overflow-x-auto p-3 pr-10 font-mono text-xs leading-relaxed text-foreground">
        {code}
      </pre>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Top 40px High-Density Command Bar */}
      <header className="sticky top-0 z-20 flex h-10 items-center justify-between gap-2 border-b border-border bg-card px-3">
        <div className="flex items-center gap-2">
          <span className="bg-primary px-2 py-0.5 font-mono text-xs font-black tracking-wider text-primary-foreground">
            DENTALCAD
          </span>
          <span className="flex items-center gap-1 text-xs font-bold">
            <BookOpen className="size-3.5 text-foreground/70" />
            {isZh ? '技術與臨床文件 (/docs)' : 'Documentation (/docs)'}
          </span>
          <Badge variant="outline" className="hidden rounded-xs font-mono text-[11px] sm:inline-flex">
            ZERO-PHI · STATIC
          </Badge>
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="xs"
            variant="default"
            render={<a href="../index.html" />}
            nativeButton={false}
          >
            <ArrowLeft data-icon="inline-start" />
            {isZh ? '開啟 3D 工作站' : 'Open Workstation'}
          </Button>
          <Button
            size="xs"
            variant="outline"
            className="hidden sm:inline-flex"
            render={<a href="../mcp.html" />}
            nativeButton={false}
          >
            MCP
          </Button>
          <Button
            size="xs"
            variant="outline"
            className="hidden sm:inline-flex"
            render={<a href="../covpages/index.html" />}
            nativeButton={false}
          >
            Covpages
          </Button>

          <Button
            size="xs"
            variant="outline"
            onClick={() => setLocale((l) => (l === 'en' ? 'zh-TW' : 'en'))}
            aria-label="Toggle documentation language"
          >
            <Languages data-icon="inline-start" />
            <span className="font-mono text-[11px]">{isZh ? 'EN' : '繁中'}</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button size="icon-xs" variant="outline" aria-label="Switch theme palette" />}
            >
              <Palette />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-[11px] uppercase">
                  {isZh ? '佈景主題' : 'Theme Palette'}
                </DropdownMenuLabel>
                {THEME_PRESET_LIST.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onClick={() => setPreset(p.id)}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 border border-border"
                        style={{ backgroundColor: p.swatchHex }}
                      />
                      {isZh ? p.nameZh : p.nameEn}
                    </span>
                    {preset === p.id && <Check className="size-3.5 text-primary" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            size="icon-xs"
            variant="outline"
            onClick={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
            aria-label="Toggle light or dark theme"
          >
            {theme === 'light' ? <Moon /> : <Sun />}
          </Button>
        </div>
      </header>

      {/* Read-Mode Two-Column Hairline Layout */}
      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[224px_1fr]">
        {/* Sticky Left Index Rail */}
        <aside className="hidden lg:block">
          <nav aria-label="Documentation sections" className="clinical-module sticky top-14 flex flex-col">
            <div className="clinical-module-header">
              <span>{isZh ? '文件目錄' : 'CONTENTS'}</span>
              <span className="font-mono text-[11px] text-muted-foreground">7</span>
            </div>
            <div className="flex flex-col divide-y divide-border">
              {SECTIONS.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="px-2.5 py-2 text-xs font-semibold text-foreground/80 transition-colors hover:bg-muted hover:text-primary"
                >
                  {isZh ? sec.titleZh : sec.titleEn}
                </a>
              ))}
            </div>
          </nav>
        </aside>

        {/* Main Reading Column */}
        <main className="flex flex-col gap-4">
          <section id="overview" className="clinical-module flex flex-col">
            <div className="clinical-module-header">
              <span>{isZh ? '產品願景與 ZERO-PHI 架構' : 'OVERVIEW & ZERO-PHI ARCHITECTURE'}</span>
              <Badge variant="default" className="h-4 rounded-xs px-1.5 font-mono text-[11px]">
                CLIENT-ONLY
              </Badge>
            </div>
            <div className="flex flex-col gap-3 p-4">
              <h1 className="text-xl font-extrabold tracking-tight">
                {isZh
                  ? 'DentalCAD Pages — 跨廠牌、零隱私外洩的純瀏覽器 3D 牙科 CAD 工作站'
                  : 'DentalCAD Pages — Vendor-Neutral, Zero-PHI 3D Dental CAD Workstation'}
              </h1>
              <p className="max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                {isZh
                  ? 'DentalCAD Pages 100% 運行於使用者瀏覽器端，無需安裝專有桌面軟體、無須上傳任何病患掃描資料。啟動即內建 28 顆合成校準雙顎與缺牙（#44）示範案例，同時支援直接拖曳真實口掃 STL / ZIP 進行動態咬合、熱力圖、模型比對與互動齒列編修。'
                  : 'DentalCAD Pages executes 100% locally in modern browsers with zero proprietary installs and zero server uploads. It boots directly into synthetic 28-tooth calibration and edentulous (#44) sandboxes while accepting real-world intraoral STL/ZIP bundles locally in browser memory and IndexedDB.'}
              </p>

              <Alert>
                <ShieldCheck className="size-4" />
                <AlertTitle className="text-xs font-bold">
                  {isZh ? '預設零隱私外洩（Zero-PHI by Construction）' : 'Zero-PHI by Construction'}
                </AlertTitle>
                <AlertDescription className="text-xs">
                  {isZh
                    ? '所有真實病患姓名、醫師、診所與處方 XML 敏感欄位皆預設遮罩；CI 建置管線亦自動執行 npm run audit:phi 確保發布產物零病患檔案。'
                    : 'All patient, clinician, clinic, and XML PHI fields are anonymized by default, and CI runs `npm run audit:phi` on every build to verify zero clinical scan files ship in `dist/`.'}
                </AlertDescription>
              </Alert>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <Button
                  size="xs"
                  variant="default"
                  render={<a href="../index.html?view=iso&occ=1&stroke=0.05&tab=articulator" />}
                  nativeButton={false}
                >
                  <ExternalLink data-icon="inline-start" />
                  {isZh ? '體驗即時咬合熱力圖' : 'Live Occlusogram'}
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  render={<a href="../index.html?view=iso&shade=photo&photo=1&stroke=0.28&tab=photos" />}
                  nativeButton={false}
                >
                  {isZh ? '五方照片 3D 貼圖' : '5-View Photo Projection'}
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  render={<a href="../index.html?view=upper&diff=1&tab=diff" />}
                  nativeButton={false}
                >
                  {isZh ? '3D 模型差異比對' : '3D Model Diff'}
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  render={<a href="../index.html?view=front&edit=1&stroke=0.28&tab=editor" />}
                  nativeButton={false}
                >
                  {isZh ? '28-FDI 牙齒編輯器' : '28-FDI Tooth Editor'}
                </Button>
              </div>
            </div>
          </section>

          <section id="scanners" className="clinical-module flex flex-col">
            <div className="clinical-module-header">
              <span>{isZh ? '跨廠牌口掃機格式相容' : 'MULTI-VENDOR SCANNER COMPATIBILITY'}</span>
              <span className="font-mono text-[11px] text-muted-foreground">STL / ZIP / XML / PHOTOS</span>
            </div>
            <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
              {[
                { name: 'iTero / OrthoCAD', desc: 'Auto-detects _u.stl / _l.stl, strips vendor logos, pairs 5 penta_* photos, and rigidly normalizes Z-up occlusion frames.' },
                { name: '3Shape TRIOS', desc: 'Parses UpperJawScan / LowerJawScan STL, .3ox / .xml prescriptions, and multi-ZIP bundles.' },
                { name: 'Medit & Shining 3D', desc: 'Supports maxilla_scan / aoralscan STL exports with automatic upper/lower centroid fallback.' },
                { name: 'Carestream & Generic STL', desc: 'Parses both Binary and ASCII STL files with 60fps fast-path rendering on 600K+ triangle clinical scans.' },
              ].map((s) => (
                <div key={s.name} className="border border-border bg-muted/30 p-3">
                  <div className="font-mono text-xs font-bold">{s.name}</div>
                  <p className="mt-1 text-xs text-muted-foreground">{s.desc}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="articulator" className="clinical-module flex flex-col">
            <div className="clinical-module-header">
              <span>{isZh ? '6-DOF 虛擬咬合器、熱力圖與牙弓指標' : '6-DOF ARTICULATOR, OCCLUSOGRAM & BIOMETRICS'}</span>
              <span className="font-mono text-[11px] text-muted-foreground">MM / MM² / DEG</span>
            </div>
            <div className="flex flex-col gap-2 p-4 text-xs leading-relaxed text-muted-foreground">
              <p>
                {isZh
                  ? '下顎運動以解剖學後上方 TMJ 髁頭軸（Y = +28 mm, Z = −78 mm）為旋轉基準並結合矢狀髁導角前下滑動，支援樞軸開合、前突、左右側方、咀嚼循環、平行分離與四軸複合模式，並即時驅動 Occlusogram 空間雜湊間隙著色與左右／前後平衡統計。'
                  : 'Mandibular kinematics pivot from an anatomical posterior-superior TMJ condylar hinge axis (Y = +28 mm, Z = -78 mm) with sagittal condylar slide across 7 modes (Hinge, Protrusion, Lateral Left/Right, Chewing, Parallel, Compound). Spatial-hashed Occlusogram clearances and L/R + Ant/Post balance update dynamically in real time.'}
              </p>
            </div>
          </section>

          <section id="editor" className="clinical-module flex flex-col">
            <div className="clinical-module-header">
              <span>{isZh ? '3D 模型差異比對與 28-FDI 互動編輯器' : '3D MODEL DIFF & INTERACTIVE 28-FDI EDITOR'}</span>
              <span className="font-mono text-[11px] text-muted-foreground">NON-DESTRUCTIVE CAD</span>
            </div>
            <div className="flex flex-col gap-2 p-4 text-xs leading-relaxed text-muted-foreground">
              <p>
                {isZh
                  ? '支援與其他本地案例、臨時 STL 或內建治療模擬（排齊／擴弓／磨耗）進行有號偏差比對（RMSD、MAD、容差內比例）。齒列編輯器可自動辨識 28 顆 FDI 牙位與既有缺牙區而不誤切鄰牙，拔牙或移位時生成平滑癒合齒槽脊，支援 6 型態假牙齒庫與穿齦輪廓調整，並匯出標準 Binary STL。'
                  : 'Compare baseline arches against saved cases, ad-hoc STLs, or built-in simulations (Alignment, Expansion, Wear) with RMSD and tolerance telemetry. The 28-FDI editor segments anatomical crowns, detects edentulous gaps without splitting neighboring teeth, generates smooth healed alveolar ridges on extraction/displacement, places 6-morphology prosthetics with clinical emergence profiles, and exports standard binary STL.'}
              </p>
            </div>
          </section>

          <section id="themes" className="clinical-module flex flex-col">
            <div className="clinical-module-header">
              <span>{isZh ? '亮暗佈景與可插拔主題架構' : 'LIGHT/DARK & PLUGGABLE THEME SYSTEM'}</span>
              <span className="font-mono text-[11px] text-muted-foreground">src/lib/themes.ts</span>
            </div>
            <div className="flex flex-col gap-2.5 p-4 text-xs">
              <p className="text-muted-foreground">
                {isZh
                  ? '所有色彩變數皆集中於 src/lib/themes.ts 之 THEME_PRESETS 註冊表，內建 4 組亮暗雙極性臨床佈景（Clinical Matrix、Specimen Cobalt、Surgical Teal、Ortho Graphite），點擊右上角調色盤或透過 ?palette=specimen-cobalt&theme=dark 即可即時切換與分享。'
                  : 'All visual tokens are driven by the declarative `THEME_PRESETS` registry in `src/lib/themes.ts` with 4 built-in Light/Dark palettes (Clinical Matrix, Specimen Cobalt, Surgical Teal, Ortho Graphite). Switch live in the header or share via `?palette=specimen-cobalt&theme=dark`.'}
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {THEME_PRESET_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreset(item.id)}
                    className={`flex items-center gap-2 border px-2 py-1.5 text-left text-xs font-semibold ${
                      preset === item.id ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card hover:bg-muted'
                    }`}
                  >
                    <span className="size-3 shrink-0 border border-border" style={{ backgroundColor: item.swatchHex }} />
                    <span className="truncate">{isZh ? item.nameZh : item.nameEn}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section id="ecosystem" className="clinical-module flex flex-col">
            <div className="clinical-module-header">
              <span className="flex items-center gap-1">
                <Terminal className="size-3 text-foreground/70" />
                {isZh ? 'CLI、AGENT SKILL、MCP PAGES 與 COVPAGES' : 'CLI, AGENT SKILL, MCP PAGES & COVPAGES'}
              </span>
            </div>
            <div className="flex flex-col gap-3 p-4">
              <CodeBlock
                id="cli"
                code={`# Run DentalCAD CLI locally\nnode bin/dentalcad.mjs info --json\nnode bin/dentalcad.mjs inspect ./local-scan.zip --json\nnode bin/dentalcad.mjs kinematics --mode hinge --stroke 0.35 --json\nnode bin/dentalcad.mjs audit-phi dist --json\n\n# Run complete 7-gate self-test (typecheck, unit/component, covpages, build, PHI, MCP, Playwright E2E)\nnpm run selftest\n\n# Register static MCP Pages endpoint with local ai-proxy\nnpx ai-proxy add https://yongjhih.github.io/dentalcad-pages2/mcp.html`}
              />
            </div>
          </section>

          <section id="containers" className="clinical-module flex flex-col">
            <div className="clinical-module-header">
              <span>{isZh ? '.DEVCONTAINER 與 DOCKER-WRAPPER' : '.DEVCONTAINER & DOCKER WRAPPER'}</span>
              <span className="font-mono text-[11px] text-muted-foreground">DOCKER / PODMAN</span>
            </div>
            <div className="flex flex-col gap-3 p-4">
              <CodeBlock
                id="docker"
                code={`# Zero-dependency Docker / Podman wrapper CLI\n./bin/dentalcad-docker.sh build\n./bin/dentalcad-docker.sh info --json\n./bin/dentalcad-docker.sh kinematics --mode protrusion --stroke 0.5 --json\n./bin/dentalcad-docker.sh audit-phi dist --json\n./bin/dentalcad-docker.sh serve dist --port 4173`}
              />
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
