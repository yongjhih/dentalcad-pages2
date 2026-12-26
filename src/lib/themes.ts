import type { ThemeMode } from '@/core/types';

export type ThemePresetId =
  | 'clinical-matrix'
  | 'specimen-cobalt'
  | 'surgical-teal'
  | 'ortho-graphite';

export interface ThemeTokenMap {
  '--background': string;
  '--foreground': string;
  '--card': string;
  '--card-foreground': string;
  '--popover': string;
  '--popover-foreground': string;
  '--primary': string;
  '--primary-foreground': string;
  '--secondary': string;
  '--secondary-foreground': string;
  '--muted': string;
  '--muted-foreground': string;
  '--accent': string;
  '--accent-foreground': string;
  '--destructive': string;
  '--destructive-foreground': string;
  '--border': string;
  '--input': string;
  '--ring': string;
  '--surface-header': string;
  '--surface-viewport': string;
}

export interface ThemePresetDefinition {
  id: ThemePresetId;
  nameEn: string;
  nameZh: string;
  swatchHex: string;
  radius: string;
  light: ThemeTokenMap;
  dark: ThemeTokenMap;
}

/**
 * Pluggable Clinical Theme Registry.
 * Add a new theme by appending one entry here — both Light and Dark polarities
 * apply automatically via CSS custom properties without touching component code.
 */
export const THEME_PRESETS: Record<ThemePresetId, ThemePresetDefinition> = {
  'clinical-matrix': {
    id: 'clinical-matrix',
    nameEn: 'Clinical Matrix (Red)',
    nameZh: '高密度臨床紅（預設）',
    swatchHex: '#e60012',
    radius: '0.1875rem',
    light: {
      '--background': '#f2f3f5',
      '--foreground': '#111315',
      '--card': '#ffffff',
      '--card-foreground': '#111315',
      '--popover': '#ffffff',
      '--popover-foreground': '#111315',
      '--primary': '#e60012',
      '--primary-foreground': '#ffffff',
      '--secondary': '#f2f4f7',
      '--secondary-foreground': '#111315',
      '--muted': '#eceef2',
      '--muted-foreground': '#525b66',
      '--accent': '#f8e7e8',
      '--accent-foreground': '#b4000e',
      '--destructive': '#c81e1e',
      '--destructive-foreground': '#ffffff',
      '--border': '#d0d5dd',
      '--input': '#c4cbd6',
      '--ring': '#e60012',
      '--surface-header': '#f5f6f8',
      '--surface-viewport': '#171b21',
    },
    dark: {
      '--background': '#0c0f13',
      '--foreground': '#f2f4f7',
      '--card': '#131820',
      '--card-foreground': '#f2f4f7',
      '--popover': '#161c26',
      '--popover-foreground': '#f2f4f7',
      '--primary': '#ef3340',
      '--primary-foreground': '#ffffff',
      '--secondary': '#1b222d',
      '--secondary-foreground': '#f2f4f7',
      '--muted': '#181f29',
      '--muted-foreground': '#98a2b3',
      '--accent': '#2c171b',
      '--accent-foreground': '#fda4af',
      '--destructive': '#ef4444',
      '--destructive-foreground': '#ffffff',
      '--border': '#26303d',
      '--input': '#313d4d',
      '--ring': '#ef3340',
      '--surface-header': '#171d26',
      '--surface-viewport': '#090c10',
    },
  },
  'specimen-cobalt': {
    id: 'specimen-cobalt',
    nameEn: 'Specimen Cobalt',
    nameZh: '矯正藍圖鈷藍',
    swatchHex: '#1d5fa7',
    radius: '0.25rem',
    light: {
      '--background': '#eef2f7',
      '--foreground': '#131d29',
      '--card': '#ffffff',
      '--card-foreground': '#131d29',
      '--popover': '#ffffff',
      '--popover-foreground': '#131d29',
      '--primary': '#1d5fa7',
      '--primary-foreground': '#ffffff',
      '--secondary': '#e9eff6',
      '--secondary-foreground': '#131d29',
      '--muted': '#e4ebf3',
      '--muted-foreground': '#4b5b6e',
      '--accent': '#e2eefb',
      '--accent-foreground': '#15467d',
      '--destructive': '#c81e1e',
      '--destructive-foreground': '#ffffff',
      '--border': '#cbd5e1',
      '--input': '#b8c7d9',
      '--ring': '#1d5fa7',
      '--surface-header': '#f4f7fb',
      '--surface-viewport': '#101620',
    },
    dark: {
      '--background': '#090d16',
      '--foreground': '#f1f5f9',
      '--card': '#0f172a',
      '--card-foreground': '#f1f5f9',
      '--popover': '#131d31',
      '--popover-foreground': '#f1f5f9',
      '--primary': '#0284c7',
      '--primary-foreground': '#ffffff',
      '--secondary': '#172236',
      '--secondary-foreground': '#f1f5f9',
      '--muted': '#151f32',
      '--muted-foreground': '#94a3b8',
      '--accent': '#112a45',
      '--accent-foreground': '#7dd3fc',
      '--destructive': '#ef4444',
      '--destructive-foreground': '#ffffff',
      '--border': '#1e293b',
      '--input': '#334155',
      '--ring': '#38bdf8',
      '--surface-header': '#131d31',
      '--surface-viewport': '#070a11',
    },
  },
  'surgical-teal': {
    id: 'surgical-teal',
    nameEn: 'Surgical Teal',
    nameZh: '醫療手術青綠',
    swatchHex: '#0e7c7b',
    radius: '0.25rem',
    light: {
      '--background': '#eff4f3',
      '--foreground': '#101d1c',
      '--card': '#ffffff',
      '--card-foreground': '#101d1c',
      '--popover': '#ffffff',
      '--popover-foreground': '#101d1c',
      '--primary': '#0e7c7b',
      '--primary-foreground': '#ffffff',
      '--secondary': '#e8f1f0',
      '--secondary-foreground': '#101d1c',
      '--muted': '#e3edec',
      '--muted-foreground': '#47615f',
      '--accent': '#d9f2f0',
      '--accent-foreground': '#0a5b5a',
      '--destructive': '#c81e1e',
      '--destructive-foreground': '#ffffff',
      '--border': '#c7d9d7',
      '--input': '#b1cac7',
      '--ring': '#0e7c7b',
      '--surface-header': '#f3f8f7',
      '--surface-viewport': '#0f1717',
    },
    dark: {
      '--background': '#0a1111',
      '--foreground': '#edf5f4',
      '--card': '#101c1c',
      '--card-foreground': '#edf5f4',
      '--popover': '#142323',
      '--popover-foreground': '#edf5f4',
      '--primary': '#14b8a6',
      '--primary-foreground': '#042f2e',
      '--secondary': '#162727',
      '--secondary-foreground': '#edf5f4',
      '--muted': '#142222',
      '--muted-foreground': '#8ea8a6',
      '--accent': '#113331',
      '--accent-foreground': '#5eead4',
      '--destructive': '#ef4444',
      '--destructive-foreground': '#ffffff',
      '--border': '#1f3434',
      '--input': '#2a4545',
      '--ring': '#14b8a6',
      '--surface-header': '#142424',
      '--surface-viewport': '#070d0d',
    },
  },
  'ortho-graphite': {
    id: 'ortho-graphite',
    nameEn: 'Ortho Graphite',
    nameZh: '比色中性石墨',
    swatchHex: '#3f3f46',
    radius: '0.1875rem',
    light: {
      '--background': '#f4f4f5',
      '--foreground': '#18181b',
      '--card': '#ffffff',
      '--card-foreground': '#18181b',
      '--popover': '#ffffff',
      '--popover-foreground': '#18181b',
      '--primary': '#27272a',
      '--primary-foreground': '#fafafa',
      '--secondary': '#f4f4f5',
      '--secondary-foreground': '#18181b',
      '--muted': '#e4e4e7',
      '--muted-foreground': '#52525b',
      '--accent': '#e4e4e7',
      '--accent-foreground': '#18181b',
      '--destructive': '#c81e1e',
      '--destructive-foreground': '#ffffff',
      '--border': '#d4d4d8',
      '--input': '#a1a1aa',
      '--ring': '#27272a',
      '--surface-header': '#fafafa',
      '--surface-viewport': '#18181b',
    },
    dark: {
      '--background': '#09090b',
      '--foreground': '#fafafa',
      '--card': '#18181b',
      '--card-foreground': '#fafafa',
      '--popover': '#18181b',
      '--popover-foreground': '#fafafa',
      '--primary': '#e4e4e7',
      '--primary-foreground': '#18181b',
      '--secondary': '#27272a',
      '--secondary-foreground': '#fafafa',
      '--muted': '#27272a',
      '--muted-foreground': '#a1a1aa',
      '--accent': '#27272a',
      '--accent-foreground': '#fafafa',
      '--destructive': '#ef4444',
      '--destructive-foreground': '#ffffff',
      '--border': '#27272a',
      '--input': '#3f3f46',
      '--ring': '#d4d4d8',
      '--surface-header': '#141417',
      '--surface-viewport': '#09090b',
    },
  },
};

export const THEME_PRESET_LIST = Object.values(THEME_PRESETS);

export function isValidThemePreset(id: string | undefined | null): id is ThemePresetId {
  return Boolean(id && id in THEME_PRESETS);
}

export function applyThemePreset(presetId: ThemePresetId, mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const preset = THEME_PRESETS[presetId] ?? THEME_PRESETS['clinical-matrix'];
  const tokens = mode === 'dark' ? preset.dark : preset.light;
  const root = document.documentElement;
  root.dataset.themePreset = preset.id;
  if (mode === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
  root.style.setProperty('--radius', preset.radius);
  for (const [key, value] of Object.entries(tokens)) {
    root.style.setProperty(key, value);
  }
}
