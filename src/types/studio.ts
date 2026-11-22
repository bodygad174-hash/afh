export type IconId =
  | 'open-book'
  | 'graduation-cap'
  | 'lightbulb'
  | 'magnifying-glass'
  | 'rocket'
  | 'globe'
  | 'atom'
  | 'chart-up'
  | 'code'
  | 'award'
  | 'play-badge'
  | 'check-shield'
  | 'none';

export type SceneLayout =
  | 'text-top-icon-bottom'
  | 'icon-top-text-bottom'
  | 'logo-top-text-bottom'
  | 'text-only';

export type TextDirection = 'auto' | 'rtl' | 'ltr';

export type ColorRole = 'primary' | 'accent';

export type VoiceProvider = 'elevenlabs' | 'gemini';

export type VoiceName = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '4:3' | '21:9' | 'custom';

export type VideoStyle =
  | 'whiteboard'
  | 'blackboard'
  | 'grid-notebook'
  | 'motion-gradient'
  | 'dark-promo'
  | 'kinetic-typography';

export type AIVideoCategory =
  | 'general'
  | 'educational'
  | 'promo'
  | 'reels'
  | 'story'
  | 'business'
  | 'corporate'
  | 'outro';

export type SubjectMode =
  | 'general'
  | 'math'
  | 'science'
  | 'social'
  | 'arabic'
  | 'english';

export type HandActionType =
  | 'auto'
  | 'write-and-draw'
  | 'sketch-then-color'
  | 'point-and-highlight';

export type ImageRevealMode = 'standard' | 'outline-then-color' | 'before-after';

export type CaptionStyle = 'classic' | 'highlight-box' | 'underline-marker';

export type TransitionType =
  | 'fade'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'zoom-in'
  | 'zoom-out'
  | 'wipe'
  | 'none';

export type MusicTrackId =
  | 'none'
  | 'calm-edu'
  | 'inspiring-corporate'
  | 'upbeat-reels'
  | 'cinematic-ambient'
  | 'lofi-focus'
  | 'acoustic-warm'
  | 'custom';

export type WorkspaceSection = 'chat' | 'images' | 'production';

export interface CustomStroke {
  points: [number, number][];
  color: 'primary' | 'accent';
  width?: number;
}

export interface ElevenLabsVoiceOption {
  voice_id: string;
  name: string;
  category?: string;
  labels?: Record<string, string>;
}

export interface Scene {
  id: string;
  headline: string;
  subline: string;
  callout?: string;
  narration: string;
  syncSegment?: string;
  icon: IconId;
  customStrokes?: CustomStroke[];
  customSketchLabel?: string;
  customImageDataUrl?: string;
  beforeImageDataUrl?: string;
  imageRevealMode?: ImageRevealMode;
  handAction?: HandActionType;
  layout: SceneLayout;
  showDivider: boolean;
  holdAtEnd?: boolean;
  autoDuration?: boolean;
  direction: TextDirection;
  headlineColor: ColorRole;
  sublineColor: ColorRole;
  durationSec: number;
  penSpeed?: number; // optional per-scene override (0.3 to 3.0)
  transition?: TransitionType;
  transitionDurationSec?: number; // 0.2 to 1.2
  audioBase64?: string;
  audioMimeType?: string;
  audioDurationSec?: number;
}

export interface BrandConfig {
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
  videoStyle?: VideoStyle;
  showPenHand?: boolean;
  topTitle: string;
  bottomTitle: string;
  primaryColor: string;
  accentColor: string;
  royalColor?: string;
  backgroundColor: string;
  logoDataUrl?: string;
  customPenDataUrl?: string;
  styleReferenceDataUrl?: string;
  captionStyle?: CaptionStyle;
  brandProfileName?: string;
  showFrameLines: boolean;
  penSpeed: number; // 0.3 to 3.0
  sleeveColor: string;
  defaultTransition?: TransitionType;
}

export interface BrandProfile {
  id: string;
  name: string;
  savedAt: string;
  brand: BrandConfig;
}

export interface ProjectState {
  title: string;
  subjectMode?: SubjectMode;
  brand: BrandConfig;
  scenes: Scene[];
  voiceProvider: VoiceProvider;
  defaultVoice: VoiceName;
  elevenLabsVoiceId: string;
  musicTrackId?: MusicTrackId;
  musicVolume?: number; // 0.0 to 1.0 (default 0.22)
  customMusicDataUrl?: string;
  customMusicName?: string;
  archived?: boolean;
  updatedAt?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64?: string;
  status?: 'ready' | 'reading' | 'error';
}

export interface FactCheckAlert {
  originalText: string;
  issue: string;
  correction: string;
}

export interface GeneratedMediaCard {
  title: string;
  sceneCount: number;
  totalDurationSec: number;
  aspectRatio: AspectRatio;
  videoStyle: VideoStyle;
  thumbnailHeadline?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  attachments?: ChatAttachment[];
  factCheck?: FactCheckAlert;
  mediaCard?: GeneratedMediaCard;
  groundingUrls?: GroundingSource[];
  generatedImages?: string[];
  audioBase64?: string;
  audioMimeType?: string;
  feedback?: 'up' | 'down' | null;
  error?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  isPinned?: boolean;
  isTemporary?: boolean;
  folderName?: string;
}

export type ImageStylePreset =
  | 'realistic'
  | 'cinematic'
  | 'illustration'
  | '3d'
  | 'minimal'
  | 'whiteboard'
  | 'corporate'
  | 'anime'
  | 'custom';

export type ImageAspectRatioOption = '1:1' | '4:5' | '9:16' | '16:9' | '3:2' | '2:3';
export type ImageResolutionOption = '1K' | '2K' | '4K';

export interface GeneratedImageItem {
  id: string;
  prompt: string;
  negativePrompt?: string;
  style: ImageStylePreset;
  aspectRatio: ImageAspectRatioOption;
  resolution: ImageResolutionOption;
  modelId: string;
  dataUrl: string;
  mimeType: string;
  createdAt: string;
  projectId?: number | null;
  status: 'ready' | 'saved';
}

export interface AIModelInfo {
  id: string;
  name: string;
  provider: 'gemini' | 'openai' | 'elevenlabs';
  capabilities: Array<'chat' | 'code' | 'vision' | 'image' | 'audio' | 'search' | 'transcribe'>;
  configured: boolean;
  tier: 'standard' | 'paid-tier-required' | 'unconfigured';
  isDefault?: boolean;
  descriptionAr: string;
}

export interface AppSettings {
  language: 'ar' | 'en';
  theme: 'light' | 'dark' | 'system';
  density: 'comfortable' | 'compact';
  defaultWorkspace: WorkspaceSection;
  accentColor: '#FF6F61' | '#2A3890' | '#13879A' | '#10B981';
  sidebarCollapsedDefault: boolean;
  defaultModel: string;
  streamingEnabled: boolean;
  preferredVoiceProvider: VoiceProvider;
  preferredGeminiVoice: VoiceName;
  playbackSpeed: number;
  defaultAspectRatio: AspectRatio;
  defaultFps: 30 | 60;
  defaultVideoStyle: VideoStyle;
  showWatermark: boolean;
  defaultMusicVolume: number;
  temporaryChatDefault: boolean;
}

export interface ExportJobRecord {
  id: string;
  title: string;
  width: number;
  height: number;
  fps: 30 | 60;
  format: 'webm' | 'mp4';
  sceneCount: number;
  totalDurationSec: number;
  status: 'completed' | 'failed' | 'validated';
  createdAt: string;
}
