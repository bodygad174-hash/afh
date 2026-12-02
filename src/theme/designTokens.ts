import type { AppSettings } from '../types/studio.ts';

export const AFH_COLORS = {
  deepNavy: '#080D19',
  darkBlue: '#101A30',
  electricBlue: '#1677FF',
  cyan: '#00D5FF',
  turquoise: '#00E6C7',
  softPurple: '#875BFF',
  white: '#F5F8FF',
  coral: '#FF6F61',
  success: '#10B981',
  // Legacy aliases preserved for CanvasStage / Inspector compatibility
  royalBlue: '#1677FF',
  strongBlue: '#00D5FF',
  navy: '#080D19',
  appBg: '#EEF2FA',
  workspaceBg: '#F5F8FF',
  cardBg: '#FFFFFF',
  brightTurquoise: '#00E6C7',
  text: '#0F172A',
} as const;

export interface BrandColorPreset {
  id: string;
  label: string;
  primaryColor: string;
  strongBlue: string;
  navyColor: string;
  turquoiseColor: string;
  accentColor: '#00D5FF' | '#1677FF' | '#00E6C7' | '#875BFF' | '#FF6F61';
}

export const BRAND_COLOR_PRESETS: BrandColorPreset[] = [
  {
    id: 'afh-official',
    label: 'هوية AFH AI الرسمية',
    primaryColor: '#1677FF',
    strongBlue: '#00D5FF',
    navyColor: '#080D19',
    turquoiseColor: '#00E6C7',
    accentColor: '#00D5FF',
  },
  {
    id: 'afh-neural-purple',
    label: 'نيورال أزرق وبنفسجي',
    primaryColor: '#1677FF',
    strongBlue: '#875BFF',
    navyColor: '#0A1224',
    turquoiseColor: '#00D5FF',
    accentColor: '#875BFF',
  },
  {
    id: 'afh-turquoise',
    label: 'تركواز مستقبلي',
    primaryColor: '#0E7490',
    strongBlue: '#00D5FF',
    navyColor: '#080D19',
    turquoiseColor: '#00E6C7',
    accentColor: '#00E6C7',
  },
];

export const DESIGN_TOKENS = {
  colors: AFH_COLORS,
  fonts: {
    arabic: '"Cairo", "Plus Jakarta Sans", system-ui, sans-serif',
    english: '"Plus Jakarta Sans", "Cairo", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
} as const;

export function applyDesignTokensToRoot(
  settings: Partial<AppSettings>,
  target: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null
): void {
  if (!target) return;
  const primary = settings.brandPrimaryColor || AFH_COLORS.electricBlue;
  const strongBlue = settings.brandStrongBlue || AFH_COLORS.cyan;
  const navy = settings.brandNavyColor || AFH_COLORS.deepNavy;
  const turquoise = settings.brandTurquoiseColor || AFH_COLORS.turquoise;
  const accent = settings.accentColor || AFH_COLORS.cyan;

  target.style.setProperty('--afh-royal', primary);
  target.style.setProperty('--afh-primary', primary);
  target.style.setProperty('--afh-blue', strongBlue);
  target.style.setProperty('--afh-navy', navy);
  target.style.setProperty('--afh-dark-blue', AFH_COLORS.darkBlue);
  target.style.setProperty('--afh-turquoise', turquoise);
  target.style.setProperty('--afh-bright-turquoise', AFH_COLORS.turquoise);
  target.style.setProperty('--afh-purple', AFH_COLORS.softPurple);
  target.style.setProperty('--afh-coral', AFH_COLORS.coral);
  target.style.setProperty('--afh-accent', accent);
  target.style.setProperty('--afh-success', AFH_COLORS.success);

  if (settings.fontPreference === 'jakarta') {
    target.style.setProperty('--font-active', DESIGN_TOKENS.fonts.english);
  } else if (settings.fontPreference === 'mono') {
    target.style.setProperty('--font-active', DESIGN_TOKENS.fonts.mono);
  } else {
    target.style.setProperty('--font-active', DESIGN_TOKENS.fonts.arabic);
  }
}
