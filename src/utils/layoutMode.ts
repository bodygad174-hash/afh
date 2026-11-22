export type LayoutMode = 'mobile' | 'tablet' | 'desktop';

export type MobileTab = 'chat' | 'images' | 'projects' | 'more';

export type TabletDrawerTab = 'scenes' | 'scene' | 'brand' | 'voice';

export interface MobileTabMeta {
  id: MobileTab;
  label: string;
}

export interface TabletDrawerTabMeta {
  id: TabletDrawerTab;
  label: string;
}

export const MOBILE_TABS: MobileTabMeta[] = [
  { id: 'chat', label: 'المحادثة' },
  { id: 'images', label: 'الصور' },
  { id: 'projects', label: 'المشاريع' },
  { id: 'more', label: 'المزيد' },
];

export const TABLET_DRAWER_TABS: TabletDrawerTabMeta[] = [
  { id: 'scenes', label: 'المشاهد' },
  { id: 'scene', label: 'التصميم' },
  { id: 'brand', label: 'الهوية' },
  { id: 'voice', label: 'الصوت' },
];

export function resolveLayoutMode(
  widthPx: number,
  override?: LayoutMode | 'auto' | null
): LayoutMode {
  if (override === 'mobile' || override === 'tablet' || override === 'desktop') {
    return override;
  }
  if (!Number.isFinite(widthPx) || widthPx < 768) {
    return 'mobile';
  }
  if (widthPx < 1024) {
    return 'tablet';
  }
  return 'desktop';
}

export const DEVICE_UI_PROMPTS: Record<LayoutMode, { titleAr: string; prompt: string }> = {
  mobile: {
    titleAr: 'برومبت واجهة الهاتف (Mobile)',
    prompt:
      'Native-style RTL Arabic mobile AI workspace UI for "AFH AI" ("ذكاء اصطناعي"), soft cool slate-lavender #E2E4F0 outer backdrop, #F6F8FA/#EDF2F7 workspace surfaces, #FFFFFF cards with crisp #CBD5E1/#E2E8F0 borders, Royal Blue #2A3890 primary actions, Strong Blue #1746D1 gradients, #0F2B46 Navy accents, #13879A/#00BFB2 Turquoise highlights, #2D3748 dark slate text, Vibrant Coral #FF6F61 accent highlights, and #10B981 Emerald active indicators. Compact 54px top header with preserved AFH AI logo, online status, theme switch, notifications, and account menu. Launches directly into conversational AI chat with welcome hero card, quick shortcuts, multimodal composer, and fixed 4-tab bottom navigation bar ("المحادثة", "الصور", "المشاريع", "المزيد").',
  },
  tablet: {
    titleAr: 'برومبت واجهة الآيباد (Tablet / iPad)',
    prompt:
      'Touch-first RTL Arabic iPad/tablet AI & media workspace UI for "AFH AI" ("ذكاء اصطناعي"), #E2E4F0 outer backdrop, #F6F8FA/#EDF2F7 workspace & canvas stage, #FFFFFF cards with #CBD5E1/#E2E8F0 borders, Royal Blue #2A3890 & Strong Blue #1746D1 actions, #0F2B46 Navy navigation, #13879A/#00BFB2 Turquoise highlights, #2D3748 text, and #10B981 Emerald status.',
  },
  desktop: {
    titleAr: 'برومبت واجهة الكمبيوتر (Desktop)',
    prompt:
      'Clean RTL Arabic desktop AI platform UI for "AFH AI" ("ذكاء اصطناعي") with Deep Navy #0F2B46 primary sidebar, Royal Blue #2A3890 and Strong Blue #1746D1 brand actions, Turquoise #13879A/#00BFB2 highlights, #FFFFFF cards on #F6F8FA/#E2E4F0 surfaces, prominent AFH AI hero welcome card, 4 quick shortcuts, right quick tools panel, Image Studio, Canvas 2D Video Production, Cloud Projects, and Branding & Appearance Settings.',
  },
};
