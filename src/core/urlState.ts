import type {
  ArticulatorMode,
  CameraPreset,
  InspectorTab,
  Locale,
  ShadingMode,
  ThemeMode,
  ViewerUrlState,
} from './types';

const STORAGE_KEY = 'dentalcad-pages2:viewer-state';

const VALID_VIEWS = new Set<CameraPreset>(['front', 'upper', 'lower', 'right', 'left', 'iso']);
const VALID_SHADES = new Set<ShadingMode>(['enamel', 'photo', 'plaster', 'normals', 'wireframe', 'translucent']);
const VALID_MODES = new Set<ArticulatorMode>([
  'hinge',
  'protrusion',
  'lateral_left',
  'lateral_right',
  'chewing',
  'parallel',
  'compound',
]);
const VALID_TABS = new Set<InspectorTab>(['case', 'articulator', 'photos', 'diff', 'editor']);
const VALID_THEMES = new Set<ThemeMode>(['light', 'dark']);
const VALID_LANGS = new Set<Locale>(['en', 'zh-TW']);

function parseBool(val: string | null): boolean | undefined {
  if (val === '1' || val === 'true') return true;
  if (val === '0' || val === 'false') return false;
  return undefined;
}

export function parseViewerUrlState(search: string): ViewerUrlState {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const out: ViewerUrlState = {};

  const view = params.get('view') as CameraPreset | null;
  if (view && VALID_VIEWS.has(view)) out.view = view;

  const shade = params.get('shade') as ShadingMode | null;
  if (shade && VALID_SHADES.has(shade)) out.shade = shade;

  const photo = parseBool(params.get('photo'));
  if (photo !== undefined) out.photo = photo;

  const mode = params.get('mode') as ArticulatorMode | null;
  if (mode && VALID_MODES.has(mode)) out.mode = mode;

  const strokeRaw = params.get('stroke');
  if (strokeRaw !== null) {
    const n = Number.parseFloat(strokeRaw);
    if (Number.isFinite(n)) out.stroke = Math.max(0, Math.min(1, n));
  }

  const occ = parseBool(params.get('occ'));
  if (occ !== undefined) out.occ = occ;

  const diff = parseBool(params.get('diff'));
  if (diff !== undefined) out.diff = diff;

  const edit = parseBool(params.get('edit'));
  if (edit !== undefined) out.edit = edit;

  const tab = params.get('tab') as InspectorTab | null;
  if (tab && VALID_TABS.has(tab)) out.tab = tab;

  const theme = params.get('theme') as ThemeMode | null;
  if (theme && VALID_THEMES.has(theme)) out.theme = theme;

  const palette = params.get('palette');
  if (palette) out.palette = palette;

  const lang = params.get('lang') as Locale | null;
  if (lang && VALID_LANGS.has(lang)) out.lang = lang;

  return out;
}

export function serializeViewerUrlState(state: ViewerUrlState): string {
  const params = new URLSearchParams();
  if (state.view) params.set('view', state.view);
  if (state.shade) params.set('shade', state.shade);
  if (state.photo !== undefined) params.set('photo', state.photo ? '1' : '0');
  if (state.mode) params.set('mode', state.mode);
  if (state.stroke !== undefined) params.set('stroke', state.stroke.toFixed(2));
  if (state.occ !== undefined) params.set('occ', state.occ ? '1' : '0');
  if (state.diff !== undefined) params.set('diff', state.diff ? '1' : '0');
  if (state.edit !== undefined) params.set('edit', state.edit ? '1' : '0');
  if (state.tab) params.set('tab', state.tab);
  if (state.theme) params.set('theme', state.theme);
  if (state.palette) params.set('palette', state.palette);
  if (state.lang) params.set('lang', state.lang);
  const str = params.toString();
  return str ? `?${str}` : '';
}

export function persistViewerState(state: ViewerUrlState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage failures
  }
}

export function loadPersistedViewerState(): ViewerUrlState {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as ViewerUrlState;
  } catch {
    return {};
  }
}
