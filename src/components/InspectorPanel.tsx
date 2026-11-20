import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ICON_LIST } from '../engine/icons';
import { getCanvasDimensions, getEffectiveSceneDuration } from '../engine/timeline';
import type {
  AspectRatio,
  BrandConfig,
  ColorRole,
  ElevenLabsVoiceOption,
  IconId,
  Scene,
  SceneLayout,
  TextDirection,
  VideoStyle,
  VoiceName,
  VoiceProvider,
} from '../types/studio';

interface InspectorPanelProps {
  scene: Scene | undefined;
  brand: BrandConfig;
  voiceProvider: VoiceProvider;
  defaultVoice: VoiceName;
  elevenLabsVoiceId: string;
  elevenLabsVoices: ElevenLabsVoiceOption[];
  elevenLabsConfigured: boolean;
  onUpdateScene: (sceneId: string, patch: Partial<Scene>) => void;
  onUpdateBrand: (patch: Partial<BrandConfig>) => void;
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

type InspectorTab = 'scene' | 'brand' | 'voice';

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
  { name: 'هوية AFH الرسمية', primary: '#081B54', accent: '#00BFB2' },
  { name: 'أكاديمي كلاسيكي', primary: '#0F2B46', accent: '#13879A' },
  { name: 'أزرق تقني', primary: '#0F172A', accent: '#0284C7' },
  { name: 'زمردي حديث', primary: '#1E293B', accent: '#0D9488' },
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

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  scene,
  brand,
  voiceProvider,
  defaultVoice,
  elevenLabsVoiceId,
  elevenLabsVoices,
  elevenLabsConfigured,
  onUpdateScene,
  onUpdateBrand,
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
  const [activeTab, setActiveTab] = useState<InspectorTab>('scene');
  const [sketchPrompt, setSketchPrompt] = useState('');

  const handleFileDataUrl = (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const playSceneAudioPreview = (audioBase64: string, mime = 'audio/wav') => {
    const audio = new Audio(`data:${mime};base64,${audioBase64}`);
    audio.play().catch(() => {});
  };

  const effectiveDur = scene ? getEffectiveSceneDuration(scene) : 4.0;

  return (
    <aside
      aria-label="خصائص المشهد والهوية والصوت"
      className="w-full lg:w-[340px] xl:w-[360px] bg-white border-s border-slate-200 flex flex-col shrink-0 overflow-hidden"
    >
      {/* Segmented Tabs */}
      <div className="p-3 border-b border-slate-200">
        <div role="tablist" className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scene'}
            onClick={() => setActiveTab('scene')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'scene'
                ? 'bg-white text-[#0F2B46] shadow-sm'
                : 'text-slate-600 hover:text-[#0F2B46]'
            }`}
          >
            المشهد والصور
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'brand'}
            onClick={() => setActiveTab('brand')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'brand'
                ? 'bg-white text-[#0F2B46] shadow-sm'
                : 'text-slate-600 hover:text-[#0F2B46]'
            }`}
          >
            الهوية والقلم
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'voice'}
            onClick={() => setActiveTab('voice')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'voice'
                ? 'bg-white text-[#0F2B46] shadow-sm'
                : 'text-slate-600 hover:text-[#0F2B46]'
            }`}
          >
            التعليق الصوتي
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {activeTab === 'scene' && scene && (
          <>
            {/* Headline */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="scene-headline" className="text-xs font-bold text-[#0F2B46]">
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
                          ? 'border-[#13879A] bg-[#13879A]/10 text-[#0F2B46] font-semibold'
                          : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      {role === 'primary' ? 'كحلي' : 'تركوازي'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="scene-headline"
                type="text"
                value={scene.headline}
                onChange={(e) => onUpdateScene(scene.id, { headline: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-[#0F2B46] focus:border-[#13879A] focus:outline-none"
              />
            </div>

            {/* Subline */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="scene-subline" className="text-xs font-bold text-[#0F2B46]">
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
                          ? 'border-[#13879A] bg-[#13879A]/10 text-[#0F2B46] font-semibold'
                          : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      {role === 'primary' ? 'كحلي' : 'تركوازي'}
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
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-[#0F2B46] placeholder:text-slate-400 focus:border-[#13879A] focus:outline-none"
              />
            </div>

            {/* Contact Callout */}
            <div className="space-y-1">
              <label htmlFor="scene-callout" className="text-xs font-bold text-[#0F2B46]">
                بطاقة تواصل / رقم هاتف (اختياري)
              </label>
              <input
                id="scene-callout"
                type="text"
                value={scene.callout || ''}
                onChange={(e) => onUpdateScene(scene.id, { callout: e.target.value })}
                placeholder="مثال: للتواصل والحجز: 01030133360"
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-[#0F2B46] placeholder:text-slate-400 focus:border-[#13879A] focus:outline-none"
              />
            </div>

            {/* Layout */}
            <div className="space-y-1">
              <span className="block text-xs font-bold text-[#0F2B46]">تخطيط المشهد</span>
              <div className="grid grid-cols-2 gap-1.5">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateScene(scene.id, { layout: opt.id })}
                    className={`px-2 py-1.5 rounded-lg border text-xs font-medium text-center transition-colors cursor-pointer ${
                      scene.layout === opt.id
                        ? 'border-[#13879A] bg-[#13879A]/10 text-[#0F2B46] font-semibold'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Vector Sketch + Custom Image Upload */}
            {scene.layout !== 'text-only' && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <span className="block text-xs font-bold text-[#0F2B46]">
                  توليد رسمة بالقلم بالذكاء الاصطناعي أو رفع صورة
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="وصف الرسمة المطلوبة بالذكاء الاصطناعي"
                    value={sketchPrompt}
                    onChange={(e) => setSketchPrompt(e.target.value)}
                    placeholder="مثال: ميكروسكوب، كاميرا، سبورة..."
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-[#0F2B46] placeholder:text-slate-400 focus:border-[#13879A] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!sketchPrompt.trim() || isGeneratingSketch}
                    onClick={() => onGenerateSceneSketch(scene.id, sketchPrompt.trim())}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F2B46] hover:bg-[#13879A] disabled:opacity-50 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    {isGeneratingSketch ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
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
                  <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    <span className="font-medium text-[#0F2B46] truncate">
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
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-[#0F2B46] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>رفع صورة لهذا المشهد</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileDataUrl(e, (dataUrl) =>
                          onUpdateScene(scene.id, { customImageDataUrl: dataUrl })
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
                      className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Built-in Vector Icon Picker */}
                <span className="block text-xs font-bold text-[#0F2B46] pt-1">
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
                          ? 'border-[#13879A] bg-[#13879A]/10 text-[#0F2B46]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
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
                        ? 'border-[#13879A] bg-[#13879A]/10 text-[#0F2B46]'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    بدون أيقونة
                  </button>
                </div>
              </div>
            )}

            {/* Divider + Hold + Auto Duration */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label htmlFor="scene-divider" className="text-xs font-bold text-[#0F2B46]">
                  رسم خط فاصل تحت النص
                </label>
                <input
                  id="scene-divider"
                  type="checkbox"
                  checked={scene.showDivider}
                  onChange={(e) => onUpdateScene(scene.id, { showDivider: e.target.checked })}
                  className="w-4 h-4 accent-[#13879A] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="scene-hold-end" className="text-xs font-bold text-[#0F2B46]">
                  تثبيت اللوحة النهائية بدون تلاشي
                </label>
                <input
                  id="scene-hold-end"
                  type="checkbox"
                  checked={Boolean(scene.holdAtEnd)}
                  onChange={(e) => onUpdateScene(scene.id, { holdAtEnd: e.target.checked })}
                  className="w-4 h-4 accent-[#13879A] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="scene-auto-duration" className="text-xs font-bold text-[#0F2B46]">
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
                  className="w-4 h-4 accent-[#13879A] cursor-pointer"
                />
              </div>

              {scene.autoDuration === false ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="scene-duration" className="font-bold text-[#0F2B46]">
                      مدة يدوية
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#13879A]">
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
                    className="w-full accent-[#13879A] cursor-pointer"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200">
                  <span>المدة المحسوبة تلقائياً:</span>
                  <span className="font-mono-tabular font-bold text-[#13879A]">
                    {effectiveDur.toFixed(1)}s
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <label htmlFor="scene-direction" className="text-xs font-bold text-[#0F2B46]">
                  اتجاه كتابة القلم
                </label>
                <select
                  id="scene-direction"
                  value={scene.direction}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { direction: e.target.value as TextDirection })
                  }
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-[#0F2B46]"
                >
                  <option value="auto">تلقائي</option>
                  <option value="rtl">عربي (يمين لليسار)</option>
                  <option value="ltr">إنجليزي (يسار لليمين)</option>
                </select>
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
              <span className="block text-xs font-bold text-[#0F2B46]">نوع وأسلوب الفيديو</span>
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
                          ? 'border-[#13879A] bg-[#13879A]/10 text-[#0F2B46]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Any Width / Height Aspect Ratio Picker */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F2B46]">مقاس الفيديو (أي طول وعرض)</span>
                <span dir="ltr" className="text-[11px] font-mono-tabular font-semibold text-[#13879A]">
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
                        ? 'border-[#13879A] bg-[#13879A]/10 text-[#0F2B46]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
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
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label htmlFor="custom-width" className="block text-[11px] font-bold text-[#0F2B46]">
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
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-[#0F2B46]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="custom-height" className="block text-[11px] font-bold text-[#0F2B46]">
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
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-[#0F2B46]"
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
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-[#0F2B46] cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#13879A]" />
                    <span>تبديل الطول والعرض</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brand-top-title" className="text-xs font-bold text-[#0F2B46]">
                عنوان الإطار العلوي
              </label>
              <input
                id="brand-top-title"
                type="text"
                dir="ltr"
                value={brand.topTitle}
                onChange={(e) => onUpdateBrand({ topTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0F2B46] focus:border-[#13879A] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brand-bottom-title" className="text-xs font-bold text-[#0F2B46]">
                العلامة المائية السفلية
              </label>
              <input
                id="brand-bottom-title"
                type="text"
                dir="ltr"
                value={brand.bottomTitle}
                onChange={(e) => onUpdateBrand({ bottomTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0F2B46] focus:border-[#13879A] focus:outline-none"
              />
            </div>

            {/* Palettes */}
            <div className="space-y-2">
              <span className="block text-xs font-bold text-[#0F2B46]">باليت الألوان</span>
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
                    className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs text-slate-700 cursor-pointer"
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

            {/* Pen Speed, Hand Toggle & Frame Lines */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="pen-speed" className="font-bold text-[#0F2B46]">
                    سرعة الحركة والكتابة
                  </label>
                  <span className="font-mono-tabular text-[#13879A] font-semibold">
                    {brand.penSpeed.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="pen-speed"
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.1}
                  dir="ltr"
                  value={brand.penSpeed}
                  onChange={(e) => onUpdateBrand({ penSpeed: Number(e.target.value) })}
                  className="w-full accent-[#13879A] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="show-pen-hand" className="text-xs font-bold text-[#0F2B46]">
                  إظهار يد القلم أثناء الرسم
                </label>
                <input
                  id="show-pen-hand"
                  type="checkbox"
                  checked={brand.showPenHand !== false}
                  onChange={(e) => onUpdateBrand({ showPenHand: e.target.checked })}
                  className="w-4 h-4 accent-[#13879A] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="show-frame-lines" className="text-xs font-bold text-[#0F2B46]">
                  إظهار خطوط الهوية العلوية والسفلية
                </label>
                <input
                  id="show-frame-lines"
                  type="checkbox"
                  checked={brand.showFrameLines}
                  onChange={(e) => onUpdateBrand({ showFrameLines: e.target.checked })}
                  className="w-4 h-4 accent-[#13879A] cursor-pointer"
                />
              </div>
            </div>

            {/* Official / Custom Logo */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="block text-xs font-bold text-[#0F2B46]">
                شعار الاستوديو (Logo)
              </span>
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0F2B46] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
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
                    className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {brand.logoDataUrl && (
                <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex justify-center">
                  <img
                    src={brand.logoDataUrl}
                    alt="شعار AFH Studio"
                    className="max-h-20 object-contain"
                  />
                </div>
              )}
            </div>

            {/* Custom Pen / Hand PNG Upload */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="block text-xs font-bold text-[#0F2B46]">
                صورة القلم واليد المخصصة (اختياري)
              </span>
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0F2B46] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع صورة القلم (PNG)</span>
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
                    aria-label="العودة للقلم الافتراضي"
                    className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                يعمل القلم المرسوم تلقائياً بشكل افتراضي، ويمكنك رفع صورة PNG بخلفية شفافة لليد والقلم (يكون سن القلم في الزاوية العلوية اليسرى).
              </p>
            </div>
          </>
          );
        })()}

        {activeTab === 'voice' && scene && (
          <>
            {/* Voice Provider Toggle */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#0F2B46]">محرك التعليق الصوتي</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangeVoiceProvider('elevenlabs')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    voiceProvider === 'elevenlabs'
                      ? 'bg-white text-[#0F2B46] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2B46]'
                  }`}
                >
                  ElevenLabs
                </button>
                <button
                  type="button"
                  onClick={() => onChangeVoiceProvider('gemini')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    voiceProvider === 'gemini'
                      ? 'bg-white text-[#0F2B46] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2B46]'
                  }`}
                >
                  Gemini TTS
                </button>
              </div>
            </div>

            {voiceProvider === 'elevenlabs' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="elevenlabs-voice-select" className="text-xs font-bold text-[#0F2B46]">
                    اختر صوتاً من ElevenLabs
                  </label>
                  <button
                    type="button"
                    onClick={onRefreshElevenLabsVoices}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#13879A] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>تحديث</span>
                  </button>
                </div>
                <select
                  id="elevenlabs-voice-select"
                  value={elevenLabsVoiceId}
                  onChange={(e) => onChangeElevenLabsVoice(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#0F2B46] focus:border-[#13879A] focus:outline-none"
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
                <label htmlFor="voice-select" className="text-xs font-bold text-[#0F2B46]">
                  اختر صوت المعلّق (Gemini TTS)
                </label>
                <select
                  id="voice-select"
                  value={defaultVoice}
                  onChange={(e) => onChangeVoice(e.target.value as VoiceName)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#0F2B46] focus:border-[#13879A] focus:outline-none"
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
              <label htmlFor="scene-narration" className="text-xs font-bold text-[#0F2B46]">
                نص التعليق الصوتي لهذا المشهد
              </label>
              <textarea
                id="scene-narration"
                rows={3}
                value={scene.narration}
                onChange={(e) => onUpdateScene(scene.id, { narration: e.target.value })}
                placeholder="اكتب الجملة التي سينطقها المعلق الصوتي أثناء رسم هذا المشهد..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0F2B46] focus:border-[#13879A] focus:outline-none resize-none"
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2B46] hover:bg-[#13879A] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {generatingAudioSceneId === scene.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري توليد الصوت...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>توليد تعليق صوتي لهذا المشهد</span>
                  </>
                )}
              </button>

              {scene.audioBase64 && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100 font-semibold cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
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

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                disabled={isBatchGeneratingAudio || Boolean(generatingAudioSceneId)}
                onClick={onGenerateAllAudio}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#13879A] text-[#13879A] hover:bg-[#13879A]/10 disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
              >
                {isBatchGeneratingAudio ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري توليد صوت كل المشاهد...</span>
                  </>
                ) : (
                  <span>توليد الصوت ومزامنة المدة لكل المشاهد</span>
                )}
              </button>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                عند توليد الصوت، تضبط مدة الفيديو تلقائياً لتطابق سرعة الإلقاء وحركة القلم دون قيود.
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
      </div>
    </aside>
  );
};
