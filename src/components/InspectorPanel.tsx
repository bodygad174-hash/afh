import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  Download,
  Loader2,
  Mic,
  Music,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { ICON_LIST } from '../engine/icons';
import { MUSIC_LIBRARY, synthesizeTrackAudioBuffer } from '../engine/musicLibrary';
import { getCanvasDimensions, getEffectiveSceneDuration } from '../engine/timeline';
import {
  blobToBase64,
  computeAudioBlobDurationSec,
  formatMicrophoneError,
  normalizeAudioMimeType,
  pickSupportedAudioRecorderMime,
} from '../utils/audioUtils';
import type { LayoutMode } from '../utils/layoutMode';
import type {
  AspectRatio,
  BrandConfig,
  BrandProfile,
  CaptionStyle,
  ColorRole,
  ElevenLabsVoiceOption,
  HandActionType,
  IconId,
  ImageRevealMode,
  MusicTrackId,
  ProjectState,
  Scene,
  SceneLayout,
  TextDirection,
  TransitionType,
  VideoStyle,
  VoiceName,
  VoiceProvider,
} from '../types/studio';

export type InspectorTab = 'scene' | 'brand' | 'voice';

interface InspectorPanelProps {
  layoutMode?: LayoutMode;
  activeTabOverride?: InspectorTab;
  onTabChange?: (tab: InspectorTab) => void;
  hideTabBar?: boolean;
  scene: Scene | undefined;
  brand: BrandConfig;
  brandProfiles: BrandProfile[];
  voiceProvider: VoiceProvider;
  defaultVoice: VoiceName;
  elevenLabsVoiceId: string;
  elevenLabsVoices: ElevenLabsVoiceOption[];
  elevenLabsConfigured: boolean;
  musicTrackId: MusicTrackId;
  musicVolume: number;
  customMusicDataUrl?: string;
  customMusicName?: string;
  onUpdateProject: (patch: Partial<ProjectState>) => void;
  onUpdateScene: (sceneId: string, patch: Partial<Scene>) => void;
  onUpdateBrand: (patch: Partial<BrandConfig>) => void;
  onAddScene?: () => void;
  onSaveBrandProfile: (name: string) => void;
  onApplyBrandProfile: (profile: BrandProfile) => void;
  onDeleteBrandProfile: (profileId: string) => void;
  onChangeVoiceProvider: (provider: VoiceProvider) => void;
  onChangeVoice: (voice: VoiceName) => void;
  onChangeElevenLabsVoice: (voiceId: string) => void;
  onRefreshElevenLabsVoices: () => Promise<void>;
  onGenerateSceneAudio: (sceneId: string) => Promise<void>;
  onGenerateAllAudio: () => Promise<void>;
  onGenerateSceneSketch: (sceneId: string, prompt: string) => Promise<void>;
  generatingAudioSceneId: string | null;
  isBatchGeneratingAudio: boolean;
  isGeneratingSketch: boolean;
  sketchError: string | null;
  audioError: string | null;
}

const GEMINI_VOICE_OPTIONS: Array<{ id: VoiceName; label: string }> = [
  { id: 'Charon', label: 'Charon — صوت رجالي دافئ وواضح' },
  { id: 'Fenrir', label: 'Fenrir — صوت رجالي عميق ورصين' },
  { id: 'Puck', label: 'Puck — صوت شبابي حيوي' },
  { id: 'Kore', label: 'Kore — صوت نسائي احترافي' },
  { id: 'Zephyr', label: 'Zephyr — صوت نسائي هادئ' },
];

const LAYOUT_OPTIONS: Array<{ id: SceneLayout; label: string }> = [
  { id: 'text-top-icon-bottom', label: 'نص بالأعلى + رسمة' },
  { id: 'icon-top-text-bottom', label: 'رسمة بالأعلى + نص' },
  { id: 'logo-top-text-bottom', label: 'الشعار + نص' },
  { id: 'text-only', label: 'نص فقط' },
];

const COLOR_PALETTES = [
  { name: 'هوية AFH AI (Royal Blue & Coral)', primary: '#2A3890', accent: '#FF6F61' },
  { name: 'أزرق تركواز متوهج', primary: '#1746D1', accent: '#00BFB2' },
  { name: 'داكن تقني', primary: '#0F2B46', accent: '#13879A' },
  { name: 'زمردي حديث', primary: '#2D3748', accent: '#10B981' },
];

const ASPECT_PRESETS: Array<{ id: AspectRatio; label: string; sub: string }> = [
  { id: '9:16', label: '9:16 عمودي', sub: '1080×1920' },
  { id: '16:9', label: '16:9 يوتيوب', sub: '1280×720' },
  { id: '1:1', label: '1:1 مربع', sub: '1080×1080' },
  { id: '4:5', label: '4:5 بوست', sub: '1080×1350' },
  { id: '4:3', label: '4:3 عرض', sub: '1440×1080' },
  { id: '21:9', label: '21:9 سينمائي', sub: '1920×820' },
  { id: 'custom', label: 'مقاس مخصص', sub: 'أي طول وعرض' },
];

const VIDEO_STYLE_OPTIONS: Array<{ id: VideoStyle; label: string; showPenDefault: boolean }> = [
  { id: 'whiteboard', label: 'وايت بورد أبيض', showPenDefault: true },
  { id: 'blackboard', label: 'سبورة تعليمية', showPenDefault: true },
  { id: 'grid-notebook', label: 'دفتر مربعات', showPenDefault: true },
  { id: 'motion-gradient', label: 'موشن جرافيك', showPenDefault: false },
  { id: 'dark-promo', label: 'إعلاني داكن', showPenDefault: false },
  { id: 'kinetic-typography', label: 'تايبوجرافي ريلز', showPenDefault: false },
];

const TRANSITION_OPTIONS: Array<{ id: TransitionType; label: string }> = [
  { id: 'fade', label: 'تلاشي ناعم (Fade)' },
  { id: 'slide-left', label: 'انزلاق لليسار' },
  { id: 'slide-right', label: 'انزلاق لليمين' },
  { id: 'slide-up', label: 'انزلاق للأعلى' },
  { id: 'zoom-in', label: 'تكبير للداخل (Zoom In)' },
  { id: 'zoom-out', label: 'تصغير (Zoom Out)' },
  { id: 'wipe', label: 'مسح جانبي (Wipe)' },
  { id: 'none', label: 'بدون انتقال' },
];

const SPEED_PRESETS = [
  { value: 0.6, label: 'بطيء 0.6x' },
  { value: 1.0, label: 'عادي 1.0x' },
  { value: 1.6, label: 'سريع 1.6x' },
  { value: 2.4, label: 'خاطف 2.4x' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  layoutMode = 'desktop',
  activeTabOverride,
  onTabChange,
  hideTabBar = false,
  scene,
  brand,
  brandProfiles,
  voiceProvider,
  defaultVoice,
  elevenLabsVoiceId,
  elevenLabsVoices,
  elevenLabsConfigured,
  musicTrackId,
  musicVolume,
  customMusicDataUrl,
  customMusicName,
  onUpdateProject,
  onUpdateScene,
  onUpdateBrand,
  onAddScene,
  onSaveBrandProfile,
  onApplyBrandProfile,
  onDeleteBrandProfile,
  onChangeVoiceProvider,
  onChangeVoice,
  onChangeElevenLabsVoice,
  onRefreshElevenLabsVoices,
  onGenerateSceneAudio,
  onGenerateAllAudio,
  onGenerateSceneSketch,
  generatingAudioSceneId,
  isBatchGeneratingAudio,
  isGeneratingSketch,
  sketchError,
  audioError,
}) => {
  const [internalTab, setInternalTab] = useState<InspectorTab>('scene');
  const activeTab = activeTabOverride ?? internalTab;
  const setActiveTab = (next: InspectorTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [sketchPrompt, setSketchPrompt] = useState('');
  const [profileNameInput, setProfileNameInput] = useState(brand.brandProfileName || '');
  const [previewTrackId, setPreviewTrackId] = useState<MusicTrackId | null>(null);
  const [isRecordingSceneMic, setIsRecordingSceneMic] = useState(false);
  const [sceneMicError, setSceneMicError] = useState<string | null>(null);

  const musicPreviewCtxRef = useRef<AudioContext | null>(null);
  const musicPreviewSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const sceneRecorderRef = useRef<MediaRecorder | null>(null);
  const sceneStreamRef = useRef<MediaStream | null>(null);
  const sceneChunksRef = useRef<BlobPart[]>([]);

  const stopSceneMicStream = () => {
    if (sceneRecorderRef.current && sceneRecorderRef.current.state !== 'inactive') {
      try {
        sceneRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    sceneRecorderRef.current = null;
    if (sceneStreamRef.current) {
      sceneStreamRef.current.getTracks().forEach((t) => t.stop());
      sceneStreamRef.current = null;
    }
  };

  const stopMusicPreview = () => {
    if (musicPreviewSrcRef.current) {
      try {
        musicPreviewSrcRef.current.stop();
      } catch {
        // ignore
      }
      musicPreviewSrcRef.current = null;
    }
    setPreviewTrackId(null);
  };

  useEffect(() => {
    return () => {
      stopMusicPreview();
      stopSceneMicStream();
      if (musicPreviewCtxRef.current && musicPreviewCtxRef.current.state !== 'closed') {
        musicPreviewCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'voice') {
      stopMusicPreview();
      if (isRecordingSceneMic) {
        stopSceneMicStream();
        setIsRecordingSceneMic(false);
      }
    }
  }, [activeTab, isRecordingSceneMic]);

  const toggleSceneMicRecording = async () => {
    if (!scene) return;
    setSceneMicError(null);

    if (isRecordingSceneMic) {
      if (sceneRecorderRef.current && sceneRecorderRef.current.state !== 'inactive') {
        sceneRecorderRef.current.stop();
      } else {
        stopSceneMicStream();
        setIsRecordingSceneMic(false);
      }
      return;
    }

    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setSceneMicError('المتصفح الحالي لا يدعم تسجيل الصوت من الميكروفون.');
      return;
    }

    try {
      const targetSceneId = scene.id;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      sceneStreamRef.current = stream;
      const mime = pickSupportedAudioRecorderMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      sceneChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) sceneChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const rawMime = recorder.mimeType || mime || 'audio/webm';
        const blob = new Blob(sceneChunksRef.current, { type: rawMime });
        if (sceneStreamRef.current) {
          sceneStreamRef.current.getTracks().forEach((t) => t.stop());
          sceneStreamRef.current = null;
        }
        sceneRecorderRef.current = null;
        setIsRecordingSceneMic(false);

        if (blob.size < 300) {
          setSceneMicError('لم يتم التقاط صوت كافٍ في التسجيل.');
          return;
        }
        try {
          const [audioBase64, measuredDuration] = await Promise.all([
            blobToBase64(blob),
            computeAudioBlobDurationSec(blob),
          ]);
          onUpdateScene(targetSceneId, {
            audioBase64,
            audioMimeType: normalizeAudioMimeType(rawMime),
            audioDurationSec: measuredDuration,
          });
        } catch (err) {
          setSceneMicError(formatMicrophoneError(err));
        }
      };

      sceneRecorderRef.current = recorder;
      setIsRecordingSceneMic(true);
      recorder.start(250);
    } catch (err) {
      stopSceneMicStream();
      setIsRecordingSceneMic(false);
      setSceneMicError(formatMicrophoneError(err));
    }
  };

  const toggleMusicPreview = async (trackId: MusicTrackId) => {
    if (previewTrackId === trackId) {
      stopMusicPreview();
      return;
    }
    stopMusicPreview();
    if (trackId === 'none') return;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!musicPreviewCtxRef.current || musicPreviewCtxRef.current.state === 'closed') {
        musicPreviewCtxRef.current = new AudioCtx();
      }
      const ctx = musicPreviewCtxRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      let buffer: AudioBuffer | null = null;
      if (trackId === 'custom') {
        if (!customMusicDataUrl) return;
        const res = await fetch(customMusicDataUrl);
        const arr = await res.arrayBuffer();
        buffer = await ctx.decodeAudioData(arr);
      } else {
        buffer = synthesizeTrackAudioBuffer(ctx, trackId);
      }

      const gain = ctx.createGain();
      gain.gain.value = Math.max(0.15, Math.min(1, musicVolume || 0.4));
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      musicPreviewSrcRef.current = src;
      setPreviewTrackId(trackId);
    } catch {
      stopMusicPreview();
    }
  };

  const handleFileDataUrl = (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (dataUrl: string, fileName?: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result, file.name);
    };
    reader.readAsDataURL(file);
  };

  const playSceneAudioPreview = (audioBase64: string, mime = 'audio/wav') => {
    const audio = new Audio(`data:${mime};base64,${audioBase64}`);
    audio.play().catch(() => {});
  };

  const effectiveDur = scene ? getEffectiveSceneDuration(scene) : 4.0;
  const effectiveSceneTransition: TransitionType =
    scene?.transition ?? brand.defaultTransition ?? 'fade';
  const defaultTransitionLabel =
    TRANSITION_OPTIONS.find((t) => t.id === (brand.defaultTransition ?? 'fade'))?.label ??
    'تلاشي ناعم';

  const wrapperClass =
    layoutMode === 'desktop'
      ? 'w-full lg:w-[340px] xl:w-[360px] bg-white dark:bg-[#0F1B2E] border-s border-[#CBD5E1] dark:border-slate-800 flex flex-col shrink-0 overflow-hidden'
      : layoutMode === 'tablet'
        ? 'w-full flex-1 min-h-0 bg-white dark:bg-[#0F1B2E] flex flex-col overflow-hidden'
        : 'w-full bg-white dark:bg-[#162033] rounded-xl border border-[#CBD5E1] dark:border-slate-700 flex flex-col overflow-hidden';

  return (
    <aside
      aria-label="خصائص المشهد والهوية والصوت"
      className={wrapperClass}
    >
      {/* Segmented Tabs */}
      {!hideTabBar && (
        <div className="p-3 border-b border-[#CBD5E1] dark:border-slate-800">
          <div role="tablist" className="grid grid-cols-3 gap-1 p-1 bg-[#EDF2F7] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-lg">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'scene'}
              onClick={() => setActiveTab('scene')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'scene'
                  ? 'bg-white text-[#2A3890] shadow-xs border-b-2 border-[#FF6F61]'
                  : 'text-[#2D3748] hover:text-[#2A3890]'
              }`}
            >
              المشهد والصور
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'brand'}
              onClick={() => setActiveTab('brand')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'brand'
                  ? 'bg-white text-[#2A3890] shadow-xs border-b-2 border-[#FF6F61]'
                  : 'text-[#2D3748] hover:text-[#2A3890]'
              }`}
            >
              الهوية وأداة الرسم
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'voice'}
              onClick={() => setActiveTab('voice')}
              className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'voice'
                  ? 'bg-white text-[#2A3890] shadow-xs border-b-2 border-[#FF6F61]'
                  : 'text-[#2D3748] hover:text-[#2A3890]'
              }`}
            >
              الصوت والموسيقى
            </button>
          </div>
        </div>
      )}

      {/* Tab Body */}
      <div className={`flex-1 space-y-3.5 p-3.5 ${layoutMode === 'mobile' ? '' : 'overflow-y-auto'}`}>
        {activeTab === 'scene' && !scene && (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F6F8FA] p-5 text-center space-y-3">
            <p className="text-xs font-bold text-[#2A3890]">
              لا يوجد مشهد محدد حالياً (0 مشاهد)
            </p>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              أضف مشهداً جديداً أو استخدم مساعد الذكاء الاصطناعي لتعديل نصوصه وصوره وتأثيراته من هنا.
            </p>
            {onAddScene && (
              <button
                type="button"
                onClick={onAddScene}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#FF6F61]" />
                <span>إضافة أول مشهد</span>
              </button>
            )}
          </div>
        )}

        {activeTab === 'scene' && scene && (
          <>
            {/* Headline */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="scene-headline" className="text-xs font-bold text-[#2A3890]">
                  العنوان الرئيسي
                </label>
                <div className="flex items-center gap-1">
                  {(['primary', 'accent'] as ColorRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => onUpdateScene(scene.id, { headlineColor: role })}
                      className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                        scene.headlineColor === role
                          ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890] font-semibold'
                          : 'border-[#CBD5E1] text-[#2D3748]'
                      }`}
                    >
                      {role === 'primary' ? 'أساسي' : 'مميز'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="scene-headline"
                type="text"
                value={scene.headline}
                onChange={(e) => onUpdateScene(scene.id, { headline: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              />
            </div>

            {/* Subline */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="scene-subline" className="text-xs font-bold text-[#2A3890]">
                  العنوان الفرعي (اختياري)
                </label>
                <div className="flex items-center gap-1">
                  {(['primary', 'accent'] as ColorRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => onUpdateScene(scene.id, { sublineColor: role })}
                      className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                        scene.sublineColor === role
                          ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890] font-semibold'
                          : 'border-[#CBD5E1] text-[#2D3748]'
                      }`}
                    >
                      {role === 'primary' ? 'أساسي' : 'مميز'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="scene-subline"
                type="text"
                value={scene.subline}
                onChange={(e) => onUpdateScene(scene.id, { subline: e.target.value })}
                placeholder="اتركه فارغاً لسطر واحد فقط"
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#2D3748] placeholder:text-slate-400 focus:border-[#FF6F61] focus:outline-none"
              />
            </div>

            {/* Contact Callout */}
            <div className="space-y-1">
              <label htmlFor="scene-callout" className="text-xs font-bold text-[#2A3890]">
                بطاقة تواصل / رقم هاتف (اختياري)
              </label>
              <input
                id="scene-callout"
                type="text"
                value={scene.callout || ''}
                onChange={(e) => onUpdateScene(scene.id, { callout: e.target.value })}
                placeholder="مثال: للتواصل والحجز: 01030133360"
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm text-[#2D3748] placeholder:text-slate-400 focus:border-[#FF6F61] focus:outline-none"
              />
            </div>

            {/* Layout */}
            <div className="space-y-1">
              <span className="block text-xs font-bold text-[#2A3890]">تخطيط المشهد</span>
              <div className="grid grid-cols-2 gap-1.5">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateScene(scene.id, { layout: opt.id })}
                    className={`px-2 py-1.5 rounded-lg border text-xs font-medium text-center transition-colors cursor-pointer ${
                      scene.layout === opt.id
                        ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890] font-semibold'
                        : 'border-[#CBD5E1] text-[#2D3748] hover:bg-[#F6F8FA]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Vector Sketch + Custom Image Upload */}
            {scene.layout !== 'text-only' && (
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <span className="block text-xs font-bold text-[#2A3890]">
                  توليد رسمة ذكية بالذكاء الاصطناعي أو رفع صورة
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="وصف الرسمة المطلوبة بالذكاء الاصطناعي"
                    value={sketchPrompt}
                    onChange={(e) => setSketchPrompt(e.target.value)}
                    placeholder="مثال: ميكروسكوب، كاميرا، سبورة..."
                    className="flex-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#2D3748] placeholder:text-slate-400 focus:border-[#FF6F61] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!sketchPrompt.trim() || isGeneratingSketch}
                    onClick={() => onGenerateSceneSketch(scene.id, sketchPrompt.trim())}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-50 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    {isGeneratingSketch ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF6F61]" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#FF6F61]" />
                    )}
                    <span>رسم</span>
                  </button>
                </div>

                {sketchError && (
                  <p role="alert" className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1">
                    {sketchError}
                  </p>
                )}

                {scene.customStrokes && scene.customStrokes.length > 0 && (
                  <div className="flex items-center justify-between text-xs bg-[#F6F8FA] border border-[#CBD5E1] rounded-lg px-2.5 py-1.5">
                    <span className="font-medium text-[#2A3890] truncate">
                      رسمة مخصصة: {scene.customSketchLabel || 'تم التوليد'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateScene(scene.id, {
                          customStrokes: undefined,
                          customSketchLabel: undefined,
                        })
                      }
                      className="text-red-600 hover:underline text-[11px] cursor-pointer"
                    >
                      إزالة
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] hover:bg-[#F6F8FA] text-xs font-medium text-[#2A3890] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span>رفع صورة لهذا المشهد</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileDataUrl(e, (dataUrl) =>
                          onUpdateScene(scene.id, {
                            customImageDataUrl: dataUrl,
                            customVideoDataUrl: undefined,
                            customVideoName: undefined,
                          })
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                  {scene.customImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateScene(scene.id, { customImageDataUrl: undefined })}
                      aria-label="إزالة صورة المشهد"
                      className="p-1.5 rounded-lg border border-[#CBD5E1] text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Imported Video Clip + Original Audio Preservation */}
                <div className="rounded-lg bg-[#F6F8FA] border border-[#CBD5E1] p-2.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-[11px] font-semibold text-[#2A3890] cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#13879A]" />
                      <span>
                        {scene.customVideoDataUrl ? 'تغيير مقطع الفيديو المرفق' : 'إرفاق مقطع فيديو للمشهد (MP4/WebM)'}
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={(e) =>
                          handleFileDataUrl(e, (dataUrl, fileName) =>
                            onUpdateScene(scene.id, {
                              customVideoDataUrl: dataUrl,
                              customVideoName: fileName || 'فيديو مرفق',
                              preserveVideoAudio: scene.preserveVideoAudio ?? true,
                              videoAudioVolume: scene.videoAudioVolume ?? 1,
                              customImageDataUrl: undefined,
                            })
                          )
                        }
                        className="sr-only"
                      />
                    </label>
                    {scene.customVideoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateScene(scene.id, {
                            customVideoDataUrl: undefined,
                            customVideoName: undefined,
                          })
                        }
                        aria-label="إزالة الفيديو المرفق"
                        className="p-1.5 rounded-md border border-[#CBD5E1] bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {scene.customVideoDataUrl && (
                    <div className="space-y-2 pt-1 border-t border-[#E2E8F0]">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#2A3890] truncate">
                          {scene.customVideoName || 'فيديو مرفق'}
                        </span>
                        <span className="font-mono-tabular text-[#10B981] shrink-0">
                          {scene.preserveVideoAudio === false ? 'مكتوم' : 'صوت محفوظ'}
                        </span>
                      </div>
                      <label className="flex items-center justify-between gap-2 text-[11px] text-[#2D3748] cursor-pointer">
                        <span className="font-semibold">الحفاظ على الصوت الأصلي للفيديو المرفق</span>
                        <input
                          type="checkbox"
                          checked={scene.preserveVideoAudio !== false}
                          onChange={(e) =>
                            onUpdateScene(scene.id, { preserveVideoAudio: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#13879A] cursor-pointer"
                        />
                      </label>
                      {scene.preserveVideoAudio !== false && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span>مستوى الصوت الأصلي للفيديو</span>
                            <span className="font-mono-tabular font-semibold text-[#13879A]">
                              {Math.round((scene.videoAudioVolume ?? 1) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            dir="ltr"
                            value={scene.videoAudioVolume ?? 1}
                            onChange={(e) =>
                              onUpdateScene(scene.id, { videoAudioVolume: Number(e.target.value) })
                            }
                            className="w-full accent-[#13879A] cursor-pointer"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Before/After & Reveal Mode */}
                <div className="rounded-lg bg-[#F6F8FA] border border-[#CBD5E1] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="scene-reveal-mode" className="text-[11px] font-bold text-[#2A3890]">
                      أسلوب رسم الصورة
                    </label>
                    <select
                      id="scene-reveal-mode"
                      value={scene.imageRevealMode || 'outline-then-color'}
                      onChange={(e) =>
                        onUpdateScene(scene.id, {
                          imageRevealMode: e.target.value as ImageRevealMode,
                        })
                      }
                      className="rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                    >
                      <option value="outline-then-color">مخطط أولي ثم تلوين</option>
                      <option value="before-after">قبل الرسم ← بعد الرسم</option>
                      <option value="standard">كشف تدريجي مباشر</option>
                    </select>
                  </div>

                  {(scene.imageRevealMode === 'before-after' || Boolean(scene.beforeImageDataUrl)) && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-dashed border-[#FF6F61]/60 bg-white hover:bg-[#FF6F61]/5 text-[11px] font-medium text-[#2A3890] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#FF6F61]" />
                        <span>
                          {scene.beforeImageDataUrl ? 'تغيير صورة قبل الرسم' : 'رفع صورة قبل الرسم / المرجع'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleFileDataUrl(e, (dataUrl) =>
                              onUpdateScene(scene.id, {
                                beforeImageDataUrl: dataUrl,
                                imageRevealMode: 'before-after',
                              })
                            )
                          }
                          className="sr-only"
                        />
                      </label>
                      {scene.beforeImageDataUrl && (
                        <button
                          type="button"
                          onClick={() => onUpdateScene(scene.id, { beforeImageDataUrl: undefined })}
                          aria-label="إزالة صورة قبل الرسم"
                          className="p-1.5 rounded-md border border-[#CBD5E1] bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Built-in Vector Icon Picker */}
                <span className="block text-xs font-bold text-[#2A3890] pt-1">
                  أو اختر أيقونة جاهزة
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {ICON_LIST.map((icon) => (
                    <button
                      key={icon.id}
                      type="button"
                      onClick={() =>
                        onUpdateScene(scene.id, {
                          icon: icon.id as IconId,
                          customStrokes: undefined,
                          customImageDataUrl: undefined,
                        })
                      }
                      className={`p-1.5 rounded-lg border flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
                        !scene.customStrokes?.length &&
                        !scene.customImageDataUrl &&
                        scene.icon === icon.id
                          ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                          : 'border-[#CBD5E1] text-[#2D3748] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      <svg viewBox="0 0 100 100" className="w-6 h-6" aria-hidden="true">
                        {icon.strokes.map((st, idx) => (
                          <polyline
                            key={idx}
                            fill="none"
                            stroke={st.color === 'accent' ? brand.accentColor : brand.primaryColor}
                            strokeWidth={st.width ?? 3}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={st.points.map(([x, y]) => `${x},${y}`).join(' ')}
                          />
                        ))}
                      </svg>
                      <span className="text-[10px] font-medium truncate max-w-full">
                        {icon.labelAr}
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, {
                        icon: 'none',
                        customStrokes: undefined,
                        customImageDataUrl: undefined,
                      })
                    }
                    className={`p-1.5 rounded-lg border flex flex-col items-center justify-center text-[11px] font-medium cursor-pointer ${
                      scene.icon === 'none'
                        ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                        : 'border-[#CBD5E1] text-slate-600 hover:bg-[#F6F8FA]'
                    }`}
                  >
                    بدون أيقونة
                  </button>
                </div>
              </div>
            )}

            {/* Divider + Hold + Auto Duration */}
            <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between">
                <label htmlFor="scene-divider" className="text-xs font-bold text-[#2A3890]">
                  رسم خط فاصل تحت النص
                </label>
                <input
                  id="scene-divider"
                  type="checkbox"
                  checked={scene.showDivider}
                  onChange={(e) => onUpdateScene(scene.id, { showDivider: e.target.checked })}
                  className="w-4 h-4 accent-[#2A3890] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="scene-hold-end" className="text-xs font-bold text-[#2A3890]">
                  تثبيت اللوحة النهائية بدون تلاشي
                </label>
                <input
                  id="scene-hold-end"
                  type="checkbox"
                  checked={Boolean(scene.holdAtEnd)}
                  onChange={(e) => onUpdateScene(scene.id, { holdAtEnd: e.target.checked })}
                  className="w-4 h-4 accent-[#2A3890] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="scene-auto-duration" className="text-xs font-bold text-[#2A3890]">
                  مدة تلقائية حسب النص والصوت
                </label>
                <input
                  id="scene-auto-duration"
                  type="checkbox"
                  checked={scene.autoDuration !== false}
                  onChange={(e) =>
                    onUpdateScene(scene.id, {
                      autoDuration: e.target.checked,
                      durationSec: effectiveDur,
                    })
                  }
                  className="w-4 h-4 accent-[#2A3890] cursor-pointer"
                />
              </div>

              {scene.autoDuration === false ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="scene-duration" className="font-bold text-[#2A3890]">
                      مدة يدوية
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#FF6F61]">
                      {scene.durationSec.toFixed(1)}s
                    </span>
                  </div>
                  <input
                    id="scene-duration"
                    type="range"
                    min={1.8}
                    max={25.0}
                    step={0.1}
                    dir="ltr"
                    value={scene.durationSec}
                    onChange={(e) =>
                      onUpdateScene(scene.id, { durationSec: Number(e.target.value) })
                    }
                    className="w-full accent-[#FF6F61] cursor-pointer"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-[#2D3748] bg-[#F6F8FA] rounded-lg px-2.5 py-1.5 border border-[#CBD5E1]">
                  <span>المدة المحسوبة تلقائياً:</span>
                  <span className="font-mono-tabular font-bold text-[#2A3890]">
                    {effectiveDur.toFixed(1)}s
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <label htmlFor="scene-direction" className="text-xs font-bold text-[#2A3890]">
                  اتجاه الكتابة والرسم
                </label>
                <select
                  id="scene-direction"
                  value={scene.direction}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { direction: e.target.value as TextDirection })
                  }
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                >
                  <option value="auto">تلقائي</option>
                  <option value="rtl">عربي (يمين لليسار)</option>
                  <option value="ltr">إنجليزي (يسار لليمين)</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="scene-hand-action" className="text-xs font-bold text-[#2A3890]">
                  فعل اليد والحركة
                </label>
                <select
                  id="scene-hand-action"
                  value={scene.handAction || 'auto'}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { handAction: e.target.value as HandActionType })
                  }
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                >
                  <option value="auto">تلقائي ذكي</option>
                  <option value="write-and-draw">كتابة ورسم متزامن</option>
                  <option value="sketch-then-color">تخطيط سريع ثم تلوين</option>
                  <option value="point-and-highlight">إشارة وإبراز العنصر</option>
                </select>
              </div>
            </div>

            {/* Scene Transition & Per-Scene Drawing Speed */}
            <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
              <div className="space-y-1.5">
                <label htmlFor="scene-transition" className="block text-xs font-bold text-[#2A3890]">
                  التأثير الانتقالي لدخول المشهد
                </label>
                <select
                  id="scene-transition"
                  value={scene.transition ?? ''}
                  onChange={(e) =>
                    onUpdateScene(scene.id, {
                      transition: e.target.value ? (e.target.value as TransitionType) : undefined,
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                >
                  <option value="">افتراضي المشروع ({defaultTransitionLabel})</option>
                  {TRANSITION_OPTIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>

              {effectiveSceneTransition !== 'none' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="scene-transition-dur" className="font-bold text-[#2A3890]">
                      مدة الانتقال
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#FF6F61]">
                      {(scene.transitionDurationSec ?? 0.45).toFixed(2)}s
                    </span>
                  </div>
                  <input
                    id="scene-transition-dur"
                    type="range"
                    min={0.2}
                    max={1.2}
                    step={0.05}
                    dir="ltr"
                    value={scene.transitionDurationSec ?? 0.45}
                    onChange={(e) =>
                      onUpdateScene(scene.id, { transitionDurationSec: Number(e.target.value) })
                    }
                    className="w-full accent-[#FF6F61] cursor-pointer"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="scene-pen-speed" className="font-bold text-[#2A3890]">
                    سرعة الرسم لهذا المشهد
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular font-semibold text-[#FF6F61]">
                      {(scene.penSpeed ?? brand.penSpeed).toFixed(1)}x
                      {scene.penSpeed === undefined ? ' (عام)' : ''}
                    </span>
                    {scene.penSpeed !== undefined && (
                      <button
                        type="button"
                        onClick={() => onUpdateScene(scene.id, { penSpeed: undefined })}
                        className="text-[11px] text-[#2A3890] hover:text-[#FF6F61] underline cursor-pointer"
                      >
                        تلقائي
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="scene-pen-speed"
                  type="range"
                  min={0.3}
                  max={3.0}
                  step={0.1}
                  dir="ltr"
                  value={scene.penSpeed ?? brand.penSpeed}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { penSpeed: Number(e.target.value) })
                  }
                  className="w-full accent-[#FF6F61] cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-1">
                  {SPEED_PRESETS.map((sp) => (
                    <button
                      key={sp.value}
                      type="button"
                      onClick={() => onUpdateScene(scene.id, { penSpeed: sp.value })}
                      className={`py-1 rounded border text-[10px] font-semibold cursor-pointer ${
                        Math.abs((scene.penSpeed ?? brand.penSpeed) - sp.value) < 0.05
                          ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                          : 'border-[#CBD5E1] text-[#2D3748] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'brand' && (() => {
          const activeDims = getCanvasDimensions(
            brand.aspectRatio,
            brand.customWidth,
            brand.customHeight
          );
          return (
          <>
            {/* Video Style / Type */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#2A3890]">نوع وأسلوب الفيديو</span>
              <div className="grid grid-cols-2 gap-1.5">
                {VIDEO_STYLE_OPTIONS.map((st) => {
                  const isActive = (brand.videoStyle || 'whiteboard') === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        onUpdateBrand({
                          videoStyle: st.id,
                          showPenHand: st.showPenDefault,
                        })
                      }
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold text-center transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                          : 'border-[#CBD5E1] text-[#2D3748] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Any Width / Height Aspect Ratio Picker */}
            <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#2A3890]">مقاس الفيديو (أي طول وعرض)</span>
                <span dir="ltr" className="text-[11px] font-mono-tabular font-semibold text-[#FF6F61]">
                  {activeDims.width}×{activeDims.height}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ASPECT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      const nextDims = getCanvasDimensions(
                        preset.id,
                        brand.customWidth || activeDims.width,
                        brand.customHeight || activeDims.height
                      );
                      onUpdateBrand({
                        aspectRatio: preset.id,
                        customWidth: nextDims.width,
                        customHeight: nextDims.height,
                      });
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-start transition-colors cursor-pointer ${
                      brand.aspectRatio === preset.id
                        ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                        : 'border-[#CBD5E1] text-[#2D3748] hover:bg-[#F6F8FA]'
                    } ${preset.id === 'custom' ? 'col-span-2 flex items-center justify-between' : ''}`}
                  >
                    <span className="block text-xs font-semibold">{preset.label}</span>
                    <span dir="ltr" className="block text-[10px] font-mono-tabular text-slate-500">
                      {preset.sub}
                    </span>
                  </button>
                ))}
              </div>

              {brand.aspectRatio === 'custom' && (
                <div className="p-2.5 rounded-lg bg-[#F6F8FA] border border-[#CBD5E1] space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label htmlFor="custom-width" className="block text-[11px] font-bold text-[#2A3890]">
                        العرض (px)
                      </label>
                      <input
                        id="custom-width"
                        type="number"
                        min={320}
                        max={3840}
                        step={2}
                        dir="ltr"
                        value={brand.customWidth ?? activeDims.width}
                        onChange={(e) =>
                          onUpdateBrand({
                            aspectRatio: 'custom',
                            customWidth: Number(e.target.value) || 1080,
                          })
                        }
                        className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="custom-height" className="block text-[11px] font-bold text-[#2A3890]">
                        الطول (px)
                      </label>
                      <input
                        id="custom-height"
                        type="number"
                        min={320}
                        max={3840}
                        step={2}
                        dir="ltr"
                        value={brand.customHeight ?? activeDims.height}
                        onChange={(e) =>
                          onUpdateBrand({
                            aspectRatio: 'custom',
                            customHeight: Number(e.target.value) || 1080,
                          })
                        }
                        className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBrand({
                        aspectRatio: 'custom',
                        customWidth: activeDims.height,
                        customHeight: activeDims.width,
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span>تبديل الطول والعرض</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brand-top-title" className="text-xs font-bold text-[#2A3890]">
                عنوان الإطار العلوي
              </label>
              <input
                id="brand-top-title"
                type="text"
                dir="ltr"
                value={brand.topTitle}
                onChange={(e) => onUpdateBrand({ topTitle: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brand-bottom-title" className="text-xs font-bold text-[#2A3890]">
                العلامة المائية السفلية
              </label>
              <input
                id="brand-bottom-title"
                type="text"
                dir="ltr"
                value={brand.bottomTitle}
                onChange={(e) => onUpdateBrand({ bottomTitle: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              />
            </div>

            {/* Palettes */}
            <div className="space-y-2">
              <span className="block text-xs font-bold text-[#2A3890]">باليت الألوان</span>
              <div className="grid grid-cols-2 gap-2">
                {COLOR_PALETTES.map((pal) => (
                  <button
                    key={pal.name}
                    type="button"
                    onClick={() =>
                      onUpdateBrand({
                        primaryColor: pal.primary,
                        accentColor: pal.accent,
                        sleeveColor: pal.primary,
                      })
                    }
                    className={`flex items-center gap-2 p-2 rounded-lg border text-xs text-[#2D3748] hover:bg-[#F6F8FA] cursor-pointer ${
                      brand.primaryColor === pal.primary && brand.accentColor === pal.accent
                        ? 'border-[#FF6F61] bg-[#2A3890]/8 font-semibold'
                        : 'border-[#CBD5E1]'
                    }`}
                  >
                    <span className="flex items-center gap-1 shrink-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm"
                        style={{ backgroundColor: pal.primary }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-sm"
                        style={{ backgroundColor: pal.accent }}
                      />
                    </span>
                    <span className="truncate">{pal.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Pen Speed, Default Transition, Hand Toggle & Frame Lines */}
            <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="pen-speed" className="font-bold text-[#2A3890]">
                    سرعة الحركة والكتابة العامة
                  </label>
                  <span className="font-mono-tabular text-[#FF6F61] font-semibold">
                    {brand.penSpeed.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="pen-speed"
                  type="range"
                  min={0.3}
                  max={3.0}
                  step={0.1}
                  dir="ltr"
                  value={brand.penSpeed}
                  onChange={(e) => onUpdateBrand({ penSpeed: Number(e.target.value) })}
                  className="w-full accent-[#FF6F61] cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-1">
                  {SPEED_PRESETS.map((sp) => (
                    <button
                      key={sp.value}
                      type="button"
                      onClick={() => onUpdateBrand({ penSpeed: sp.value })}
                      className={`py-1 rounded border text-[10px] font-semibold cursor-pointer ${
                        Math.abs(brand.penSpeed - sp.value) < 0.05
                          ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                          : 'border-[#CBD5E1] text-[#2D3748] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="brand-default-transition" className="block text-xs font-bold text-[#2A3890]">
                  التأثير الانتقالي الافتراضي بين المشاهد
                </label>
                <select
                  id="brand-default-transition"
                  value={brand.defaultTransition ?? 'fade'}
                  onChange={(e) =>
                    onUpdateBrand({ defaultTransition: e.target.value as TransitionType })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                >
                  {TRANSITION_OPTIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="show-pen-hand" className="text-xs font-bold text-[#2A3890]">
                  إظهار يد الرسم أثناء الحركة
                </label>
                <input
                  id="show-pen-hand"
                  type="checkbox"
                  checked={brand.showPenHand !== false}
                  onChange={(e) => onUpdateBrand({ showPenHand: e.target.checked })}
                  className="w-4 h-4 accent-[#2A3890] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="show-frame-lines" className="text-xs font-bold text-[#2A3890]">
                  إظهار خطوط الهوية العلوية والسفلية
                </label>
                <input
                  id="show-frame-lines"
                  type="checkbox"
                  checked={brand.showFrameLines}
                  onChange={(e) => onUpdateBrand({ showFrameLines: e.target.checked })}
                  className="w-4 h-4 accent-[#2A3890] cursor-pointer"
                />
              </div>
            </div>

            {/* Official / Custom Logo */}
            <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
              <span className="block text-xs font-bold text-[#2A3890]">
                شعار العلامة الرسمي (Logo)
              </span>
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] hover:bg-[#F6F8FA] text-xs font-semibold text-[#2A3890] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>تغيير الشعار</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleFileDataUrl(e, (dataUrl) => onUpdateBrand({ logoDataUrl: dataUrl }))
                    }
                    className="sr-only"
                  />
                </label>
                {brand.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateBrand({ logoDataUrl: undefined })}
                    aria-label="إزالة الشعار المخصص"
                    className="p-2 rounded-lg border border-[#CBD5E1] text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {brand.logoDataUrl && (
                <div className="p-2 bg-[#F6F8FA] rounded-lg border border-[#CBD5E1] flex justify-center">
                  <img
                    src={brand.logoDataUrl}
                    alt="شعار AFH AI"
                    referrerPolicy="no-referrer"
                    className="max-h-20 object-contain"
                  />
                </div>
              )}
            </div>

            {/* Custom Drawing Tool / Hand PNG Upload */}
            <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
              <span className="block text-xs font-bold text-[#2A3890]">
                صورة أداة الرسم واليد المخصصة (اختياري)
              </span>
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] hover:bg-[#F6F8FA] text-xs font-semibold text-[#2A3890] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>رفع صورة الأداة (PNG)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleFileDataUrl(e, (dataUrl) =>
                        onUpdateBrand({ customPenDataUrl: dataUrl })
                      )
                    }
                    className="sr-only"
                  />
                </label>
                {brand.customPenDataUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateBrand({ customPenDataUrl: undefined })}
                    aria-label="العودة لأداة الرسم الافتراضية"
                    className="p-2 rounded-lg border border-[#CBD5E1] text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                تعمل اليد المرسومة تلقائياً بشكل افتراضي، ويمكنك رفع صورة PNG بخلفية شفافة لليد وأداة الرسم (يكون سن الأداة في الزاوية العلوية اليسرى).
              </p>
            </div>

            {/* Caption Style & Unified Style Reference */}
            <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#2A3890]">
                  أسلوب العناوين والترجمة السفلية
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'classic', label: 'كلاسيكي' },
                      { id: 'highlight-box', label: 'صندوق تمييز' },
                      { id: 'underline-marker', label: 'تحديد سفلي' },
                    ] as Array<{ id: CaptionStyle; label: string }>
                  ).map((cap) => (
                    <button
                      key={cap.id}
                      type="button"
                      onClick={() => onUpdateBrand({ captionStyle: cap.id })}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                        (brand.captionStyle || 'classic') === cap.id
                          ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                          : 'border-[#CBD5E1] text-[#2D3748] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      {cap.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#2A3890]">
                  صورة مرجعية موحدة للستايل (Style Reference)
                </span>
                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] hover:bg-[#F6F8FA] text-xs font-semibold text-[#2A3890] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span>
                      {brand.styleReferenceDataUrl ? 'تغيير مرجع الستايل' : 'رفع مرجع بصري للستايل'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileDataUrl(e, (dataUrl) =>
                          onUpdateBrand({ styleReferenceDataUrl: dataUrl })
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                  {brand.styleReferenceDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateBrand({ styleReferenceDataUrl: undefined })}
                      aria-label="إزالة مرجع الستايل"
                      className="p-2 rounded-lg border border-[#CBD5E1] text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {brand.styleReferenceDataUrl && (
                  <div className="p-2 bg-[#F6F8FA] rounded-lg border border-[#CBD5E1] flex items-center gap-2">
                    <img
                      src={brand.styleReferenceDataUrl}
                      alt="مرجع الستايل الموحد"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded object-cover border border-[#CBD5E1]"
                    />
                    <span className="text-[11px] text-[#2D3748]">
                      مُفعّل كمرجع أسلوب ولون وهوية محفوظ ضمن ملف البراند.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Reusable Brand Profile Manager */}
            <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#2A3890] flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>ملف هوية البراند المحفوظ (Brand Profile)</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(brand, null, 2)], {
                      type: 'application/json',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${(brand.brandProfileName || brand.bottomTitle || 'afh-brand')
                      .replace(/[^a-zA-Z0-9\u0600-\u06FF-_]/g, '_')}.brand.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  title="تصدير ملف البراند JSON"
                  className="inline-flex items-center gap-1 text-[11px] text-[#2A3890] hover:text-[#FF6F61] cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>تصدير</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={profileNameInput}
                  onChange={(e) => setProfileNameInput(e.target.value)}
                  placeholder="اسم الهوية (مثلاً: AFH رياضيات)"
                  aria-label="اسم ملف هوية البراند"
                  className="flex-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const cleanName =
                      profileNameInput.trim() || brand.bottomTitle || 'هوية AFH AI مخصصة';
                    onSaveBrandProfile(cleanName);
                    setProfileNameInput(cleanName);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  حفظ الهوية الحالية
                </button>
              </div>

              {brandProfiles.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {brandProfiles.map((prof) => {
                    const isApplied = brand.brandProfileName === prof.name;
                    return (
                      <div
                        key={prof.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                          isApplied
                            ? 'border-[#FF6F61] bg-[#2A3890]/8'
                            : 'border-[#CBD5E1] bg-[#F6F8FA]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex items-center gap-0.5 shrink-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: prof.brand.primaryColor }}
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: prof.brand.accentColor }}
                            />
                          </span>
                          <span className="font-semibold text-[#2A3890] truncate">{prof.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onApplyBrandProfile(prof);
                              setProfileNameInput(prof.name);
                            }}
                            aria-label={`تطبيق هوية ${prof.name}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-[#CBD5E1] hover:border-[#FF6F61] text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                          >
                            {isApplied && <Check className="w-3 h-3 text-[#10B981]" />}
                            <span>تطبيق</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteBrandProfile(prof.id)}
                            aria-label={`حذف هوية ${prof.name}`}
                            className="p-1 rounded border border-[#CBD5E1] bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
          );
        })()}

        {activeTab === 'voice' && (
          <>
            {!scene && (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F6F8FA] p-4 text-center space-y-2">
                <p className="text-xs font-bold text-[#2A3890]">
                  أضف مشهداً لتوليد التعليق الصوتي له
                </p>
                <p className="text-[11px] text-slate-600">
                  يمكنك الآن اختيار الموسيقى الخلفية وضبط مستواها مسبقاً أو إضافة أول مشهد للبدء بالتعليق.
                </p>
                {onAddScene && (
                  <button
                    type="button"
                    onClick={onAddScene}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span>إضافة مشهد</span>
                  </button>
                )}
              </div>
            )}

            {scene && (
              <>
            {/* Voice Provider Toggle */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#2A3890]">محرك التعليق الصوتي</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EDF2F7] border border-[#E2E8F0] rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangeVoiceProvider('elevenlabs')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    voiceProvider === 'elevenlabs'
                      ? 'bg-white text-[#2A3890] shadow-xs border-b-2 border-[#FF6F61]'
                      : 'text-[#2D3748] hover:text-[#2A3890]'
                  }`}
                >
                  ElevenLabs
                </button>
                <button
                  type="button"
                  onClick={() => onChangeVoiceProvider('gemini')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    voiceProvider === 'gemini'
                      ? 'bg-white text-[#2A3890] shadow-xs border-b-2 border-[#FF6F61]'
                      : 'text-[#2D3748] hover:text-[#2A3890]'
                  }`}
                >
                  Gemini TTS
                </button>
              </div>
            </div>

            {voiceProvider === 'elevenlabs' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="elevenlabs-voice-select" className="text-xs font-bold text-[#2A3890]">
                    اختر صوتاً من ElevenLabs
                  </label>
                  <button
                    type="button"
                    onClick={onRefreshElevenLabsVoices}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2A3890] hover:text-[#FF6F61] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3 text-[#FF6F61]" />
                    <span>تحديث</span>
                  </button>
                </div>
                <select
                  id="elevenlabs-voice-select"
                  value={elevenLabsVoiceId}
                  onChange={(e) => onChangeElevenLabsVoice(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                >
                  {elevenLabsVoices.map((v) => (
                    <option key={v.voice_id} value={v.voice_id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                {!elevenLabsConfigured && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-relaxed">
                    لتشغيل ElevenLabs مباشرة، أضف <span className="font-mono-tabular font-semibold">ELEVENLABS_API_KEY</span> في لوحة Secrets، أو استخدم <strong>Gemini TTS</strong> الفوري الآن.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="voice-select" className="text-xs font-bold text-[#2A3890]">
                  اختر صوت المعلّق (Gemini TTS)
                </label>
                <select
                  id="voice-select"
                  value={defaultVoice}
                  onChange={(e) => onChangeVoice(e.target.value as VoiceName)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                >
                  {GEMINI_VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="scene-narration" className="text-xs font-bold text-[#2A3890]">
                نص التعليق الصوتي لهذا المشهد
              </label>
              <textarea
                id="scene-narration"
                rows={3}
                value={scene.narration}
                onChange={(e) => onUpdateScene(scene.id, { narration: e.target.value })}
                placeholder="اكتب الجملة التي سينطقها المعلق الصوتي أثناء رسم هذا المشهد..."
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#2D3748] focus:border-[#FF6F61] focus:outline-none resize-none"
              />
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={
                  generatingAudioSceneId === scene.id ||
                  isBatchGeneratingAudio ||
                  !scene.narration.trim()
                }
                onClick={() => onGenerateSceneAudio(scene.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {generatingAudioSceneId === scene.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF6F61]" />
                    <span>جاري توليد الصوت...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-[#FF6F61]" />
                    <span>توليد تعليق صوتي لهذا المشهد</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={generatingAudioSceneId === scene.id || isBatchGeneratingAudio}
                onClick={toggleSceneMicRecording}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  isRecordingSceneMic
                    ? 'border-[#FF6F61] bg-[#FF6F61] text-white'
                    : 'border-[#13879A] bg-white dark:bg-slate-800 text-[#13879A] dark:text-[#00BFB2] hover:bg-[#13879A]/10'
                }`}
              >
                {isRecordingSceneMic ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>إيقاف وحفظ تسجيل المايك للمشهد</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>تسجيل صوتك بالمايك لهذا المشهد</span>
                  </>
                )}
              </button>

              {sceneMicError && (
                <p
                  role="alert"
                  className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-2.5 py-2"
                >
                  {sceneMicError}
                </p>
              )}

              {scene.audioBase64 && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-emerald-900">
                  <span>
                    جاهز · المدة{' '}
                    <span className="font-mono-tabular font-semibold">
                      {(scene.audioDurationSec ?? scene.durationSec).toFixed(1)}s
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        playSceneAudioPreview(scene.audioBase64!, scene.audioMimeType || 'audio/wav')
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#10B981]/40 text-emerald-800 hover:bg-emerald-50 font-semibold cursor-pointer"
                    >
                      <Play className="w-3 h-3 text-[#10B981]" />
                      <span>استماع</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateScene(scene.id, {
                          audioBase64: undefined,
                          audioMimeType: undefined,
                          audioDurationSec: undefined,
                        })
                      }
                      aria-label="حذف صوت المشهد"
                      className="p-1 text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <button
                type="button"
                disabled={isBatchGeneratingAudio || Boolean(generatingAudioSceneId)}
                onClick={onGenerateAllAudio}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#FF6F61] text-[#2A3890] hover:bg-[#FF6F61]/10 disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
              >
                {isBatchGeneratingAudio ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF6F61]" />
                    <span>جاري توليد صوت كل المشاهد...</span>
                  </>
                ) : (
                  <span>توليد الصوت ومزامنة المدة لكل المشاهد</span>
                )}
              </button>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                عند توليد الصوت، تضبط مدة المشاهد تلقائياً لتطابق سرعة الإلقاء وحركة الرسم بدقة.
              </p>
            </div>

            {audioError && (
              <p
                role="alert"
                className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-2.5 py-2"
              >
                {audioError}
              </p>
            )}
              </>
            )}

            {/* Background Music Library */}
            <div className="pt-3 border-t border-[#CBD5E1] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2A3890]">
                  <Music className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>مكتبة الخلفيات الموسيقية</span>
                </span>
                <span className="text-[11px] font-mono-tabular font-semibold text-[#FF6F61]">
                  {Math.round(musicVolume * 100)}%
                </span>
              </div>

              {musicTrackId !== 'none' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#2D3748]">
                    <label htmlFor="music-volume">مستوى صوت الخلفية</label>
                    <span className="font-mono-tabular font-semibold">{Math.round(musicVolume * 100)}%</span>
                  </div>
                  <input
                    id="music-volume"
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    dir="ltr"
                    value={musicVolume}
                    onChange={(e) =>
                      onUpdateProject({ musicVolume: Number(e.target.value) })
                    }
                    className="w-full accent-[#FF6F61] cursor-pointer"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                {MUSIC_LIBRARY.map((track) => {
                  const isSelected = musicTrackId === track.id;
                  const isPreviewing = previewTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-lg border transition-colors ${
                        isSelected
                          ? 'border-[#FF6F61] bg-[#2A3890]/8'
                          : 'border-[#CBD5E1] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateProject({ musicTrackId: track.id })}
                        className="flex-1 text-start min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-bold text-[#2A3890] truncate">
                          {track.name}
                        </p>
                        <p className="text-[11px] text-slate-600 truncate">
                          {track.mood}
                          {track.bpm > 0 ? ` · ${track.bpm} BPM` : ''}
                        </p>
                      </button>

                      {track.id !== 'none' && (
                        <button
                          type="button"
                          onClick={() => toggleMusicPreview(track.id)}
                          aria-label={isPreviewing ? `إيقاف معاينة ${track.name}` : `معاينة ${track.name}`}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold shrink-0 cursor-pointer ${
                            isPreviewing
                              ? 'border-[#2A3890] bg-[#2A3890] text-white'
                              : 'border-[#CBD5E1] bg-white text-[#2A3890] hover:bg-[#EDF2F7]'
                          }`}
                        >
                          {isPreviewing ? (
                            <>
                              <Square className="w-2.5 h-2.5 text-[#FF6F61]" />
                              <span>إيقاف</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-2.5 h-2.5 text-[#FF6F61]" />
                              <span>معاينة</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Custom Background Audio Upload */}
                <div className="pt-1 space-y-1.5">
                  <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] hover:border-[#FF6F61] hover:bg-[#F6F8FA] text-xs font-semibold text-[#2A3890] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span>رفع موسيقى خاصة (MP3 / WAV / OGG)</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(e) =>
                        handleFileDataUrl(e, (dataUrl, fileName) =>
                          onUpdateProject({
                            musicTrackId: 'custom',
                            customMusicDataUrl: dataUrl,
                            customMusicName: fileName || 'موسيقى مخصصة',
                          })
                        )
                      }
                      className="sr-only"
                    />
                  </label>

                  {customMusicDataUrl && (
                    <div
                      className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs ${
                        musicTrackId === 'custom'
                          ? 'border-[#FF6F61] bg-[#2A3890]/8'
                          : 'border-[#CBD5E1] bg-[#F6F8FA]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateProject({ musicTrackId: 'custom' })}
                        className="flex-1 text-start font-semibold text-[#2A3890] truncate cursor-pointer"
                      >
                        {customMusicName || 'موسيقى مخصصة'}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleMusicPreview('custom')}
                          className="px-2 py-1 rounded border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                        >
                          {previewTrackId === 'custom' ? 'إيقاف' : 'معاينة'}
                        </button>
                        <button
                          type="button"
                          aria-label="حذف الموسيقى المخصصة"
                          onClick={() => {
                            if (previewTrackId === 'custom') stopMusicPreview();
                            onUpdateProject({
                              musicTrackId: musicTrackId === 'custom' ? 'none' : musicTrackId,
                              customMusicDataUrl: undefined,
                              customMusicName: undefined,
                            });
                          }}
                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
