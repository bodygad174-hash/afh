import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type { UILanguage } from '../i18n/translations';
import type {
  GeneratedImageItem,
  ImageAspectRatioOption,
  ImageResolutionOption,
  ImageStylePreset,
} from '../types/studio';
import { safeParseJsonResponse } from '../utils/httpUtils';

interface ImageGeneratorWorkspaceProps {
  language?: UILanguage;
  images: GeneratedImageItem[];
  initialPrompt?: string;
  imageAvailable?: boolean;
  imageUnavailableReason?: 'paid_key_required' | 'unconfigured' | null;
  onRefreshCapabilities?: () => void;
  onAddImages: (items: GeneratedImageItem[]) => void;
  onDeleteImage: (id: string) => void;
  onUseAsVideoScene: (img: GeneratedImageItem) => void;
  onSaveToProject: (img: GeneratedImageItem) => void;
}

const STYLE_OPTIONS: Array<{ id: ImageStylePreset; labelAr: string; labelEn: string }> = [
  { id: 'realistic', labelAr: 'واقعي (Realistic)', labelEn: 'Realistic' },
  { id: 'cinematic', labelAr: 'سينمائي (Cinematic)', labelEn: 'Cinematic' },
  { id: 'illustration', labelAr: 'رسم توضيحي (Illustration)', labelEn: 'Illustration' },
  { id: '3d', labelAr: 'ثلاثي الأبعاد (3D)', labelEn: '3D Render' },
  { id: 'minimal', labelAr: 'بسيط أنيق (Minimal)', labelEn: 'Minimal' },
  { id: 'whiteboard', labelAr: 'رسم وايت بورد', labelEn: 'Whiteboard' },
  { id: 'corporate', labelAr: 'تجاري حديث', labelEn: 'Modern Brand' },
  { id: 'anime', labelAr: 'أنمي (Anime)', labelEn: 'Anime' },
  { id: 'custom', labelAr: 'مخصص حسب الوصف', labelEn: 'Custom Style' },
];

const ASPECT_OPTIONS: Array<{ id: ImageAspectRatioOption; labelAr: string; labelEn: string }> = [
  { id: '1:1', labelAr: '1:1 مربع', labelEn: '1:1 Square' },
  { id: '4:5', labelAr: '4:5 بورتريه', labelEn: '4:5 Portrait' },
  { id: '9:16', labelAr: '9:16 عمودي', labelEn: '9:16 Story' },
  { id: '16:9', labelAr: '16:9 عريض', labelEn: '16:9 Wide' },
  { id: '3:2', labelAr: '3:2 أفقي', labelEn: '3:2 Photo' },
  { id: '2:3', labelAr: '2:3 طولي', labelEn: '2:3 Tall' },
];

const RESOLUTION_OPTIONS: ImageResolutionOption[] = ['1K', '2K', '4K'];

export const ImageGeneratorWorkspace: React.FC<ImageGeneratorWorkspaceProps> = ({
  language = 'ar',
  images,
  initialPrompt,
  imageAvailable = true,
  imageUnavailableReason = null,
  onRefreshCapabilities,
  onAddImages,
  onDeleteImage,
  onUseAsVideoScene,
  onSaveToProject,
}) => {
  const isAr = language === 'ar';
  const [localBlockedReason, setLocalBlockedReason] = useState<'paid_key_required' | 'unconfigured' | null>(null);
  const effectiveUnavailableReason = !imageAvailable
    ? imageUnavailableReason || 'unconfigured'
    : localBlockedReason;
  const [prompt, setPrompt] = useState(initialPrompt || '');
  useEffect(() => {
    if (initialPrompt) {
      setPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  const [negativePrompt, setNegativePrompt] = useState('');
  const [style, setStyle] = useState<ImageStylePreset>('realistic');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatioOption>('1:1');
  const [resolution, setResolution] = useState<ImageResolutionOption>('1K');
  const [count, setCount] = useState<number>(1);
  const [modelId, setModelId] = useState<string>('afh-creative');
  const [refImageBase64, setRefImageBase64] = useState<string | null>(null);
  const [refImageName, setRefImageName] = useState<string | null>(null);
  const [refMimeType, setRefMimeType] = useState<string>('image/png');

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [filterStyle, setFilterStyle] = useState<string>('all');
  const [previewItem, setPreviewItem] = useState<GeneratedImageItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredImages = useMemo(() => {
    if (filterStyle === 'all') return images;
    return images.filter((img) => img.style === filterStyle);
  }, [images, filterStyle]);

  const handleSelectReference = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(
        isAr
          ? 'حجم الصورة المرجعية يتجاوز الحد المسموح (10 ميجابايت).'
          : 'Reference image exceeds the 10 MB limit.'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = raw.indexOf(',');
      if (commaIdx >= 0) {
        setRefImageBase64(raw.slice(commaIdx + 1));
        setRefMimeType(file.type || 'image/png');
        setRefImageName(file.name);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runGeneration = async (overridePrompt?: string) => {
    const activePrompt = (overridePrompt ?? prompt).trim();
    if (!activePrompt || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);
    setStatusNotice(null);

    const totalToGenerate = Math.max(1, Math.min(4, count));
    let completedCount = 0;

    try {
      for (let i = 0; i < totalToGenerate; i++) {
        if (totalToGenerate > 1) {
          setStatusNotice(
            isAr
              ? `جاري توليد الصورة ${i + 1} من ${totalToGenerate}...`
              : `Generating image ${i + 1} of ${totalToGenerate}...`
          );
        }
        const res = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: activePrompt,
            negativePrompt: negativePrompt.trim() || undefined,
            style,
            aspectRatio,
            resolution,
            count: 1,
            model: modelId,
            referenceImageBase64: refImageBase64 || undefined,
            referenceMimeType: refMimeType,
          }),
        });
        const data = await safeParseJsonResponse<{
          images?: Array<{ dataUrl: string; mimeType: string }>;
          code?: string;
          error?: string;
        }>(res);

        if (!res.ok || !data.images?.length) {
          if (data.code === 'PAID_KEY_REQUIRED') {
            setLocalBlockedReason('paid_key_required');
            onRefreshCapabilities?.();
          } else if (data.code === 'PROVIDER_UNCONFIGURED') {
            setLocalBlockedReason('unconfigured');
            onRefreshCapabilities?.();
          }
          throw new Error(
            data.error ||
              (isAr
                ? 'تعذر توليد الصورة عبر نموذج AFH AI.'
                : 'Failed to generate image via AFH AI.')
          );
        }

        const now = new Date().toISOString();
        const created: GeneratedImageItem[] = data.images.map((item, idx) => ({
          id: `img-${Date.now()}-${i}-${idx}`,
          prompt: activePrompt,
          negativePrompt: negativePrompt.trim() || undefined,
          style,
          aspectRatio,
          resolution,
          modelId,
          dataUrl: item.dataUrl,
          mimeType: item.mimeType || 'image/png',
          createdAt: now,
          status: 'ready',
        }));
        onAddImages(created);
        completedCount += created.length;
      }

      setStatusNotice(
        isAr
          ? `تم توليد ${completedCount} صورة بنجاح.`
          : `Generated ${completedCount} image(s) successfully.`
      );
    } catch (err) {
      if (completedCount > 0) {
        setStatusNotice(
          isAr
            ? `تم حفظ ${completedCount} صورة في المعرض.`
            : `Saved ${completedCount} image(s) to gallery.`
        );
      } else {
        setStatusNotice(null);
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isAr
            ? 'فشل توليد الصورة.'
            : 'Image generation failed.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyImage = async (img: GeneratedImageItem) => {
    try {
      const response = await fetch(img.dataUrl);
      const blob = await response.blob();
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
        setCopiedId(img.id);
        setTimeout(() => setCopiedId(null), 1800);
        return;
      }
      await navigator.clipboard.writeText(img.prompt);
      setCopiedId(img.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setErrorMsg(
        isAr
          ? 'تعذر نسخ الصورة في هذا المتصفح؛ استخدم زر التحميل المباشر.'
          : 'Could not copy image directly; please use the download button.'
      );
    }
  };

  const handleDownloadImage = (img: GeneratedImageItem) => {
    const a = document.createElement('a');
    a.href = img.dataUrl;
    a.download = `afh-ai-image-${img.id}.png`;
    a.click();
  };

  return (
    <section
      data-testid="image-generator-workspace"
      aria-label={isAr ? 'إنشاء الصور بالذكاء الاصطناعي' : 'AFH AI Image Studio'}
      className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#F5F8FF] dark:bg-[#080D19]"
    >
      {/* Controls Panel */}
      <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 bg-white dark:bg-[#101A30] border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-slate-800 overflow-y-auto p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#00D5FF]/15 text-[#1677FF] dark:text-[#00D5FF] flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-[#080D19] dark:text-[#F5F8FF]">
                {isAr ? 'استوديو الصور — AFH AI' : 'AFH AI Image Studio'}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'حوّل أوامرك النصية أو صورك المرجعية إلى صور احترافية'
                  : 'Turn text prompts or reference visuals into studio assets'}
              </p>
            </div>
          </div>
        </div>

        {effectiveUnavailableReason && (
          <div
            role="status"
            data-testid="image-unavailable-banner"
            className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 space-y-1.5"
          >
            <p className="font-extrabold">
              {effectiveUnavailableReason === 'paid_key_required'
                ? isAr
                  ? 'غير متاح على الباقة المجانية'
                  : 'Unavailable on Free Tier'
                : isAr
                  ? 'بانتظار تهيئة الخادم'
                  : 'Server Configuration Needed'}
            </p>
            <p className="leading-relaxed opacity-90">
              {effectiveUnavailableReason === 'paid_key_required'
                ? isAr
                  ? 'خدمة توليد الصور تتطلب مفتاح API مفعّل عليه الفوترة (الحد المجاني الحالي = 0). تم إيقاف الطلبات تلقائياً التزاماً بسياسة التكلفة الصفرية.'
                  : 'Image generation requires a billing-enabled API key (current Free Tier quota = 0). Disabled automatically to prevent failed billing requests.'
                : isAr
                  ? 'لم يتم ضبط مفتاح خدمة الصور على الخادم بعد. يمكنك ضبطه في Settings > Secrets.'
                  : 'Image generation API key is not configured on the server yet.'}
            </p>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!effectiveUnavailableReason) {
              runGeneration();
            }
          }}
          className="space-y-3.5"
        >
          <div className="space-y-1">
            <label
              htmlFor="img-prompt-input"
              className="block text-xs font-bold text-[#080D19] dark:text-[#00D5FF]"
            >
              {isAr ? 'وصف الصورة المطلوبة (Prompt)' : 'Image Prompt'}
            </label>
            <textarea
              id="img-prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isAr
                  ? 'مثال: تصميم معماري مستقبلي بإضاءة زرقاء وسيان مع تفاصيل دقيقة...'
                  : 'e.g., Minimalist futuristic architecture bathed in electric blue and cyan light...'
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs text-[#080D19] dark:text-[#F5F8FF] focus:border-[#00D5FF] focus:outline-none resize-none"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="img-negative-input"
              className="block text-xs font-bold text-[#080D19] dark:text-[#00D5FF]"
            >
              {isAr ? 'عناصر مستبعدة (اختياري)' : 'Negative Prompt (Optional)'}
            </label>
            <input
              id="img-negative-input"
              type="text"
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              placeholder={
                isAr ? 'مثال: نص مشوّه، ضبابية، إضاءة باهتة...' : 'e.g., blurry, watermark, distorted...'
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs text-[#080D19] dark:text-[#F5F8FF] focus:border-[#00D5FF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label
                htmlFor="img-model-select"
                className="block text-xs font-bold text-[#080D19] dark:text-[#00D5FF]"
              >
                {isAr ? 'نموذج التوليد' : 'AFH Model'}
              </label>
              <select
                id="img-model-select"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 text-xs text-[#080D19] dark:text-[#F5F8FF] focus:border-[#00D5FF] focus:outline-none"
              >
                <option value="afh-creative">AFH Creative</option>
                <option value="afh-vision">AFH Vision</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="img-style-select"
                className="block text-xs font-bold text-[#080D19] dark:text-[#00D5FF]"
              >
                {isAr ? 'الأسلوب البصري' : 'Visual Style'}
              </label>
              <select
                id="img-style-select"
                value={style}
                onChange={(e) => setStyle(e.target.value as ImageStylePreset)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 text-xs text-[#080D19] dark:text-[#F5F8FF] focus:border-[#00D5FF] focus:outline-none"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isAr ? opt.labelAr : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <span className="block text-xs font-bold text-[#080D19] dark:text-[#00D5FF]">
              {isAr ? 'نسبة الأبعاد' : 'Aspect Ratio'}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAspectRatio(opt.id)}
                  className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    aspectRatio === opt.id
                      ? 'border-[#00D5FF] bg-[#1677FF]/12 text-[#1677FF] dark:text-[#00D5FF]'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] text-[#080D19] dark:text-slate-200 hover:border-[#00D5FF]/60'
                  }`}
                >
                  <span dir="ltr">{isAr ? opt.labelAr : opt.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <span className="block text-xs font-bold text-[#080D19] dark:text-[#00D5FF]">
                {isAr ? 'الدقة' : 'Resolution'}
              </span>
              <div className="grid grid-cols-3 gap-1">
                {RESOLUTION_OPTIONS.map((resOpt) => (
                  <button
                    key={resOpt}
                    type="button"
                    onClick={() => setResolution(resOpt)}
                    dir="ltr"
                    className={`py-1.5 rounded-lg border text-xs font-mono-tabular font-semibold cursor-pointer ${
                      resolution === resOpt
                        ? 'border-[#00D5FF] bg-[#1677FF]/12 text-[#1677FF] dark:text-[#00D5FF]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] text-[#080D19] dark:text-slate-200'
                    }`}
                  >
                    {resOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="img-count-select"
                className="block text-xs font-bold text-[#080D19] dark:text-[#00D5FF]"
              >
                {isAr ? 'عدد الصور' : 'Count'}
              </label>
              <select
                id="img-count-select"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-1.5 text-xs text-[#080D19] dark:text-[#F5F8FF] focus:border-[#00D5FF] focus:outline-none"
              >
                <option value={1}>{isAr ? '1 صورة' : '1 Image'}</option>
                <option value={2}>{isAr ? '2 صورتان' : '2 Images'}</option>
                <option value={3}>{isAr ? '3 صور' : '3 Images'}</option>
                <option value={4}>{isAr ? '4 صور' : '4 Images'}</option>
              </select>
            </div>
          </div>

          {/* Reference Image Upload */}
          <div className="space-y-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleSelectReference}
              className="sr-only"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#00D5FF] text-xs font-semibold text-[#1677FF] dark:text-[#00D5FF] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#00E6C7]" />
                <span>
                  {refImageName
                    ? `${isAr ? 'مرجع:' : 'Ref:'} ${refImageName}`
                    : isAr
                      ? 'صورة مرجعية (اختياري)'
                      : 'Reference Image (Optional)'}
                </span>
              </button>
              {refImageBase64 && (
                <button
                  type="button"
                  onClick={() => {
                    setRefImageBase64(null);
                    setRefImageName(null);
                  }}
                  aria-label={isAr ? 'إزالة الصورة المرجعية' : 'Remove reference image'}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isGenerating || !prompt.trim() || Boolean(effectiveUnavailableReason)}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#00D5FF]" />
                <span>{isAr ? 'جاري إنشاء الصور...' : 'Generating images...'}</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 text-[#00D5FF]" />
                <span>{isAr ? 'توليد الصورة الآن' : 'Generate Image'}</span>
              </>
            )}
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {statusNotice && !errorMsg && (
            <div className="p-2.5 rounded-xl bg-[#00E6C7]/12 border border-[#00E6C7]/35 text-xs text-emerald-800 dark:text-[#00E6C7] font-semibold">
              {statusNotice}
            </div>
          )}
        </form>
      </aside>

      {/* Gallery Canvas Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <div className="px-4 sm:px-6 py-3 bg-white dark:bg-[#080D19] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#00D5FF]" />
            <span className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF]">
              {isAr
                ? `معرض الصور المُنشأة (${filteredImages.length})`
                : `Generated Gallery (${filteredImages.length})`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="img-gallery-filter"
              className="text-[11px] text-slate-500 dark:text-slate-400"
            >
              {isAr ? 'تصفية:' : 'Filter:'}
            </label>
            <select
              id="img-gallery-filter"
              value={filterStyle}
              onChange={(e) => setFilterStyle(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101A30] px-2.5 py-1 text-xs text-[#080D19] dark:text-[#F5F8FF] focus:border-[#00D5FF] focus:outline-none"
            >
              <option value="all">{isAr ? `الكل (${images.length})` : `All (${images.length})`}</option>
              {STYLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isAr ? opt.labelAr : opt.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {filteredImages.length === 0 ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#101A30] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-[#00D5FF] shadow-2xs">
                <ImageIcon className="w-7 h-7" />
              </div>
              <h2 className="text-base font-extrabold text-[#080D19] dark:text-[#F5F8FF]">
                {isAr ? 'لا توجد صور مُنشأة بعد' : 'No Generated Images Yet'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {isAr
                  ? 'أدخل وصفاً واضحاً في لوحة الإنشاء واختر الأسلوب والمقاس والدقة، ثم اضغط توليد لبناء صورك أو استخدامها في مشاهد الفيديو.'
                  : 'Enter a descriptive prompt, choose style and aspect ratio, and generate images directly or send them to video scenes.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredImages.map((img) => {
                const styleMeta = STYLE_OPTIONS.find((s) => s.id === img.style);
                return (
                  <article
                    key={img.id}
                    className="bg-white dark:bg-[#101A30] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs flex flex-col"
                  >
                    <div className="relative aspect-square bg-slate-100 dark:bg-[#080D19] overflow-hidden group">
                      <img
                        src={img.dataUrl}
                        alt={img.prompt}
                        className="w-full h-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewItem(img)}
                        aria-label={isAr ? 'عرض بالحجم الكامل' : 'Full View'}
                        className="absolute top-2.5 left-2.5 p-2 rounded-lg bg-[#080D19]/75 text-white opacity-90 hover:opacity-100 cursor-pointer"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] line-clamp-2">
                          {img.prompt}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                          <span dir="ltr">{img.aspectRatio}</span>
                          <span>·</span>
                          <span dir="ltr">{img.resolution}</span>
                          <span>·</span>
                          <span>
                            {styleMeta ? (isAr ? styleMeta.labelAr : styleMeta.labelEn) : img.style}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleDownloadImage(img)}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00D5FF] text-[11px] font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#00D5FF]" />
                          <span>{isAr ? 'تنزيل' : 'Download'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyImage(img)}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00D5FF] text-[11px] font-semibold cursor-pointer"
                        >
                          {copiedId === img.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#00E6C7]" />
                              <span>{isAr ? 'تم النسخ' : 'Copied'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-[#1677FF] dark:text-[#00D5FF]" />
                              <span>{isAr ? 'نسخ' : 'Copy'}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setPrompt(img.prompt);
                            runGeneration(img.prompt);
                          }}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00D5FF] text-[11px] font-semibold cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#1677FF] dark:text-[#00D5FF]" />
                          <span>{isAr ? 'إعادة توليد' : 'Regenerate'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPrompt(img.prompt)}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00D5FF] text-[11px] font-semibold cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5 text-[#875BFF]" />
                          <span>{isAr ? 'تعديل الوصف' : 'Edit Prompt'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onUseAsVideoScene(img)}
                          className="col-span-2 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold cursor-pointer"
                        >
                          <Film className="w-3.5 h-3.5 text-[#00D5FF]" />
                          <span>{isAr ? 'استخدام كمشهد في الفيديو' : 'Use as Video Scene'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onSaveToProject(img);
                            setStatusNotice(
                              isAr
                                ? 'تم حفظ الصورة ضمن أصول المشروع الحالي.'
                                : 'Saved image to current project assets.'
                            );
                          }}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-[#080D19] hover:bg-slate-200 dark:hover:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                        >
                          <FolderPlus className="w-3.5 h-3.5 text-[#00E6C7]" />
                          <span>{isAr ? 'حفظ بالمشروع' : 'Save Asset'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteImage(img.id)}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 text-[11px] font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'حذف' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'معاينة الصورة بالحجم الكامل' : 'Full Image Preview'}
          className="fixed inset-0 z-50 bg-[#080D19]/85 flex items-center justify-center p-4"
        >
          <div className="relative max-w-4xl w-full bg-white dark:bg-[#101A30] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] truncate">
                {previewItem.prompt}
              </p>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label={isAr ? 'إغلاق المعاينة' : 'Close Preview'}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#1677FF] dark:text-slate-400 dark:hover:text-[#00D5FF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#080D19] flex items-center justify-center max-h-[75vh] overflow-hidden">
              <img
                src={previewItem.dataUrl}
                alt={previewItem.prompt}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
