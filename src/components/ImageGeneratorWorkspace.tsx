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
import type {
  GeneratedImageItem,
  ImageAspectRatioOption,
  ImageResolutionOption,
  ImageStylePreset,
} from '../types/studio';
import { safeParseJsonResponse } from '../utils/httpUtils';

interface ImageGeneratorWorkspaceProps {
  images: GeneratedImageItem[];
  initialPrompt?: string;
  onAddImages: (items: GeneratedImageItem[]) => void;
  onDeleteImage: (id: string) => void;
  onUseAsVideoScene: (img: GeneratedImageItem) => void;
  onSaveToProject: (img: GeneratedImageItem) => void;
}

const STYLE_OPTIONS: Array<{ id: ImageStylePreset; label: string }> = [
  { id: 'realistic', label: 'واقعي (Realistic)' },
  { id: 'cinematic', label: 'سينمائي (Cinematic)' },
  { id: 'illustration', label: 'رسم توضيحي (Illustration)' },
  { id: '3d', label: 'ثلاثي الأبعاد (3D)' },
  { id: 'minimal', label: 'بسيط أنيق (Minimal)' },
  { id: 'whiteboard', label: 'رسم وايت بورد' },
  { id: 'corporate', label: 'تجاري حديث' },
  { id: 'anime', label: 'أنمي (Anime)' },
  { id: 'custom', label: 'مخصص حسب الوصف' },
];

const ASPECT_OPTIONS: Array<{ id: ImageAspectRatioOption; label: string }> = [
  { id: '1:1', label: '1:1 مربع' },
  { id: '4:5', label: '4:5 بورتريه' },
  { id: '9:16', label: '9:16 عمودي' },
  { id: '16:9', label: '16:9 عريض' },
  { id: '3:2', label: '3:2 أفقي' },
  { id: '2:3', label: '2:3 طولي' },
];

const RESOLUTION_OPTIONS: ImageResolutionOption[] = ['1K', '2K', '4K'];

export const ImageGeneratorWorkspace: React.FC<ImageGeneratorWorkspaceProps> = ({
  images,
  initialPrompt,
  onAddImages,
  onDeleteImage,
  onUseAsVideoScene,
  onSaveToProject,
}) => {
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
  const [modelId, setModelId] = useState<string>('gemini-3.1-flash-lite-image');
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
      setErrorMsg('حجم الصورة المرجعية يتجاوز الحد المسموح (10 ميجابايت).');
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
          setStatusNotice(`جاري توليد الصورة ${i + 1} من ${totalToGenerate}...`);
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
          error?: string;
        }>(res);

        if (!res.ok || !data.images?.length) {
          throw new Error(data.error || 'تعذر توليد الصورة عبر نموذج الذكاء الاصطناعي.');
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

      setStatusNotice(`تم توليد ${completedCount} صورة بنجاح.`);
    } catch (err) {
      if (completedCount > 0) {
        setStatusNotice(`تم حفظ ${completedCount} صورة في المعرض.`);
      } else {
        setStatusNotice(null);
      }
      setErrorMsg(err instanceof Error ? err.message : 'فشل توليد الصورة.');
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
      setErrorMsg('تعذر نسخ الصورة في هذا المتصفح؛ استخدم زر التحميل المباشر.');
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
      aria-label="إنشاء الصور بالذكاء الاصطناعي"
      className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1120]"
    >
      {/* Controls Panel */}
      <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 bg-white dark:bg-[#0F1B2E] border-b lg:border-b-0 lg:border-e border-[#CBD5E1] dark:border-slate-800 overflow-y-auto p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#13879A]/15 text-[#13879A] flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-[#2A3890] dark:text-white">
                إنشاء الصور بالذكاء الاصطناعي
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                حوّل أوامرك النصية أو صورك المرجعية إلى صور احترافية عالية الدقة
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runGeneration();
          }}
          className="space-y-3.5"
        >
          <div className="space-y-1">
            <label htmlFor="img-prompt-input" className="block text-xs font-bold text-[#2A3890] dark:text-sky-300">
              وصف الصورة المطلوبة (Prompt)
            </label>
            <textarea
              id="img-prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="مثال: روبوت تقني أنيق داخل مكتب مستقبلي بإضاءة نيلية وتركواز..."
              className="w-full rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#2D3748] dark:text-slate-100 focus:border-[#13879A] focus:outline-none resize-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="img-negative-input" className="block text-xs font-bold text-[#2A3890] dark:text-sky-300">
              عناصر مستبعدة (Negative Prompt — اختياري)
            </label>
            <input
              id="img-negative-input"
              type="text"
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              placeholder="مثال: نص مشوّه، ضبابية، إضاءة باهتة..."
              className="w-full rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#2D3748] dark:text-slate-100 focus:border-[#13879A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="img-model-select" className="block text-xs font-bold text-[#2A3890] dark:text-sky-300">
                نموذج التوليد
              </label>
              <select
                id="img-model-select"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-[#2D3748] dark:text-slate-100 focus:border-[#13879A] focus:outline-none"
              >
                <option value="gemini-3.1-flash-lite-image">AFH AI Image (سريع)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="img-style-select" className="block text-xs font-bold text-[#2A3890]">
                الأسلوب البصري
              </label>
              <select
                id="img-style-select"
                value={style}
                onChange={(e) => setStyle(e.target.value as ImageStylePreset)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <span className="block text-xs font-bold text-[#2A3890]">نسبة الأبعاد</span>
            <div className="grid grid-cols-3 gap-1.5">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAspectRatio(opt.id)}
                  className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    aspectRatio === opt.id
                      ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                      : 'border-[#CBD5E1] bg-white text-[#2D3748] hover:bg-[#F6F8FA]'
                  }`}
                >
                  <span dir="ltr">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <span className="block text-xs font-bold text-[#2A3890]">الدقة</span>
              <div className="grid grid-cols-3 gap-1">
                {RESOLUTION_OPTIONS.map((resOpt) => (
                  <button
                    key={resOpt}
                    type="button"
                    onClick={() => setResolution(resOpt)}
                    dir="ltr"
                    className={`py-1.5 rounded-lg border text-xs font-mono-tabular font-semibold cursor-pointer ${
                      resolution === resOpt
                        ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                        : 'border-[#CBD5E1] bg-white text-[#2D3748]'
                    }`}
                  >
                    {resOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="img-count-select" className="block text-xs font-bold text-[#2A3890]">
                عدد الصور
              </label>
              <select
                id="img-count-select"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              >
                <option value={1}>1 صورة</option>
                <option value={2}>2 صورتان</option>
                <option value={3}>3 صور</option>
                <option value={4}>4 صور</option>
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
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] hover:border-[#FF6F61] text-xs font-semibold text-[#2A3890] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#FF6F61]" />
                <span>{refImageName ? `مرجع: ${refImageName}` : 'صورة مرجعية (اختياري)'}</span>
              </button>
              {refImageBase64 && (
                <button
                  type="button"
                  onClick={() => {
                    setRefImageBase64(null);
                    setRefImageName(null);
                  }}
                  aria-label="إزالة الصورة المرجعية"
                  className="p-2 rounded-lg border border-[#CBD5E1] text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isGenerating || !prompt.trim()}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#FF6F61]" />
                <span>جاري إنشاء الصور...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 text-[#FF6F61]" />
                <span>توليد الصورة بالذكاء الاصطناعي</span>
              </>
            )}
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {statusNotice && !errorMsg && (
            <div className="p-2.5 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-emerald-800 font-semibold">
              {statusNotice}
            </div>
          )}
        </form>
      </aside>

      {/* Gallery Canvas Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <div className="px-4 sm:px-6 py-3 bg-white dark:bg-[#0F1B2E] border-b border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#13879A]" />
            <span className="text-xs font-bold text-[#2A3890] dark:text-white">
              معرض الصور المُنشأة ({filteredImages.length})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="img-gallery-filter" className="text-[11px] text-slate-500 dark:text-slate-400">
              تصفية حسب النمط:
            </label>
            <select
              id="img-gallery-filter"
              value={filterStyle}
              onChange={(e) => setFilterStyle(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 px-2.5 py-1 text-xs text-[#2D3748] dark:text-slate-200 focus:border-[#13879A] focus:outline-none"
            >
              <option value="all">الكل ({images.length})</option>
              {STYLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {filteredImages.length === 0 ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#162033] border border-[#CBD5E1] dark:border-slate-700 flex items-center justify-center text-[#13879A] shadow-2xs">
                <ImageIcon className="w-7 h-7" />
              </div>
              <h2 className="text-base font-extrabold text-[#2A3890] dark:text-white">
                لا توجد صور مُنشأة بعد
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                أدخل وصفاً واضحاً في لوحة الإنشاء واختر الأسلوب والمقاس والدقة، ثم اضغط توليد
                لبناء صورك وحفظها أو استخدامها مباشرة داخل مشاهد الفيديو.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredImages.map((img) => (
                <article
                  key={img.id}
                  className="bg-white dark:bg-[#162033] rounded-2xl border border-[#CBD5E1] dark:border-slate-700 overflow-hidden shadow-2xs flex flex-col"
                >
                  <div className="relative aspect-square bg-[#EDF2F7] overflow-hidden group">
                    <img
                      src={img.dataUrl}
                      alt={img.prompt}
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setPreviewItem(img)}
                      aria-label="عرض بالحجم الكامل"
                      className="absolute top-2.5 left-2.5 p-2 rounded-lg bg-slate-900/70 text-white opacity-90 hover:opacity-100 cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#2A3890] line-clamp-2">{img.prompt}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 font-mono-tabular">
                        <span dir="ltr">{img.aspectRatio}</span>
                        <span>·</span>
                        <span dir="ltr">{img.resolution}</span>
                        <span>·</span>
                        <span>{STYLE_OPTIONS.find((s) => s.id === img.style)?.label || img.style}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#E2E8F0]">
                      <button
                        type="button"
                        onClick={() => handleDownloadImage(img)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-[#CBD5E1] hover:border-[#FF6F61] text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#FF6F61]" />
                        <span>تنزيل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyImage(img)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-[#CBD5E1] hover:border-[#FF6F61] text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                      >
                        {copiedId === img.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#10B981]" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#2A3890]" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPrompt(img.prompt);
                          runGeneration(img.prompt);
                        }}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-[#CBD5E1] hover:border-[#FF6F61] text-[11px] font-semibold text-[#2D3748] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#2A3890]" />
                        <span>إعادة توليد</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPrompt(img.prompt)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-[#CBD5E1] hover:border-[#FF6F61] text-[11px] font-semibold text-[#2D3748] cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-[#FF6F61]" />
                        <span>تعديل الوصف</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onUseAsVideoScene(img)}
                        className="col-span-2 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white text-xs font-bold cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5 text-[#FF6F61]" />
                        <span>استخدام كمشهد في الفيديو</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSaveToProject(img);
                          setStatusNotice('تم حفظ الصورة ضمن أصول المشروع الحالي.');
                        }}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#EDF2F7] hover:bg-[#E2E4F0] text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>حفظ بالمشروع</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteImage(img.id)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-red-200 hover:bg-red-50 text-[11px] font-semibold text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة الصورة بالحجم الكامل"
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
        >
          <div className="relative max-w-4xl w-full bg-white rounded-2xl border border-[#CBD5E1] overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#2A3890] truncate">{previewItem.prompt}</p>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="إغلاق المعاينة"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#0F172A] flex items-center justify-center max-h-[75vh] overflow-hidden">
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
