import { AFH_COLORS, applyDesignTokensToRoot } from '../theme/designTokens.ts';
import type { AppSettings } from '../types/studio.ts';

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
  memoryEnabled: true,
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

const VALID_THEMES = new Set<AppSettings['theme']>(['light', 'dark', 'system']);
const VALID_LANGUAGES = new Set<AppSettings['language']>(['ar', 'en']);
const VALID_DENSITIES = new Set<AppSettings['density']>(['comfortable', 'compact']);
const VALID_WORKSPACES = new Set<AppSettings['defaultWorkspace']>([
  'home',
  'chat',
  'images',
  'production',
  'admin',
]);
const VALID_ACCENTS = new Set<AppSettings['accentColor']>([
  '#00D5FF',
  '#1677FF',
  '#00E6C7',
  '#875BFF',
  '#FF6F61',
]);

export function sanitizeAppSettingsPatch(raw: unknown): Partial<AppSettings> {
  if (!raw || typeof raw !== 'object') return {};
  const input = raw as Record<string, unknown>;
  const out: Partial<AppSettings> = {};

  if (typeof input.language === 'string' && VALID_LANGUAGES.has(input.language as AppSettings['language'])) {
    out.language = input.language as AppSettings['language'];
  }
  if (typeof input.theme === 'string' && VALID_THEMES.has(input.theme as AppSettings['theme'])) {
    out.theme = input.theme as AppSettings['theme'];
  }
  if (typeof input.density === 'string' && VALID_DENSITIES.has(input.density as AppSettings['density'])) {
    out.density = input.density as AppSettings['density'];
  }
  if (
    typeof input.defaultWorkspace === 'string' &&
    VALID_WORKSPACES.has(input.defaultWorkspace as AppSettings['defaultWorkspace'])
  ) {
    out.defaultWorkspace = input.defaultWorkspace as AppSettings['defaultWorkspace'];
  }
  if (typeof input.accentColor === 'string' && VALID_ACCENTS.has(input.accentColor as AppSettings['accentColor'])) {
    out.accentColor = input.accentColor as AppSettings['accentColor'];
  }
  if (typeof input.defaultModel === 'string' && input.defaultModel.startsWith('afh-')) {
    out.defaultModel = input.defaultModel.slice(0, 40);
  }
  if (typeof input.streamingEnabled === 'boolean') out.streamingEnabled = input.streamingEnabled;
  if (typeof input.enterToSend === 'boolean') out.enterToSend = input.enterToSend;
  if (typeof input.memoryEnabled === 'boolean') out.memoryEnabled = input.memoryEnabled;
  if (typeof input.temporaryChatDefault === 'boolean') {
    out.temporaryChatDefault = input.temporaryChatDefault;
  }
  if (typeof input.sidebarCollapsedDefault === 'boolean') {
    out.sidebarCollapsedDefault = input.sidebarCollapsedDefault;
  }
  if (input.preferredVoiceProvider === 'gemini' || input.preferredVoiceProvider === 'elevenlabs') {
    out.preferredVoiceProvider = input.preferredVoiceProvider;
  }
  if (
    input.preferredGeminiVoice === 'Charon' ||
    input.preferredGeminiVoice === 'Fenrir' ||
    input.preferredGeminiVoice === 'Puck' ||
    input.preferredGeminiVoice === 'Kore' ||
    input.preferredGeminiVoice === 'Zephyr'
  ) {
    out.preferredGeminiVoice = input.preferredGeminiVoice;
  }
  if (typeof input.playbackSpeed === 'number' && Number.isFinite(input.playbackSpeed)) {
    out.playbackSpeed = Math.max(0.75, Math.min(1.5, Number(input.playbackSpeed.toFixed(2))));
  }
  if (typeof input.showWatermark === 'boolean') out.showWatermark = input.showWatermark;
  if (typeof input.defaultMusicVolume === 'number' && Number.isFinite(input.defaultMusicVolume)) {
    out.defaultMusicVolume = Math.max(0, Math.min(1, Number(input.defaultMusicVolume.toFixed(2))));
  }
  if (typeof input.brandPrimaryColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.brandPrimaryColor)) {
    out.brandPrimaryColor = input.brandPrimaryColor;
  }
  if (typeof input.brandStrongBlue === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.brandStrongBlue)) {
    out.brandStrongBlue = input.brandStrongBlue;
  }
  if (typeof input.brandNavyColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.brandNavyColor)) {
    out.brandNavyColor = input.brandNavyColor;
  }
  if (typeof input.brandTurquoiseColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.brandTurquoiseColor)) {
    out.brandTurquoiseColor = input.brandTurquoiseColor;
  }
  if (input.fontPreference === 'cairo' || input.fontPreference === 'jakarta' || input.fontPreference === 'mono') {
    out.fontPreference = input.fontPreference;
  }

  return out;
}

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

export function resolveThemeMode(
  theme: AppSettings['theme'],
  prefersDark: boolean
): 'light' | 'dark' {
  if (theme === 'light') return 'light';
  if (theme === 'system') return prefersDark ? 'dark' : 'light';
  return 'dark';
}

export function applyThemeToDocument(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark = Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const resolved = resolveThemeMode(settings.theme, prefersDark);
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-density', settings.density === 'compact' ? 'compact' : 'comfortable');
  root.classList.toggle('dark', resolved === 'dark');
  root.lang = settings.language === 'en' ? 'en' : 'ar';
  root.dir = settings.language === 'en' ? 'ltr' : 'rtl';
  applyDesignTokensToRoot(settings, root);
}
