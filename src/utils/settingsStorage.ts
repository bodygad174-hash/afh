import type { AppSettings } from '../types/studio';

const SETTINGS_STORAGE_KEY = 'afh_nexus_settings_v1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'light',
  density: 'comfortable',
  defaultWorkspace: 'chat',
  accentColor: '#FF6F61',
  sidebarCollapsedDefault: false,
  defaultModel: 'gemini-4-hydrogen',
  streamingEnabled: true,
  preferredVoiceProvider: 'gemini',
  preferredGeminiVoice: 'Charon',
  playbackSpeed: 1.0,
  defaultAspectRatio: '9:16',
  defaultFps: 30,
  defaultVideoStyle: 'whiteboard',
  showWatermark: true,
  defaultMusicVolume: 0.22,
  temporaryChatDefault: false,
};

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function applyThemeToDocument(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  let resolved: 'light' | 'dark' = 'light';
  if (settings.theme === 'dark') {
    resolved = 'dark';
  } else if (settings.theme === 'system') {
    resolved = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  root.setAttribute('data-theme', resolved);
  root.style.setProperty('--afh-accent', settings.accentColor || '#FF6F61');
}
