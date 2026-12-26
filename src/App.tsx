import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ARTICULATOR_PARAMS,
  clearAllLocalCases,
  cloneToothEditState,
  computeArchBiometrics,
  computeMandibularTransform,
  computeModelDiff,
  computeOcclusogram,
  createClinicalDiffSimulationMesh,
  createEmptyToothEditState,
  createIdentityTransform,
  createProstheticToothForSlot,
  createSyntheticCalibrationCase,
  deleteLocalCase,
  exportEditedArchToStl,
  getFdiSpec,
  listLocalCases,
  loadActiveCaseId,
  loadPersistedViewerState,
  parseBrowserFiles,
  parseStl,
  parseViewerUrlState,
  persistViewerState,
  saveActiveCaseId,
  saveLocalCase,
  segmentArchTeeth,
  serializeViewerUrlState,
  type ArticulatorParams,
  type CaliperMeasurement,
  type CameraPreset,
  type DentalCase,
  type DiffDisplayMode,
  type DiffPresetId,
  type EmergenceProfileMode,
  type InspectorTab,
  type Locale,
  type RawMeshData,
  type ShadingMode,
  type ThemeMode,
  type ToothEditState,
  type ToothMorphology,
  type ToothTransform,
  type Vec3,
  createCaliperMeasurement,
} from '@/core';
import { t } from '@/core/i18n';
import { DentalViewport3D, type ClippingState } from '@/components/DentalViewport3D';
import { LeftToolRail } from '@/components/LeftToolRail';
import { Odontogram28 } from '@/components/Odontogram28';
import { CaseDossierPanel } from '@/components/CaseDossierPanel';
import { ArticulatorOcclusogramPanel } from '@/components/ArticulatorOcclusogramPanel';
import { PentaPhotosPanel } from '@/components/PentaPhotosPanel';
import { ModelDiffPanel, type DiffSourceKey } from '@/components/ModelDiffPanel';
import { ToothEditorPanel } from '@/components/ToothEditorPanel';
import { AskAiDrawer } from '@/components/AskAiDrawer';
import { FeatureTourDialog, type TourScenarioId } from '@/components/FeatureTourDialog';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  THEME_PRESET_LIST,
  applyThemePreset,
  isValidThemePreset,
  type ThemePresetId,
} from '@/lib/themes';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Bot,
  Check,
  Compass,
  ExternalLink,
  Languages,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Share2,
  ShieldCheck,
  Sun,
} from 'lucide-react';

function resolveInitialUrlState() {
  const persisted = loadPersistedViewerState();
  const fromUrl = typeof window !== 'undefined' ? parseViewerUrlState(window.location.search) : {};
  return { ...persisted, ...fromUrl };
}

export function App() {
  const initial = useMemo(() => resolveInitialUrlState(), []);

  // Synthetic Zero-PHI cases always available locally
  const defaultSyntheticCases = useMemo(
    () => [
      createSyntheticCalibrationCase({
        id: 'synthetic-calibration-01',
        title: 'Class I Calibration',
      }),
      createSyntheticCalibrationCase({
        id: 'synthetic-edentulous-44',
        title: 'Edentulous (#44) Demo',
        missingFdis: [44],
      }),
    ],
    [],
  );

  const [cases, setCases] = useState<DentalCase[]>(defaultSyntheticCases);
  const [activeCaseId, setActiveCaseId] = useState<string>(defaultSyntheticCases[0].id);

  // Workstation preferences
  const [locale, setLocale] = useState<Locale>(initial.lang ?? 'en');
  const [theme, setTheme] = useState<ThemeMode>(initial.theme ?? 'light');
  const [themePreset, setThemePreset] = useState<ThemePresetId>(
    isValidThemePreset(initial.palette) ? initial.palette : 'clinical-matrix',
  );
  const [activeTab, setActiveTab] = useState<InspectorTab>(initial.tab ?? 'articulator');
  const [phiMaskEnabled, setPhiMaskEnabled] = useState(true);
  const [leftRailOpen, setLeftRailOpen] = useState(true);
  const [inspectorWidth, setInspectorWidth] = useState(416);
  const [mobileView, setMobileView] = useState<'viewport' | 'tools' | 'inspector'>('viewport');
  const [tourOpen, setTourOpen] = useState(false);
  const [askAiOpen, setAskAiOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // 3D Viewport state
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(initial.view ?? 'front');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [shadingMode, setShadingMode] = useState<ShadingMode>(initial.shade ?? 'enamel');
  const [photoProjection, setPhotoProjection] = useState<boolean>(initial.photo ?? false);
  const [showUpper, setShowUpper] = useState(true);
  const [showLower, setShowLower] = useState(true);
  const [archTint, setArchTint] = useState(false);
  const [wireOverlay, setWireOverlay] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [lightIntensity, setLightIntensity] = useState(1.05);
  const [clipping, setClipping] = useState<ClippingState>({
    enabled: false,
    x: 1,
    y: 1,
    z: 1,
  });

  // 6-DOF Virtual Articulator + Occlusogram
  const [articulator, setArticulator] = useState<ArticulatorParams>({
    ...DEFAULT_ARTICULATOR_PARAMS,
    mode: initial.mode ?? 'hinge',
    stroke: initial.stroke ?? 0,
  });
  const [occlusogramEnabled, setOcclusogramEnabled] = useState<boolean>(initial.occ ?? false);
  const [occlusogramRangeMm, setOcclusogramRangeMm] = useState(2.0);

  // 3D Digital Caliper
  const [caliperActive, setCaliperActive] = useState(false);
  const [pendingCaliperStart, setPendingCaliperStart] = useState<Vec3 | null>(null);
  const [calipers, setCalipers] = useState<CaliperMeasurement[]>([]);

  // 3D Model Diff
  const [diffEnabled, setDiffEnabled] = useState<boolean>(initial.diff ?? false);
  const [diffSourceKey, setDiffSourceKey] = useState<DiffSourceKey>('preset:expansion');
  const [diffMode, setDiffMode] = useState<DiffDisplayMode>('both');
  const [diffAutoAlign, setDiffAutoAlign] = useState(true);
  const [diffToleranceMm, setDiffToleranceMm] = useState(0.2);
  const [diffScaleMaxMm, setDiffScaleMaxMm] = useState(2.0);
  const [diffGhostOpacity, setDiffGhostOpacity] = useState(0.38);
  const [diffManualOffset, setDiffManualOffset] = useState<Vec3>({ x: 0, y: 0, z: 0 });
  const [adhocCompareMesh, setAdhocCompareMesh] = useState<{ label: string; mesh: RawMeshData } | null>(null);

  // Interactive 28-FDI Tooth Editor + Undo/Redo + Clipboard
  const [editMode, setEditMode] = useState<boolean>(initial.edit ?? false);
  const [selectedFdi, setSelectedFdi] = useState<number | null>(11);
  const [editState, setEditState] = useState<ToothEditState>(createEmptyToothEditState);
  const [undoStack, setUndoStack] = useState<ToothEditState[]>([]);
  const [redoStack, setRedoStack] = useState<ToothEditState[]>([]);
  const [clipboardTransform, setClipboardTransform] = useState<{
    fdi: number;
    transform: ToothTransform;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  // Apply pluggable theme preset + light/dark polarity on documentElement
  useEffect(() => {
    applyThemePreset(themePreset, theme);
  }, [themePreset, theme]);

  // Hydrate locally persisted cases from IndexedDB on boot
  useEffect(() => {
    let active = true;
    listLocalCases()
      .then((stored) => {
        if (!active || stored.length === 0) return;
        setCases((prev) => {
          const ids = new Set(prev.map((c) => c.id));
          const merged = [...prev];
          for (const item of stored) {
            if (!ids.has(item.id)) merged.push(item);
          }
          return merged;
        });
        const savedId = loadActiveCaseId();
        if (savedId && stored.some((c) => c.id === savedId)) {
          setActiveCaseId(savedId);
        }
      })
      .catch(() => {
        // Ignore IndexedDB errors in restricted contexts
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist viewer URL state smoothly
  useEffect(() => {
    persistViewerState({
      view: cameraPreset,
      shade: shadingMode,
      photo: photoProjection,
      mode: articulator.mode,
      stroke: articulator.stroke,
      occ: occlusogramEnabled,
      diff: diffEnabled,
      edit: editMode,
      tab: activeTab,
      theme,
      palette: themePreset,
      lang: locale,
    });
  }, [
    cameraPreset,
    shadingMode,
    photoProjection,
    articulator.mode,
    articulator.stroke,
    occlusogramEnabled,
    diffEnabled,
    editMode,
    activeTab,
    theme,
    themePreset,
    locale,
  ]);

  // Articulator playback timer
  useEffect(() => {
    if (!articulator.playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setArticulator((prev) => {
        if (!prev.playing) return prev;
        const nextStroke = (prev.stroke + dt * 0.28 * prev.speed) % 1;
        return { ...prev, stroke: nextStroke };
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [articulator.playing, articulator.speed]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === activeCaseId) ?? cases[0],
    [cases, activeCaseId],
  );

  // Segmentation & Biometrics memoized per case
  const upperSeg = useMemo(
    () => (activeCase.upperMesh ? segmentArchTeeth(activeCase.upperMesh, 'upper') : null),
    [activeCase.upperMesh],
  );
  const lowerSeg = useMemo(
    () => (activeCase.lowerMesh ? segmentArchTeeth(activeCase.lowerMesh, 'lower') : null),
    [activeCase.lowerMesh],
  );
  const biometrics = useMemo(
    () => computeArchBiometrics(activeCase.upperMesh, activeCase.lowerMesh),
    [activeCase.upperMesh, activeCase.lowerMesh],
  );

  // Live Occlusogram computation (recomputes whenever pose changes while enabled)
  const mandibularTransform = useMemo(
    () => computeMandibularTransform(articulator),
    [articulator],
  );
  const occlusogram = useMemo(() => {
    if (!occlusogramEnabled) return null;
    return computeOcclusogram(
      activeCase.upperMesh,
      activeCase.lowerMesh,
      mandibularTransform.matrix,
      occlusogramRangeMm,
    );
  }, [
    occlusogramEnabled,
    activeCase.upperMesh,
    activeCase.lowerMesh,
    mandibularTransform.matrix,
    occlusogramRangeMm,
  ]);

  // 3D Model Diff computation
  const diffCompareMesh = useMemo<RawMeshData | null>(() => {
    if (!diffEnabled || !activeCase.upperMesh) return null;
    if (diffSourceKey === 'adhoc' && adhocCompareMesh) {
      return adhocCompareMesh.mesh;
    }
    if (diffSourceKey.startsWith('case:')) {
      const cid = diffSourceKey.slice(5);
      const found = cases.find((c) => c.id === cid);
      return found?.upperMesh ?? null;
    }
    const preset = (diffSourceKey.replace('preset:', '') || 'expansion') as DiffPresetId;
    return createClinicalDiffSimulationMesh(activeCase.upperMesh, preset);
  }, [diffEnabled, activeCase.upperMesh, diffSourceKey, adhocCompareMesh, cases]);

  const diffResult = useMemo(() => {
    if (!diffEnabled || !activeCase.upperMesh || !diffCompareMesh) return null;
    return computeModelDiff(activeCase.upperMesh, diffCompareMesh, {
      autoAlign: diffAutoAlign,
      manualOffset: diffManualOffset,
      toleranceMm: diffToleranceMm,
      scaleMaxMm: diffScaleMaxMm,
    });
  }, [
    diffEnabled,
    activeCase.upperMesh,
    diffCompareMesh,
    diffAutoAlign,
    diffManualOffset,
    diffToleranceMm,
    diffScaleMaxMm,
  ]);

  // Tooth edit state mutations with Undo/Redo
  const commitEdit = useCallback((updater: (prev: ToothEditState) => ToothEditState) => {
    setEditState((prev) => {
      setUndoStack((u) => [...u.slice(-29), cloneToothEditState(prev)]);
      setRedoStack([]);
      return updater(cloneToothEditState(prev));
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setEditState((cur) => {
        setRedoStack((r) => [...r, cloneToothEditState(cur)]);
        return last;
      });
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setEditState((cur) => {
        setUndoStack((u) => [...u, cloneToothEditState(cur)]);
        return next;
      });
      return prev.slice(0, -1);
    });
  }, []);

  const handleDeleteTooth = useCallback(
    (fdi: number) => {
      setEditMode(true);
      commitEdit((draft) => {
        if (!draft.deletedFdis.includes(fdi)) draft.deletedFdis.push(fdi);
        return draft;
      });
    },
    [commitEdit],
  );

  const handleRestoreTooth = useCallback(
    (fdi: number) => {
      commitEdit((draft) => {
        draft.deletedFdis = draft.deletedFdis.filter((id) => id !== fdi);
        delete draft.transforms[fdi];
        return draft;
      });
    },
    [commitEdit],
  );

  const handleCopyTooth = useCallback(
    (fdi: number) => {
      const tf = editState.transforms[fdi] ?? createIdentityTransform();
      setClipboardTransform({ fdi, transform: JSON.parse(JSON.stringify(tf)) });
      showToast(`Copied FDI #${fdi} transform`);
    },
    [editState.transforms, showToast],
  );

  const handlePasteTooth = useCallback(
    (targetFdi: number) => {
      if (!clipboardTransform) return;
      setEditMode(true);
      commitEdit((draft) => {
        draft.transforms[targetFdi] = JSON.parse(JSON.stringify(clipboardTransform.transform));
        return draft;
      });
      showToast(`Pasted transform onto FDI #${targetFdi}`);
    },
    [clipboardTransform, commitEdit, showToast],
  );

  const handlePlaceProsthetic = useCallback(
    (
      fdi: number,
      opts: {
        morphology: ToothMorphology;
        emergenceProfile: EmergenceProfileMode;
        subgingivalDepthMm: number;
        gingivalAdaptation: number;
      },
    ) => {
      const spec = getFdiSpec(fdi);
      const seg = spec?.arch === 'upper' ? upperSeg : lowerSeg;
      if (!seg) return;
      setEditMode(true);
      commitEdit((draft) => {
        draft.prosthetics = draft.prosthetics.filter((p) => p.fdi !== fdi);
        draft.prosthetics.push(createProstheticToothForSlot(fdi, seg, opts));
        return draft;
      });
      showToast(`Placed ${opts.morphology} prosthetic at #${fdi}`);
    },
    [upperSeg, lowerSeg, commitEdit, showToast],
  );

  const handleRemoveProsthetic = useCallback(
    (fdi: number) => {
      commitEdit((draft) => {
        draft.prosthetics = draft.prosthetics.filter((p) => p.fdi !== fdi);
        return draft;
      });
    },
    [commitEdit],
  );

  const handleExportStl = useCallback(
    (arch: 'upper' | 'lower') => {
      const mesh = arch === 'upper' ? activeCase.upperMesh : activeCase.lowerMesh;
      const seg = arch === 'upper' ? upperSeg : lowerSeg;
      if (!mesh || !seg) return;
      const buffer = exportEditedArchToStl(mesh, seg, editState);
      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dentalcad-${activeCase.id}-${arch}-edited.stl`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${arch} edited binary STL`);
    },
    [activeCase, upperSeg, lowerSeg, editState, showToast],
  );

  // Keyboard shortcuts for interactive 28-FDI tooth editor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (mod && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'c' && selectedFdi) {
        e.preventDefault();
        handleCopyTooth(selectedFdi);
      } else if (mod && e.key.toLowerCase() === 'v' && selectedFdi) {
        e.preventDefault();
        handlePasteTooth(selectedFdi);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && editMode && selectedFdi) {
        e.preventDefault();
        handleDeleteTooth(selectedFdi);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editMode, selectedFdi, handleUndo, handleRedo, handleCopyTooth, handlePasteTooth, handleDeleteTooth]);

  // WebMCP BroadcastChannel bridge so mcp.html can live-control this workstation
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('dentalcad-mcp');
    channel.onmessage = (event) => {
      const msg = event.data as { type?: string; payload?: Record<string, unknown> };
      if (!msg?.type) return;
      if (msg.type === 'control_viewer' && msg.payload) {
        const p = msg.payload;
        if (typeof p.camera === 'string') {
          setCameraPreset(p.camera as CameraPreset);
          setCameraNonce((n) => n + 1);
        }
        if (typeof p.shade === 'string') setShadingMode(p.shade as ShadingMode);
        if (typeof p.photoProjection === 'boolean') setPhotoProjection(p.photoProjection);
        if (typeof p.occlusogram === 'boolean') setOcclusogramEnabled(p.occlusogram);
        if (typeof p.stroke === 'number') {
          setArticulator((prev) => ({
            ...prev,
            stroke: Math.max(0, Math.min(1, p.stroke as number)),
          }));
        }
        if (typeof p.mode === 'string') {
          setArticulator((prev) => ({ ...prev, mode: p.mode as ArticulatorParams['mode'] }));
        }
        if (typeof p.selectedFdi === 'number') setSelectedFdi(p.selectedFdi);
        if (typeof p.tab === 'string') setActiveTab(p.tab as InspectorTab);
        channel.postMessage({ type: 'viewer_ack', ok: true, activeCaseId });
      } else if (msg.type === 'query_state') {
        channel.postMessage({
          type: 'state_snapshot',
          activeCaseId,
          caseTitle: activeCase.title,
          biometrics,
          occlusogramStats: occlusogram?.stats ?? null,
          cameraPreset,
          articulator,
        });
      }
    };
    return () => channel.close();
  }, [activeCaseId, activeCase.title, biometrics, occlusogram?.stats, cameraPreset, articulator]);

  // Local file & multi-ZIP ingestion
  const handleImportFiles = useCallback(
    async (fileList: FileList) => {
      try {
        const imported = await parseBrowserFiles(fileList);
        if (imported.length === 0) {
          showToast('No valid STL dental meshes found in dropped files');
          return;
        }
        for (const c of imported) {
          await saveLocalCase(c);
        }
        setCases((prev) => [...prev, ...imported]);
        setActiveCaseId(imported[0].id);
        saveActiveCaseId(imported[0].id);
        setEditState(createEmptyToothEditState());
        showToast(`Imported ${imported.length} case(s) locally — Zero-PHI`);
      } catch (err) {
        showToast(`Import error: ${err instanceof Error ? err.message : 'Unknown'}`);
      }
    },
    [showToast],
  );

  // Caliper surface click picking
  const handlePickCaliperPoint = useCallback(
    (pt: Vec3) => {
      if (!pendingCaliperStart) {
        setPendingCaliperStart(pt);
        showToast('Start point set — click second point on 3D arch');
      } else {
        const m = createCaliperMeasurement(pendingCaliperStart, pt);
        setCalipers((prev) => [...prev, m]);
        setPendingCaliperStart(null);
        showToast(`Measured ${m.distanceMm.toFixed(2)} mm`);
      }
    },
    [pendingCaliperStart, showToast],
  );

  // Feature Tour Scenarios
  const handleLaunchScenario = useCallback((scenario: TourScenarioId) => {
    if (scenario === 'open_photo_occlusogram') {
      setActiveCaseId('synthetic-calibration-01');
      setPhotoProjection(true);
      setShadingMode('photo');
      setOcclusogramEnabled(true);
      setDiffEnabled(false);
      setArticulator((prev) => ({ ...prev, mode: 'hinge', stroke: 0.22, playing: false }));
      setCameraPreset('iso');
      setCameraNonce((n) => n + 1);
      setActiveTab('photos');
    } else if (scenario === 'chewing_articulator') {
      setActiveCaseId('synthetic-calibration-01');
      setPhotoProjection(false);
      setShadingMode('enamel');
      setOcclusogramEnabled(true);
      setDiffEnabled(false);
      setArticulator((prev) => ({ ...prev, mode: 'chewing', showGuides: true, playing: true }));
      setCameraPreset('front');
      setCameraNonce((n) => n + 1);
      setActiveTab('articulator');
    } else if (scenario === 'model_diff_expansion') {
      setActiveCaseId('synthetic-calibration-01');
      setPhotoProjection(false);
      setOcclusogramEnabled(false);
      setDiffEnabled(true);
      setDiffSourceKey('preset:expansion');
      setDiffMode('both');
      setCameraPreset('upper');
      setCameraNonce((n) => n + 1);
      setActiveTab('diff');
    } else if (scenario === 'edentulous_tooth_editor') {
      setActiveCaseId('synthetic-edentulous-44');
      setPhotoProjection(true);
      setShadingMode('photo');
      setOcclusogramEnabled(false);
      setDiffEnabled(false);
      setEditMode(true);
      setSelectedFdi(44);
      setArticulator((prev) => ({ ...prev, mode: 'hinge', stroke: 0.34, playing: false }));
      setCameraPreset('iso');
      setCameraNonce((n) => n + 1);
      setActiveTab('editor');
    }
  }, []);

  // Resizable right inspector splitter drag
  const startResizeInspector = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = inspectorWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(320, Math.min(580, startW + (startX - ev.clientX)));
      setInspectorWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleShareUrl = async () => {
    const qs = serializeViewerUrlState({
      view: cameraPreset,
      shade: shadingMode,
      photo: photoProjection,
      mode: articulator.mode,
      stroke: articulator.stroke,
      occ: occlusogramEnabled,
      diff: diffEnabled,
      edit: editMode,
      tab: activeTab,
      theme,
      palette: themePreset,
      lang: locale,
    });
    const fullUrl = `${window.location.origin}${window.location.pathname}${qs}`;
    window.history.replaceState(null, '', qs || window.location.pathname);
    try {
      await navigator.clipboard.writeText(fullUrl);
      showToast(t(locale, 'copiedUrl'));
    } catch {
      showToast(fullUrl);
    }
  };

  return (
    <TooltipProvider>
      <div className="flex h-dvh w-screen flex-col overflow-hidden bg-background text-foreground">
        {/* Top 40px High-Density Clinical Command Header */}
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-2">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              size="icon-xs"
              variant="outline"
              className="hidden lg:inline-flex"
              onClick={() => setLeftRailOpen((v) => !v)}
              aria-label="Toggle left tool rail"
            >
              {leftRailOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
            </Button>

            <div className="flex items-center gap-1.5">
              <span className="bg-primary px-2 py-0.5 font-mono text-xs font-black tracking-wider text-primary-foreground">
                {t(locale, 'appName')}
              </span>
              <h1 className="hidden text-xs font-bold tracking-tight sm:inline">
                {activeCase.title}
              </h1>
            </div>

            <Badge
              variant="outline"
              className="hidden h-5 gap-1 rounded-xs border-emerald-600/40 bg-emerald-500/10 px-1.5 font-mono text-[10px] text-emerald-700 md:inline-flex dark:text-emerald-300"
            >
              <ShieldCheck className="size-3" />
              {phiMaskEnabled ? t(locale, 'zeroPhiActive') : t(locale, 'zeroPhiOff')}
            </Badge>

            {activeCase.synthetic && (
              <Badge variant="secondary" className="hidden h-5 rounded-xs px-1.5 font-mono text-[10px] xl:inline-flex">
                {t(locale, 'syntheticTag')}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1">
            {statusBanner && (
              <span className="hidden border border-primary/40 bg-accent px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-foreground md:inline">
                {statusBanner}
              </span>
            )}

            <Button size="xs" variant="outline" onClick={() => setTourOpen(true)}>
              <Compass data-icon="inline-start" />
              <span className="hidden sm:inline">{t(locale, 'tour')}</span>
            </Button>

            <Button
              size="xs"
              variant="outline"
              className="hidden md:inline-flex"
              render={<a href="./docs/" target="_blank" rel="noreferrer" />}
              nativeButton={false}
            >
              <ExternalLink data-icon="inline-start" />
              Docs
            </Button>

            <Button
              size="xs"
              variant="outline"
              className="hidden lg:inline-flex"
              render={<a href="./showcase.html" target="_blank" rel="noreferrer" />}
              nativeButton={false}
            >
              <ExternalLink data-icon="inline-start" />
              {t(locale, 'showcase')}
            </Button>

            <Button size="xs" variant="outline" onClick={handleShareUrl} title={t(locale, 'shareLink')}>
              <Share2 data-icon="inline-start" />
              <span className="hidden lg:inline">{t(locale, 'shareLink')}</span>
            </Button>

            <Button size="xs" variant="default" onClick={() => setAskAiOpen(true)}>
              <Bot data-icon="inline-start" />
              <span className="hidden sm:inline">{t(locale, 'askAi')}</span>
            </Button>

            <Button
              size="xs"
              variant="outline"
              className="hidden sm:inline-flex"
              render={<a href="./mcp.html" target="_blank" rel="noreferrer" />}
              nativeButton={false}
            >
              MCP
            </Button>

            <Button
              size="xs"
              variant="outline"
              onClick={() => setLocale((l) => (l === 'en' ? 'zh-TW' : 'en'))}
              aria-label="Toggle language"
            >
              <Languages data-icon="inline-start" />
              <span className="font-mono text-[10px]">{locale === 'en' ? '繁中' : 'EN'}</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button size="icon-xs" variant="outline" aria-label="Switch theme palette" />}
              >
                <Palette />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-[10px] uppercase">
                    {locale === 'zh-TW' ? '佈景主題' : 'Theme Palette'}
                  </DropdownMenuLabel>
                  {THEME_PRESET_LIST.map((preset) => (
                    <DropdownMenuItem
                      key={preset.id}
                      onClick={() => setThemePreset(preset.id)}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="size-2.5 shrink-0 border border-border"
                          style={{ backgroundColor: preset.swatchHex }}
                        />
                        {locale === 'zh-TW' ? preset.nameZh : preset.nameEn}
                      </span>
                      {themePreset === preset.id && <Check className="size-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              size="icon-xs"
              variant="outline"
              onClick={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle dark or light clinical theme"
            >
              {theme === 'light' ? <Moon /> : <Sun />}
            </Button>
          </div>
        </header>

        {/* Main 3-Column High-Density Desktop Workstation / Mobile Switcher */}
        <main className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Clinical Tool Rail (Desktop collapsible / Mobile tab) */}
          <aside
            className={`${
              mobileView === 'tools' ? 'flex w-full' : 'hidden'
            } shrink-0 flex-col lg:flex ${leftRailOpen ? 'lg:w-56' : 'lg:hidden'}`}
          >
            <LeftToolRail
              locale={locale}
              shadingMode={shadingMode}
              showUpper={showUpper}
              showLower={showLower}
              archTint={archTint}
              wireOverlay={wireOverlay}
              autoRotate={autoRotate}
              lightIntensity={lightIntensity}
              clipping={clipping}
              caliperActive={caliperActive}
              calipers={calipers}
              cases={cases}
              activeCaseId={activeCase.id}
              onShadingModeChange={(mode) => {
                setShadingMode(mode);
                setPhotoProjection(mode === 'photo');
              }}
              onShowUpperChange={setShowUpper}
              onShowLowerChange={setShowLower}
              onArchTintChange={setArchTint}
              onWireOverlayChange={setWireOverlay}
              onAutoRotateChange={setAutoRotate}
              onLightIntensityChange={setLightIntensity}
              onClippingChange={setClipping}
              onToggleCaliper={(v) => {
                setCaliperActive(v);
                setPendingCaliperStart(null);
              }}
              onClearCalipers={() => {
                setCalipers([]);
                setPendingCaliperStart(null);
              }}
              onSelectCase={(id) => {
                setActiveCaseId(id);
                saveActiveCaseId(id);
                setEditState(createEmptyToothEditState());
                setUndoStack([]);
                setRedoStack([]);
              }}
              onDeleteCase={async (id) => {
                await deleteLocalCase(id);
                setCases((prev) => prev.filter((c) => c.id !== id));
                if (activeCaseId === id) setActiveCaseId(defaultSyntheticCases[0].id);
              }}
              onClearLocalCases={async () => {
                await clearAllLocalCases();
                setCases(defaultSyntheticCases);
                setActiveCaseId(defaultSyntheticCases[0].id);
                showToast('Cleared all local browser cases');
              }}
              onImportFiles={handleImportFiles}
            />
          </aside>

          {/* Center Dominant 3D Clinical Viewport */}
          <section
            className={`${
              mobileView === 'viewport' ? 'flex' : 'hidden'
            } min-w-0 flex-1 flex-col lg:flex`}
          >
            <DentalViewport3D
              upperMesh={activeCase.upperMesh}
              lowerMesh={activeCase.lowerMesh}
              upperSeg={upperSeg}
              lowerSeg={lowerSeg}
              photos={activeCase.photos}
              cameraPreset={cameraPreset}
              cameraNonce={cameraNonce}
              shadingMode={shadingMode}
              photoProjection={photoProjection}
              showUpper={showUpper}
              showLower={showLower}
              archTint={archTint}
              wireOverlay={wireOverlay}
              autoRotate={autoRotate}
              lightIntensity={lightIntensity}
              clipping={clipping}
              articulator={articulator}
              occlusogramEnabled={occlusogramEnabled}
              occlusogram={occlusogram}
              diffEnabled={diffEnabled}
              diffMode={diffMode}
              diffGhostOpacity={diffGhostOpacity}
              diffResult={diffResult}
              diffCompareMesh={diffCompareMesh}
              diffManualOffset={diffManualOffset}
              editMode={editMode}
              editState={editState}
              selectedFdi={selectedFdi}
              caliperActive={caliperActive}
              calipers={calipers}
              theme={theme}
              locale={locale}
              onSelectFdi={(fdi) => setSelectedFdi(fdi)}
              onPickCaliperPoint={handlePickCaliperPoint}
              onQuickOpenChange={(val) =>
                setArticulator((prev) =>
                  prev.mode === 'compound'
                    ? { ...prev, compoundOpen: val, playing: false }
                    : { ...prev, stroke: val, playing: false },
                )
              }
              onJoystickChange={(lateral, protrusion) => {
                if (Math.abs(lateral) < 0.02 && protrusion < 0.02) {
                  setArticulator((prev) => ({
                    ...prev,
                    compoundLateral: 0,
                    compoundProtrusion: 0,
                  }));
                  return;
                }
                setArticulator((prev) => ({
                  ...prev,
                  mode: 'compound',
                  playing: false,
                  compoundLateral: lateral,
                  compoundProtrusion: protrusion,
                }));
              }}
              onDropFiles={handleImportFiles}
              onSelectCameraPreset={(preset) => {
                setCameraPreset(preset);
                setCameraNonce((n) => n + 1);
              }}
            />
          </section>

          {/* Desktop Resizable Splitter */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize diagnostic inspector panel"
            onPointerDown={startResizeInspector}
            className="hidden w-1 shrink-0 cursor-col-resize bg-border transition-colors hover:bg-primary lg:block"
          />

          {/* Right High-Density Clinical Matrix Inspector */}
          <aside
            style={{ width: undefined }}
            className={`${
              mobileView === 'inspector' ? 'flex w-full' : 'hidden'
            } min-h-0 shrink-0 flex-col border-l border-border bg-background lg:flex`}
          >
            <div
              className="flex h-full min-h-0 flex-col"
              style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? inspectorWidth : '100%' }}
            >
              {/* Pinned 28-FDI Interactive Odontogram */}
              <div className="shrink-0 p-1.5 pb-0">
                <Odontogram28
                  upperSeg={upperSeg}
                  lowerSeg={lowerSeg}
                  editState={editState}
                  selectedFdi={selectedFdi}
                  locale={locale}
                  onSelectFdi={(fdi) => setSelectedFdi(fdi)}
                />
              </div>

              {/* 5-Tab Clinical Inspector Matrix */}
              <Tabs
                value={activeTab}
                onValueChange={(v) => setActiveTab(v as InspectorTab)}
                className="flex min-h-0 flex-1 flex-col gap-0 p-1.5"
              >
                <TabsList
                  variant="line"
                  className="grid h-8 w-full shrink-0 grid-cols-5 border border-border bg-card p-0"
                >
                  <TabsTrigger value="case" className="rounded-none text-[11px] font-bold uppercase">
                    {t(locale, 'tabCase')}
                  </TabsTrigger>
                  <TabsTrigger value="articulator" className="rounded-none text-[11px] font-bold uppercase">
                    {t(locale, 'tabArticulator')}
                  </TabsTrigger>
                  <TabsTrigger value="photos" className="rounded-none text-[11px] font-bold uppercase">
                    {t(locale, 'tabPhotos')}
                  </TabsTrigger>
                  <TabsTrigger value="diff" className="rounded-none text-[11px] font-bold uppercase">
                    {t(locale, 'tabDiff')}
                  </TabsTrigger>
                  <TabsTrigger value="editor" className="rounded-none text-[11px] font-bold uppercase">
                    {t(locale, 'tabEditor')}
                  </TabsTrigger>
                </TabsList>

                <ScrollArea className="mt-1.5 min-h-0 flex-1">
                  <TabsContent value="case" className="m-0">
                    <CaseDossierPanel
                      activeCase={activeCase}
                      biometrics={biometrics}
                      phiMaskEnabled={phiMaskEnabled}
                      locale={locale}
                      onPhiMaskChange={setPhiMaskEnabled}
                    />
                  </TabsContent>

                  <TabsContent value="articulator" className="m-0">
                    <ArticulatorOcclusogramPanel
                      articulator={articulator}
                      occlusogramEnabled={occlusogramEnabled}
                      occlusogramRangeMm={occlusogramRangeMm}
                      occlusogram={occlusogram}
                      locale={locale}
                      onArticulatorChange={(patch) =>
                        setArticulator((prev) => ({ ...prev, ...patch }))
                      }
                      onResetPose={() =>
                        setArticulator((prev) => ({
                          ...prev,
                          stroke: 0,
                          compoundOpen: 0,
                          compoundProtrusion: 0,
                          compoundLateral: 0,
                          compoundVertical: 0,
                          playing: false,
                        }))
                      }
                      onOcclusogramEnabledChange={setOcclusogramEnabled}
                      onOcclusogramRangeChange={setOcclusogramRangeMm}
                    />
                  </TabsContent>

                  <TabsContent value="photos" className="m-0">
                    <PentaPhotosPanel
                      photos={activeCase.photos}
                      photoProjection={photoProjection}
                      locale={locale}
                      onPhotoProjectionChange={(v) => {
                        setPhotoProjection(v);
                        if (v) setShadingMode('photo');
                        else if (shadingMode === 'photo') setShadingMode('enamel');
                      }}
                      onSyncCamera={(preset) => {
                        setCameraPreset(preset);
                        setCameraNonce((n) => n + 1);
                      }}
                    />
                  </TabsContent>

                  <TabsContent value="diff" className="m-0">
                    <ModelDiffPanel
                      enabled={diffEnabled}
                      sourceKey={diffSourceKey}
                      mode={diffMode}
                      autoAlign={diffAutoAlign}
                      toleranceMm={diffToleranceMm}
                      scaleMaxMm={diffScaleMaxMm}
                      ghostOpacity={diffGhostOpacity}
                      manualOffset={diffManualOffset}
                      diffResult={diffResult}
                      cases={cases}
                      activeCaseId={activeCase.id}
                      adhocLabel={adhocCompareMesh?.label ?? null}
                      locale={locale}
                      onEnabledChange={setDiffEnabled}
                      onSourceChange={setDiffSourceKey}
                      onModeChange={setDiffMode}
                      onAutoAlignChange={setDiffAutoAlign}
                      onToleranceChange={setDiffToleranceMm}
                      onScaleMaxChange={setDiffScaleMaxMm}
                      onGhostOpacityChange={setDiffGhostOpacity}
                      onManualOffsetChange={setDiffManualOffset}
                      onUploadCompareStl={async (file) => {
                        try {
                          const mesh = parseStl(await file.arrayBuffer());
                          setAdhocCompareMesh({ label: file.name, mesh });
                          setDiffSourceKey('adhoc');
                          setDiffEnabled(true);
                          showToast(`Loaded comparison STL: ${file.name}`);
                        } catch {
                          showToast('Failed to parse comparison STL');
                        }
                      }}
                    />
                  </TabsContent>

                  <TabsContent value="editor" className="m-0">
                    <ToothEditorPanel
                      editMode={editMode}
                      selectedFdi={selectedFdi}
                      upperSeg={upperSeg}
                      lowerSeg={lowerSeg}
                      editState={editState}
                      canUndo={undoStack.length > 0}
                      canRedo={redoStack.length > 0}
                      hasClipboard={clipboardTransform !== null}
                      locale={locale}
                      onEditModeChange={setEditMode}
                      onUpdateTransform={(fdi, tf) => {
                        setEditMode(true);
                        commitEdit((draft) => {
                          draft.transforms[fdi] = tf;
                          return draft;
                        });
                      }}
                      onDeleteTooth={handleDeleteTooth}
                      onRestoreTooth={handleRestoreTooth}
                      onCopyTooth={handleCopyTooth}
                      onPasteTooth={handlePasteTooth}
                      onUndo={handleUndo}
                      onRedo={handleRedo}
                      onPlaceProsthetic={handlePlaceProsthetic}
                      onRemoveProsthetic={handleRemoveProsthetic}
                      onExportStl={handleExportStl}
                    />
                  </TabsContent>
                </ScrollArea>
              </Tabs>
            </div>
          </aside>
        </main>

        {/* Mobile Bottom Switcher Bar (< 1024px) */}
        <nav
          aria-label="Mobile workspace view switcher"
          className="grid h-11 shrink-0 grid-cols-3 border-t border-border bg-card lg:hidden"
        >
          {(
            [
              { id: 'viewport', label: t(locale, 'mobileViewport') },
              { id: 'tools', label: t(locale, 'mobileTools') },
              { id: 'inspector', label: t(locale, 'mobileInspector') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileView(item.id)}
              className={`border-t-2 text-xs font-bold uppercase transition-colors ${
                mobileView === item.id
                  ? 'border-primary bg-accent text-primary'
                  : 'border-transparent text-muted-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <FeatureTourDialog
          open={tourOpen}
          onOpenChange={setTourOpen}
          locale={locale}
          onLaunchScenario={handleLaunchScenario}
        />

        <AskAiDrawer
          open={askAiOpen}
          onOpenChange={setAskAiOpen}
          locale={locale}
          caseTitle={activeCase.title}
          biometrics={biometrics}
          occlusogramStats={occlusogram?.stats ?? null}
          onExecuteViewerAction={(act) => {
            if (act.camera) {
              setCameraPreset(act.camera);
              setCameraNonce((n) => n + 1);
            }
            if (act.occlusogram !== undefined) setOcclusogramEnabled(act.occlusogram);
            if (act.photoProjection !== undefined) {
              setPhotoProjection(act.photoProjection);
              if (act.photoProjection) setShadingMode('photo');
            }
            if (act.openStroke !== undefined) {
              setArticulator((prev) => ({
                ...prev,
                mode: 'hinge',
                stroke: act.openStroke!,
                playing: false,
              }));
            }
          }}
        />
      </div>
    </TooltipProvider>
  );
}

export default App;
