export type LayoutMode = 'mobile' | 'tablet' | 'desktop';

export type MobileTab = 'chat' | 'scenes' | 'brand' | 'voice' | 'more';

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
  { id: 'scenes', label: 'المشاهد' },
  { id: 'brand', label: 'الهوية' },
  { id: 'voice', label: 'الصوت' },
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
      'Native-style RTL Arabic mobile AI workspace UI for "AFH Nexus" ("ذكاء اصطناعي"), soft cool slate-lavender #E2E4F0 outer backdrop, #F6F8FA/#EDF2F7 workspace surfaces, #FFFFFF cards with crisp #CBD5E1/#E2E8F0 borders, Deep Royal Indigo #2A3890 primary actions, #2D3748 dark slate text, Vibrant Coral #FF6F61 accent highlights, and #10B981 Emerald active indicators. Compact 54px top header with preserved AFH logo on right and Account/Projects + Export buttons on left. Launches directly into conversational AI chat with multimodal file upload chips, microphone dictation, and Live Voice mode above a fixed 5-tab bottom navigation bar ("المحادثة", "المشاهد", "الهوية", "الصوت", "المزيد") with safe-area padding; switching to production tabs displays a compact sticky Canvas 2D preview stage with transport controls above the active tab panel.',
  },
  tablet: {
    titleAr: 'برومبت واجهة الآيباد (Tablet / iPad)',
    prompt:
      'Touch-first RTL Arabic iPad/tablet AI & media workspace UI for "AFH Nexus" ("ذكاء اصطناعي"), #E2E4F0 outer backdrop, #F6F8FA/#EDF2F7 workspace & canvas stage, #FFFFFF cards with #CBD5E1/#E2E8F0 borders, Deep Royal Indigo #2A3890 primary actions, #2D3748 text, Vibrant Coral #FF6F61 accent highlights, and #10B981 Emerald active status. Clean top bar with mode switch ("المحادثة الذكية" / "مساحة الإنتاج"), aspect summary, Account/Projects, and Export CTA. Generous >=44px touch targets pairing a spacious conversational AI stream + voice controls or Canvas 2D stage with a docked collapsible/tabbed drawer ("المشاهد", "التصميم", "الهوية", "الصوت").',
  },
  desktop: {
    titleAr: 'برومبت واجهة الكمبيوتر (Desktop)',
    prompt:
      'Clean ChatGPT/Claude/Gemini-inspired RTL Arabic desktop AI platform UI for "AFH Nexus" ("ذكاء اصطناعي"), #E2E4F0 cool slate-lavender outer frame, #F6F8FA/#EDF2F7 workspace surfaces, #FFFFFF sidebars/cards/modals/composer with #CBD5E1/#E2E8F0 borders, Deep Royal Indigo #2A3890 primary brand color, #2D3748 high-contrast dark slate text, Vibrant Coral #FF6F61 interactive highlights, and #10B981 Emerald status indicators. Collapsible chat sessions sidebar ("محادثة جديدة" + saved sessions + quick tools), spacious central conversation stream (safe Markdown, code blocks with 1-click Copy, inline AI video cards, factual verification callouts, TTS audio button), and multimodal composer with attachments, mic dictation, and Live Voice toggle—seamlessly switchable into the 3-column Canvas 2D video production workspace (0-scene clean startup, timeline scrubber, brand/pen/audio/music inspector), Cairo, Plus Jakarta Sans, and JetBrains Mono tabular numbers.',
  },
};

export interface ExtendedUIPromptSection {
  id: string;
  titleEn: string;
  prompt: string;
}

export const AI_UX_8_PROMPTS: ExtendedUIPromptSection[] = [
  {
    id: 'ai-chat-workspace',
    titleEn: '1. Direct Custom AI Chat + Automated Media Workspace',
    prompt:
      'Launch immediately into an uncluttered RTL Arabic conversational AI workspace named "AFH Nexus" ("ذكاء اصطناعي") using preserved official AFH emblem and banner logos (#E2E4F0 outer slate-lavender canvas, #F6F8FA/#EDF2F7 surfaces, #FFFFFF cards with #CBD5E1 borders, #2A3890 Deep Royal Indigo primary, #2D3748 text, #FF6F61 Vibrant Coral accent, #10B981 Emerald status). Features a collapsible sessions sidebar, safe declarative Markdown + syntax-highlighted code blocks with 1-click copy, factual verification alerts (original text / issue / correction), multimodal file attachments (PDF, images, audio, video, docs), microphone speech dictation, hands-free Live Voice turn-based conversation with barge-in interrupt, and inline AI Video Preview cards that sync generated scenes straight to Canvas 2D.',
  },
  {
    id: 'mobile-bottom-nav',
    titleEn: '2. Mobile Bottom-Nav View (< 768px)',
    prompt: DEVICE_UI_PROMPTS.mobile.prompt,
  },
  {
    id: 'tablet-workspace',
    titleEn: '3. Tablet / iPad 2-Zone Touch Workspace (768px - 1023px)',
    prompt: DEVICE_UI_PROMPTS.tablet.prompt,
  },
  {
    id: 'desktop-workspace',
    titleEn: '4. Desktop Chat & 3-Column Production View (>= 1024px)',
    prompt: DEVICE_UI_PROMPTS.desktop.prompt,
  },
  {
    id: 'storyboard-sync',
    titleEn: '5. Storyboard & Speech-to-Visual Sync Modal',
    prompt:
      'High-clarity RTL modal showing sequential scene cards with timecodes (00:00 -> 00:05), editable spoken narration segments synced to visual summaries, hand action selector (auto, write-and-draw, sketch-then-color, point-and-highlight), and per-scene transition timing (0.2s-1.2s). Clean 0-scene empty state without mock data.',
  },
  {
    id: 'templates-reference',
    titleEn: '6. AI Templates & Visual Reference Comparison Modals',
    prompt:
      'Grid of ready-to-apply AI video templates (9:16 vertical outro, 16:9 pen explainer, dark blackboard, 9:16 kinetic reels, 1:1 square motion, 21:9 dark cinema promo) displaying exact color swatches, aspect badges, and preserved AFH branding, paired with a Reference Video comparison dialog.',
  },
  {
    id: 'cloud-projects-prompts',
    titleEn: '7. Cloud "My Projects" & Multi-Prompt Exporter Modal',
    prompt:
      'Firebase Google Sign-In + Cloud SQL PostgreSQL "My Projects" drawer for saving, updating, loading, and deleting user projects, alongside a clean Prompt Exporter modal outputting project specs and all 8 target UI/UX English prompts with .txt download and copy actions.',
  },
  {
    id: 'export-pwa-apk',
    titleEn: '8. Client-Side Video Export & Android PWA/APK Install Modal',
    prompt:
      'MediaRecorder + Canvas.captureStream video exporter supporting 30/60 FPS, WebM & MP4 formats, synchronized ElevenLabs/Gemini TTS voiceover and Web Audio background music mixing, paired with a PWA installability & PWABuilder Android APK packaging guide modal.',
  },
];
