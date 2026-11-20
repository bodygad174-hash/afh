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
  | 'educational'
  | 'promo'
  | 'reels'
  | 'story'
  | 'corporate'
  | 'outro';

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
  icon: IconId;
  customStrokes?: CustomStroke[];
  customSketchLabel?: string;
  customImageDataUrl?: string;
  layout: SceneLayout;
  showDivider: boolean;
  holdAtEnd?: boolean;
  autoDuration?: boolean;
  direction: TextDirection;
  headlineColor: ColorRole;
  sublineColor: ColorRole;
  durationSec: number;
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
  showFrameLines: boolean;
  penSpeed: number; // 0.7 to 1.5
  sleeveColor: string;
}

export interface ProjectState {
  title: string;
  brand: BrandConfig;
  scenes: Scene[];
  voiceProvider: VoiceProvider;
  defaultVoice: VoiceName;
  elevenLabsVoiceId: string;
}
