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

export type WorkspaceSection = 'home' | 'chat' | 'images' | 'production' | 'admin';

export type AFHModelId =
  | 'afh-flash'
  | 'afh-pro'
  | 'afh-code'
  | 'afh-study'
  | 'afh-creative'
  | 'afh-vision'
  | 'afh-research';

export type AIProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'deepseek'
  | 'openai_compat'
  | 'elevenlabs';

export type AFHCapability =
  | 'chat'
  | 'code'
  | 'vision'
  | 'documents'
  | 'image'
  | 'audio'
  | 'search'
  | 'maps'
  | 'research'
  | 'transcribe';

export type ModelAvailabilityStatus = 'available' | 'limited' | 'disabled' | 'unconfigured';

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
  customVideoDataUrl?: string;
  customVideoName?: string;
  preserveVideoAudio?: boolean;
  videoAudioVolume?: number;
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
  wordTimings?: WordTiming[];
  visualMode?: 'whiteboard' | 'animated-image' | 'simulation' | 'motion-graphic' | 'intro' | 'outro';
  introOutroKind?: 'intro' | 'outro';
  badgeText?: string;
  simulation?: SimulationPayload;
  whiteboardShapes?: WhiteboardShape[];
  imageMotionPrompt?: string;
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
  enableIntroOutro?: boolean;
  removeDarkLogoBg?: boolean;
  watermarkOpacity?: number;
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
  modelId?: string;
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
  modelId?: AFHModelId | string;
  messages: ChatMessage[];
  isPinned?: boolean;
  isArchived?: boolean;
  projectId?: string | null;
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

/** Public-facing AFH model info (strictly zero external provider or raw model IDs) */
export interface AIModelInfo {
  id: AFHModelId | string;
  name: string;
  badgeAr: string;
  badgeEn: string;
  capabilities: AFHCapability[];
  acceptedMimePrefixes: string[];
  configured: boolean;
  enabled: boolean;
  availability: ModelAvailabilityStatus;
  tier: 'free' | 'paid' | 'unconfigured';
  isDefault?: boolean;
  dailyLimit: number;
  monthlyLimit: number;
  descriptionAr: string;
  descriptionEn: string;
}

/** Admin-only model routing config (contains internal provider & raw model IDs) */
export interface AdminAIModelConfig extends AIModelInfo {
  provider: AIProviderId;
  providerModel: string;
  providerBaseUrl?: string | null;
  fallbackModelId?: string | null;
  maxContextTokens?: number;
  isPaidProvider?: boolean;
  sortOrder: number;
  requestsCount?: number;
  errorsCount?: number;
}

export interface AdminProviderStatus {
  provider: AIProviderId;
  displayName: string;
  configured: boolean;
  enabled: boolean;
  defaultModel: string;
  baseUrl?: string | null;
  hasCustomApiKey?: boolean;
  keyLast4?: string | null;
  priority?: number;
  healthStatus?: string;
}

export interface AdminUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  role: 'user' | 'admin';
  isSuspended: boolean;
  dailyQuotaLimit: number;
  monthlyQuotaLimit: number;
  usageToday: number;
  usageMonth: number;
  conversationsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUsageLogRecord {
  id: number;
  uid: string | null;
  modelId: string;
  provider: string;
  endpoint: string;
  statusCode: number;
  errorMessage: string | null;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    activeUsersToday: number;
    totalConversations: number;
    totalMessages: number;
    totalRequestsToday: number;
    totalRequestsMonth: number;
    totalErrorsToday: number;
  };
  models: AdminAIModelConfig[];
  providers: AdminProviderStatus[];
  users: AdminUserRecord[];
  recentErrors: AdminUsageLogRecord[];
  tools?: ToolConfigRecord[];
  auditLogs?: AuditLogRecord[];
}

export interface AccountUsageSummary {
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
  isAdmin: boolean;
  isSuspended: boolean;
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
}

export interface AppSettings {
  language: 'ar' | 'en';
  theme: 'light' | 'dark' | 'system';
  density: 'comfortable' | 'compact';
  defaultWorkspace: WorkspaceSection;
  accentColor: '#00D5FF' | '#1677FF' | '#00E6C7' | '#875BFF' | '#FF6F61';
  brandPrimaryColor?: string;
  brandStrongBlue?: string;
  brandNavyColor?: string;
  brandTurquoiseColor?: string;
  brandLogoDataUrl?: string;
  fontPreference?: 'cairo' | 'jakarta' | 'mono';
  sidebarCollapsedDefault: boolean;
  defaultModel: AFHModelId | string;
  streamingEnabled: boolean;
  enterToSend: boolean;
  memoryEnabled: boolean;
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

export type ToolHonestStatus = 'working' | 'unavailable' | 'coming_soon';

export interface ToolConfigRecord {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  category: string;
  status: ToolHonestStatus;
  enabled: boolean;
  requiresAuth: boolean;
  statusReasonAr: string | null;
  statusReasonEn: string | null;
  updatedAt: string;
}

export interface AIProjectRecord {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  defaultModelId: string;
  color: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserMemoryRecord {
  id: string;
  content: string;
  category: string;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedPromptRecord {
  id: string;
  title: string;
  content: string;
  category: string;
  language: 'ar' | 'en';
  isGlobal: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: number;
  actorUid: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface UserFileRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  extractedText: string | null;
  extractionStatus: string;
  sha256: string | null;
  createdAt: string;
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  createdAt: string;
  read: boolean;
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

export type LessonSubject = 'math' | 'science' | 'social' | 'arabic' | 'english' | 'other';

export type LessonVideoStyleMode = 'whiteboard' | 'animated-images' | 'hybrid';

export type LessonAspectRatio = '9:16' | '16:9';

export type LessonVoiceId =
  | 'eg-male-tarek'
  | 'eg-male-omar'
  | 'ar-male-kareem'
  | 'eg-female-salma'
  | 'ar-female-noura';

export type LessonStageId =
  | 'analyze'
  | 'review'
  | 'comprehension'
  | 'script'
  | 'audio'
  | 'scenes'
  | 'visuals'
  | 'composite'
  | 'qa';

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface WhiteboardShape {
  kind: 'arrow' | 'circle' | 'underline' | 'box' | 'axes' | 'triangle' | 'fraction';
  x1: number; // normalized 0..100 inside stage box
  y1: number; // normalized 0..100
  x2?: number;
  y2?: number;
  r?: number;
  label?: string;
  numerator?: string;
  denominator?: string;
  color?: 'primary' | 'blue' | 'turquoise';
}

export type SimulationType =
  | 'slider-math'
  | 'drag-label'
  | 'sequence-highlight'
  | 'step-solver'
  | 'grammar-parse'
  | 'quiz-countdown';

export type SimulationPayload =
  | {
      type: 'slider-math';
      title: string;
      paramLabel: string;
      paramSymbol: string;
      min: number;
      max: number;
      unit?: string;
      formulaDisplay: string;
      relationKind: 'circle-area' | 'linear' | 'quadratic' | 'triangle' | 'percent';
      caption?: string;
    }
  | {
      type: 'drag-label';
      title: string;
      diagramKind: 'plant-cell' | 'map-nile' | 'solar-system' | 'heart' | 'water-cycle' | 'generic-boxes';
      items: Array<{
        label: string;
        startX: number; // normalized 0..100
        startY: number;
        targetX: number;
        targetY: number;
      }>;
    }
  | {
      type: 'sequence-highlight';
      title: string;
      layout: 'timeline' | 'cycle' | 'layers';
      steps: Array<{
        label: string;
        detail: string;
      }>;
    }
  | {
      type: 'step-solver';
      title: string;
      isAiGeneratedExample?: boolean;
      expressionOriginal: string;
      steps: Array<{
        stepText: string;
        note?: string;
      }>;
      finalAnswer: string;
      mathVerified?: boolean;
    }
  | {
      type: 'grammar-parse';
      title: string;
      tokens: Array<{
        word: string;
        role: string;
        colorRole: 'primary' | 'blue' | 'turquoise' | 'navy';
      }>;
    }
  | {
      type: 'quiz-countdown';
      title: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      thinkSeconds: number;
      mathVerified?: boolean;
    };

export interface ScientificReviewEntry {
  id: string;
  category: 'definition' | 'formula' | 'calculation' | 'spelling' | 'fact';
  originalText: string;
  issue: string;
  correction: string;
  applied: boolean;
}

export interface QualityReportEntry {
  id: string;
  sceneIndex?: number;
  stage: string;
  severity: 'info' | 'fallback' | 'warning' | 'fixed';
  message: string;
  fallbackUsed?: string;
  retryCount?: number;
}

export interface WorkedExampleBlock {
  id: string;
  source: 'textbook' | 'ai-generated';
  label: string;
  prompt: string;
  steps: string[];
  answer: string;
  mathVerified?: boolean;
}

export interface LessonQuizItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  thinkSeconds: number;
  mathVerified?: boolean;
}

export interface LessonAttachmentInput {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  purpose: 'source' | 'qa' | 'reference';
}

export interface LessonInputConfig {
  subject: LessonSubject;
  lessonTitle: string;
  gradeLevel: string;
  sourceText: string;
  extraNotes: string;
  strictAdherence: boolean;
  aspectRatio: LessonAspectRatio;
  videoStyleMode: LessonVideoStyleMode;
  voiceId: LessonVoiceId;
  fps: 30;
  sourceAttachments: LessonAttachmentInput[];
  qaAttachments: LessonAttachmentInput[];
  referenceAttachments: LessonAttachmentInput[];
}

export interface CostEstimateSummary {
  llmRequests: number;
  ttsRequests: number;
  imageRequests: number;
  videoRequests: number;
  totalRequests: number;
  estimatedScenes: number;
  estimatedDurationSec: number;
  estimatedCostUsd: number;
  freeTierSummary: string;
  notes: string[];
}

export interface LessonStageProgress {
  id: LessonStageId;
  order: number;
  titleAr: string;
  status: 'pending' | 'running' | 'completed' | 'warning' | 'error';
  detail?: string;
  retryCount?: number;
}

export interface VideoQACheckResult {
  passed: boolean;
  checks: Array<{
    id: string;
    labelAr: string;
    passed: boolean;
    detail: string;
  }>;
}

export interface AutomatedLessonRunResult {
  videoUrl: string;
  videoBlobSizeBytes: number;
  videoMimeType: string;
  fileName: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  project: ProjectState;
  analysisSummary: {
    headings: string[];
    definitionsCount: number;
    lawsCount: number;
    comprehensionKeys: string[];
  };
  scientificReview: ScientificReviewEntry[];
  workedExamples: WorkedExampleBlock[];
  quizzes: LessonQuizItem[];
  qualityReport: QualityReportEntry[];
  qaValidation: VideoQACheckResult;
}


