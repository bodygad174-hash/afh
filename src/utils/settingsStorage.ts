import { AFH_COLORS, applyDesignTokensToRoot } from '../theme/designTokens';
import type { AppSettings } from '../types/studio';

const SETTINGS_STORAGE_KEY = 'afh_ai_settings_v3';
const LEGACY_SETTINGS_KEY = 'afh_ai_settings_v2';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'dark',
  density: 'comfortable',
  defaultWorkspace: 'home',
  accentColor: '#00D5FF',
  brandPrimaryColor: AFH_COLORS.electricBlue,
  brandStrongBlue: AFH_COLORS.cyan,
  brandNavyColor: AFH_COLORS.deepNavy,
  brandTurquoiseColor: AFH_COLORS.turquoise,
  brandLogoDataUrl: undefined,
  fontPreference: 'cairo',
  sidebarCollapsedDefault: false,
  defaultModel: 'afh-flash',
  streamingEnabled: true,
  enterToSend: true,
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
    const raw =
      localStorage.getItem(SETTINGS_STORAGE_KEY) || localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const merged: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
    };
    if (!merged.defaultModel || !merged.defaultModel.startsWith('afh-')) {
      merged.defaultModel = 'afh-flash';
    }
    return merged;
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
  let resolved: 'light' | 'dark' = 'dark';
  if (settings.theme === 'light') {
    resolved = 'light';
  } else if (settings.theme === 'system') {
    resolved = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  root.setAttribute('data-theme', resolved);
  root.classList.toggle('dark', resolved === 'dark');
  root.lang = settings.language === 'en' ? 'en' : 'ar';
  root.dir = settings.language === 'en' ? 'ltr' : 'rtl';
  applyDesignTokensToRoot(settings, root);
}
