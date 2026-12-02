import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { OFFICIAL_AFH_LOGO_PATH } from '../data/presets';
import { renderWhiteboardFrame } from '../engine/canvasRenderer';
import { estimateLessonRunCost } from '../engine/costEstimator';
import { runAutomatedLessonPipeline } from '../engine/lessonVideoRunner';
import {
  AFH_EDU_SLOGAN,
  INITIAL_LESSON_STAGES,
  LESSON_SUBJECT_OPTIONS,
  LESSON_VOICE_PRESETS,
} from '../engine/systemInstructions';
import { computeTimeline } from '../engine/timeline';
import type {
  AutomatedLessonRunResult,
  LessonAspectRatio,
  LessonAttachmentInput,
  LessonInputConfig,
  LessonStageProgress,
  LessonSubject,
  LessonVideoStyleMode,
  LessonVoiceId,
  ProjectState,
  QualityReportEntry,
} from '../types/studio';
import { safeParseJsonResponse } from '../utils/httpUtils';

interface AutomatedLessonStudioProps {
  brandLogoDataUrl?: string;
  onUpdateBrandLogo: (logoDataUrl?: string) => void;
  onOpenInManualEditor: (project: ProjectState) => void;
  onNotify?: (title: string, message: string, type?: 'info' | 'success' | 'warning') => void;
}

const ACCEPTED_LESSON_FILES =
  '.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json,.mp4,.webm';

async function fileToLessonAttachment(
  file: File,
  purpose: LessonAttachmentInput['purpose']
): Promise<LessonAttachmentInput> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const dataBase64 = btoa(binary);
  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    dataBase64,
    purpose,
  };
}

export const AutomatedLessonStudio: React.FC<AutomatedLessonStudioProps> = ({
  brandLogoDataUrl,
  onUpdateBrandLogo,
  onOpenInManualEditor,
  onNotify,
}) => {
  const [subject, setSubject] = useState<LessonSubject>('math');
  const [lessonTitle, setLessonTitle] = useState('');
  const [gradeLevel, setGradeLevel] = useState('الصف الثالث الإعدادي');
  const [sourceText, setSourceText] = useState('');
  const [sourceAttachments, setSourceAttachments] = useState<LessonAttachmentInput[]>([]);
  const [qaAttachments, setQaAttachments] = useState<LessonAttachmentInput[]>([]);
  const [referenceAttachments, setReferenceAttachments] = useState<LessonAttachmentInput[]>([]);
  const [extraNotes, setExtraNotes] = useState('');
  const [strictAdherence, setStrictAdherence] = useState(false);

  const [aspectRatio, setAspectRatio] = useState<LessonAspectRatio>('9:16');
  const [videoStyleMode, setVideoStyleMode] = useState<LessonVideoStyleMode>('hybrid');
  const [voiceId, setVoiceId] = useState<LessonVoiceId>('eg-male-tarek');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.3);

  const [showOptionalSection, setShowOptionalSection] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [serverStatus, setServerStatus] = useState<{
    geminiConfigured: boolean;
    ffmpegAvailable: boolean;
  } | null>(null);

  // Voice preview state
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [voicePreviewError, setVoicePreviewError] = useState<string | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  // Pipeline execution state
  const [phase, setPhase] = useState<'input' | 'running' | 'results'>('input');
  const [stages, setStages] = useState<LessonStageProgress[]>(() =>
    INITIAL_LESSON_STAGES.map((s) => ({ ...s }))
  );
  const [liveLogs, setLiveLogs] = useState<QualityReportEntry[]>([]);
  const [previewProject, setPreviewProject] = useState<ProjectState | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [result, setResult] = useState<AutomatedLessonRunResult | null>(null);
  const [resultTab, setResultTab] = useState<'video' | 'reports'>('video');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewLogoRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    fetch('/api/lesson/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setServerStatus(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const img = new Image();
    img.src = brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH;
    img.onload = () => {
      previewLogoRef.current = img;
    };
  }, [brandLogoDataUrl]);

  // Render live canvas preview frame while pipeline is running
  useEffect(() => {
    if (phase !== 'running' || !previewProject || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { totalDurationSec } = computeTimeline(previewProject.scenes);
    const sampleTime = Math.min(3.5, totalDurationSec * 0.35);
    renderWhiteboardFrame(ctx, previewProject, sampleTime, {
      logoImg: previewLogoRef.current,
    });
  }, [phase, previewProject]);

  // Cleanup generated object URL on unmount / replace
  useEffect(() => {
    return () => {
      if (result?.videoUrl) {
        URL.revokeObjectURL(result.videoUrl);
      }
      if (voiceAudioRef.current) {
        voiceAudioRef.current.pause();
      }
    };
  }, [result]);

  const inputConfig: LessonInputConfig = useMemo(
    () => ({
      subject,
      lessonTitle,
      gradeLevel,
      sourceText,
      extraNotes,
      strictAdherence,
      aspectRatio,
      videoStyleMode,
      voiceId,
      fps: 30,
      sourceAttachments,
      qaAttachments,
      referenceAttachments,
    }),
    [
      subject,
      lessonTitle,
      gradeLevel,
      sourceText,
      extraNotes,
      strictAdherence,
      aspectRatio,
      videoStyleMode,
      voiceId,
      sourceAttachments,
      qaAttachments,
      referenceAttachments,
    ]
  );

  const costEstimate = useMemo(() => estimateLessonRunCost(inputConfig), [inputConfig]);

  const canStart =
    Boolean(lessonTitle.trim()) &&
    Boolean(gradeLevel.trim()) &&
    (Boolean(sourceText.trim()) || sourceAttachments.length > 0);

  const handleAttachFiles = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<LessonAttachmentInput[]>>,
    purpose: LessonAttachmentInput['purpose'],
    maxFiles = 6
  ) => {
    const files = Array.from(e.target.files || []).slice(0, maxFiles);
    e.target.value = '';
    if (files.length === 0) return;

    const parsed: LessonAttachmentInput[] = [];
    for (const f of files) {
      if (f.size > 15 * 1024 * 1024) {
        onNotify?.('ملف كبير جداً', `الملف "${f.name}" يتجاوز الحد الأقصى (15 ميجابايت).`, 'warning');
        continue;
      }
      parsed.push(await fileToLessonAttachment(f, purpose));
    }
    setter((prev) => [...prev, ...parsed].slice(0, maxFiles));
  };

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify?.('صيغة غير صالحة', 'يرجى اختيار ملف صورة (PNG مفضّل للشعار).', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateBrandLogo(reader.result);
        onNotify?.('تم تحديث الشعار', 'تم حفظ شعار المنصة وتطبيقه على العلامة المائية والمقدمة.', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePreviewVoice = async () => {
    if (isPreviewingVoice) {
      voiceAudioRef.current?.pause();
      setIsPreviewingVoice(false);
      return;
    }
    setVoicePreviewError(null);
    setIsPreviewingVoice(true);
    try {
      const res = await fetch('/api/lesson/voice-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceId }),
      });
      const data = await safeParseJsonResponse<{
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      }>(res);
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'تعذر تشغيل معاينة الصوت.');
      }

      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      voiceAudioRef.current = audio;
      audio.onended = () => setIsPreviewingVoice(false);
      audio.onerror = () => setIsPreviewingVoice(false);
      await audio.play();
    } catch (err) {
      setIsPreviewingVoice(false);
      setVoicePreviewError(err instanceof Error ? err.message : 'تعذر تشغيل معاينة الصوت.');
    }
  };

  const handleStartPipeline = async () => {
    if (!canStart) return;
    if (result?.videoUrl) {
      URL.revokeObjectURL(result.videoUrl);
    }
    setResult(null);
    setRunError(null);
    setLiveLogs([]);
    setPreviewProject(null);
    setStages(INITIAL_LESSON_STAGES.map((s) => ({ ...s })));
    setPhase('running');

    try {
      const output = await runAutomatedLessonPipeline(
        inputConfig,
        {
          logoDataUrl: brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH,
          watermarkOpacity,
        },
        {
          onStagesUpdate: (nextStages) => setStages([...nextStages]),
          onProjectPreviewUpdate: (proj) => setPreviewProject(proj),
          onLogEntry: (entry) => setLiveLogs((prev) => [...prev, entry]),
        }
      );

      setResult(output);
      setResultTab('video');
      setPhase('results');
      onNotify?.(
        'تم إنتاج فيديو الدرس بنجاح',
        `${lessonTitle} — ${output.width}×${output.height} (${output.durationSec} ثانية)`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء الإنتاج الأوتوماتيكي.';
      setRunError(msg);
      onNotify?.('تعذر إكمال الإنتاج', msg, 'warning');
    }
  };

  const completedStagesCount = stages.filter((s) => s.status === 'completed').length;
  const progressPct = Math.round((completedStagesCount / stages.length) * 100);

  return (
    <div
      dir="rtl"
      data-testid="automated-lesson-studio"
      className="flex-1 min-h-0 overflow-y-auto bg-[#F5F8FF] dark:bg-[#080D19] p-4 md:p-6"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Studio Header */}
        <header className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3.5">
            <img
              src={brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH}
              alt="شعار AFH AI"
              className="w-11 h-11 rounded-xl object-contain bg-[#080D19] p-1 border border-slate-700/50"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg md:text-xl font-extrabold text-[#080D19] dark:text-white">
                  استوديو دروس AFH AI الأوتوماتيكي
                </h1>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#1677FF]/10 text-[#1677FF] dark:bg-[#00D5FF]/15 dark:text-[#00D5FF]">
                  {AFH_EDU_SLOGAN}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                ارفع الدرس واضغط «ابدأ» — ينتج التطبيق الفيديو التعليمي MP4 الكامل عبر 9 مراحل تلقائية دون توقف.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#162033] text-xs font-bold text-[#080D19] dark:text-slate-100 hover:border-[#1677FF] transition-colors cursor-pointer"
            >
              <Settings2 className="w-4 h-4 text-[#1677FF]" />
              <span>الإعدادات والشعار</span>
            </button>
          </div>
        </header>

        {/* PHASE 1: INPUT SCREEN */}
        {phase === 'input' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Main Lesson Form (8 cols) */}
            <section className="lg:col-span-8 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="lesson-subject" className="block text-xs font-bold text-[#080D19] dark:text-slate-200">
                    المادة الدراسية
                  </label>
                  <select
                    id="lesson-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as LessonSubject)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2.5 text-sm text-[#080D19] dark:text-white focus:border-[#1677FF] focus:outline-none"
                  >
                    {LESSON_SUBJECT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.labelAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lesson-title" className="block text-xs font-bold text-[#080D19] dark:text-slate-200">
                    اسم الدرس
                  </label>
                  <input
                    id="lesson-title"
                    type="text"
                    value={lessonTitle}
                    onChange={(e) => setLessonTitle(e.target.value)}
                    placeholder="مثال: نظرية فيثاغورس"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2.5 text-sm text-[#080D19] dark:text-white focus:border-[#1677FF] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lesson-grade" className="block text-xs font-bold text-[#080D19] dark:text-slate-200">
                    الصف الدراسي
                  </label>
                  <input
                    id="lesson-grade"
                    type="text"
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    placeholder="مثال: الصف الثالث الإعدادي"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2.5 text-sm text-[#080D19] dark:text-white focus:border-[#1677FF] focus:outline-none"
                  />
                </div>
              </div>

              {/* Lesson Source Text + File Upload */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="lesson-source-text" className="text-xs font-bold text-[#080D19] dark:text-slate-200">
                    مصدر الدرس (نص أو PDF أو صور صفحات الكتاب)
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1677FF]/10 hover:bg-[#1677FF]/15 text-[#1677FF] dark:text-[#00D5FF] text-xs font-bold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>رفع PDF / صور الكتاب</span>
                    <input
                      type="file"
                      multiple
                      accept={ACCEPTED_LESSON_FILES}
                      onChange={(e) => handleAttachFiles(e, setSourceAttachments, 'source', 6)}
                      className="hidden"
                    />
                  </label>
                </div>

                <textarea
                  id="lesson-source-text"
                  rows={5}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="الصق هنا نص الدرس أو التعريفات والقوانين والأمثلة من الكتاب (أو ارفع ملف PDF / صور الصفحات ليقرأها الذكاء الاصطناعي مباشرة)..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080D19] p-3 text-sm text-[#080D19] dark:text-white leading-relaxed focus:border-[#1677FF] focus:outline-none"
                />

                {sourceAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {sourceAttachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#162033] border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#1677FF]" />
                        <span className="truncate max-w-[160px]">{att.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSourceAttachments((prev) => prev.filter((x) => x.id !== att.id))
                          }
                          aria-label={`إزالة ${att.name}`}
                          className="text-slate-400 hover:text-red-500 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Aspect Ratio & Video Style */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-[#080D19] dark:text-slate-200">
                    نسبة العرض والإطارات (30 إطار/ث)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: '9:16', label: 'تيك توك / ريلز', dims: '1080×1920' },
                        { id: '16:9', label: 'يوتيوب / شاشة', dims: '1920×1080' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAspectRatio(opt.id)}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                          aspectRatio === opt.id
                            ? 'border-[#1677FF] bg-[#1677FF]/8 text-[#1677FF] dark:text-[#00D5FF] ring-1 ring-[#1677FF]/30'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{opt.label}</div>
                        <div dir="ltr" className="text-[11px] font-mono-tabular opacity-80 mt-0.5 text-right">
                          {opt.id} · {opt.dims}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-bold text-[#080D19] dark:text-slate-200">
                    نمط الفيديو التعليمي
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'whiteboard', label: 'وايت بورد حقيقي', sub: 'رسم وقلم 100%' },
                        { id: 'animated-images', label: 'صور محرّكة', sub: 'AI + موشن' },
                        { id: 'hybrid', label: 'مزيج تلقائي', sub: 'الأمثل لكل مشهد' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVideoStyleMode(opt.id)}
                        className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                          videoStyleMode === opt.id
                            ? 'border-[#1677FF] bg-[#1677FF]/8 text-[#1677FF] dark:text-[#00D5FF] ring-1 ring-[#1677FF]/30'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{opt.label}</div>
                        <div className="text-[10px] opacity-80 mt-0.5">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Voice Selector + Preview */}
              <div className="space-y-2">
                <label htmlFor="lesson-voice" className="block text-xs font-bold text-[#080D19] dark:text-slate-200">
                  صوت التعليق العربي
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    id="lesson-voice"
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value as LessonVoiceId)}
                    className="flex-1 min-w-[230px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2.5 text-sm text-[#080D19] dark:text-white focus:border-[#1677FF] focus:outline-none"
                  >
                    {LESSON_VOICE_PRESETS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.labelAr}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handlePreviewVoice}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#1677FF]/40 bg-[#1677FF]/8 hover:bg-[#1677FF]/15 text-[#1677FF] dark:text-[#00D5FF] text-xs font-bold transition-colors cursor-pointer"
                  >
                    {isPreviewingVoice ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>إيقاف المعاينة</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4" />
                        <span>معاينة الصوت</span>
                      </>
                    )}
                  </button>
                </div>
                {voicePreviewError && (
                  <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                    {voicePreviewError}
                  </p>
                )}
              </div>

              {/* Collapsible Optional Inputs */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => setShowOptionalSection((v) => !v)}
                  aria-expanded={showOptionalSection}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#1677FF] cursor-pointer"
                >
                  {showOptionalSection ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>إضافات اختيارية (صور أسئلة وحلول، مرجع بصري، ملاحظات التزام)</span>
                </button>

                {showOptionalSection && (
                  <div className="mt-4 space-y-4 bg-slate-50 dark:bg-[#080D19]/70 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5 p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] cursor-pointer hover:border-[#1677FF]">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#080D19] dark:text-white">
                          <ImageIcon className="w-4 h-4 text-[#1677FF]" />
                          صور أسئلة وحلول ({qaAttachments.length})
                        </span>
                        <span className="text-[11px] text-slate-500">تدخل في الأمثلة والاختبارات</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*,.pdf"
                          onChange={(e) => handleAttachFiles(e, setQaAttachments, 'qa', 4)}
                          className="hidden"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] cursor-pointer hover:border-[#00E6C7]">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#080D19] dark:text-white">
                          <Film className="w-4 h-4 text-[#00E6C7]" />
                          صورة أو فيديو مرجعي ({referenceAttachments.length})
                        </span>
                        <span className="text-[11px] text-slate-500">لتوجيه الأسلوب والمستوى</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*,video/*"
                          onChange={(e) => handleAttachFiles(e, setReferenceAttachments, 'reference', 2)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="lesson-extra-notes" className="block text-xs font-bold text-[#080D19] dark:text-slate-200">
                        ملاحظات إضافية
                      </label>
                      <input
                        id="lesson-extra-notes"
                        type="text"
                        value={extraNotes}
                        onChange={(e) => setExtraNotes(e.target.value)}
                        placeholder="مثال: التزم بالنص بدون تعديل، أو ركز على المسائل الكلامية..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2 text-xs text-[#080D19] dark:text-white focus:border-[#1677FF] focus:outline-none"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#080D19] dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={strictAdherence}
                        onChange={(e) => setStrictAdherence(e.target.checked)}
                        className="rounded border-slate-300 text-[#1677FF] focus:ring-[#1677FF]"
                      />
                      <span>التزم بالنص بدون تعديل (حافظ على الصياغة الحرفية وسجل الملاحظات في التقرير فقط)</span>
                    </label>
                  </div>
                )}
              </div>
            </section>

            {/* Pre-Run Estimate & Start CTA (4 cols) */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#1677FF]" />
                  <h2 className="text-sm font-extrabold text-[#080D19] dark:text-white">
                    تقدير التشغيل قبل البدء
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500 text-[11px]">المشاهد المتوقعة</div>
                    <div className="text-base font-extrabold text-[#080D19] dark:text-white font-mono-tabular mt-0.5">
                      {costEstimate.estimatedScenes} مشاهد
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500 text-[11px]">المدة التقديرية</div>
                    <div className="text-base font-extrabold text-[#080D19] dark:text-white font-mono-tabular mt-0.5">
                      ~{costEstimate.estimatedDurationSec} ث
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500 text-[11px]">إجمالي الطلبات</div>
                    <div className="text-base font-extrabold text-[#1677FF] font-mono-tabular mt-0.5">
                      {costEstimate.totalRequests} طلب
                    </div>
                  </div>
                  <div className="col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-slate-500 text-[11px]">تفصيل الوسائط</span>
                    <span className="text-xs font-bold text-[#080D19] dark:text-white font-mono-tabular">
                      {costEstimate.llmRequests} نص · {costEstimate.ttsRequests} صوت · {costEstimate.imageRequests} صورة
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#1677FF]/8 border border-[#1677FF]/20 text-xs text-[#080D19] dark:text-slate-100 font-semibold">
                  {costEstimate.freeTierSummary}
                </div>

                <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {costEstimate.notes.map((n, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-[#00E6C7] font-bold">•</span>
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  data-testid="lesson-start-btn"
                  disabled={!canStart}
                  onClick={handleStartPipeline}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-l from-[#1677FF] to-[#00B8D9] hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md transition-opacity cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>ابدأ إنتاج الفيديو الأوتوماتيكي</span>
                </button>

                {!canStart && (
                  <p className="text-[11px] text-slate-500 text-center">
                    أدخل اسم الدرس، الصف، ونص الدرس أو ارفع ملفات الكتاب لتفعيل الزر.
                  </p>
                )}
              </div>

              {/* Immutable Identity Card */}
              <div className="bg-[#080D19] text-white rounded-2xl p-4 space-y-2 border border-slate-800">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#00E6C7]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>التعليمات الثابتة مفعّلة تلقائياً</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  كل الدروس تمر بالمراجعة العلمية، التدقيق الحسابي البرمجي، المحاكاة التفاعلية، السبورة الصافية بألوان AFH AI، والمقدمة والخاتمة تلقائياً دون إعداد يدوي.
                </p>
              </div>
            </aside>
          </div>
        )}

        {/* PHASE 2: ZERO-STOP RUNNING VIEW */}
        {phase === 'running' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section className="lg:col-span-7 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#080D19] dark:text-white">
                    جاري الإنتاج الأوتوماتيكي الكامل...
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lessonTitle} · {gradeLevel} ({aspectRatio} @ 30 FPS)
                  </p>
                </div>
                <span className="font-mono-tabular text-sm font-extrabold text-[#1677FF]">
                  {progressPct}%
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-[#1677FF] to-[#00E6C7] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="space-y-2">
                {stages.map((st) => (
                  <div
                    key={st.id}
                    className={`p-3 rounded-xl border flex items-start gap-3 transition-colors ${
                      st.status === 'running'
                        ? 'border-[#1677FF] bg-[#1677FF]/6'
                        : st.status === 'completed'
                          ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20'
                          : st.status === 'error'
                            ? 'border-red-300 bg-red-50/60 dark:bg-red-950/30'
                            : 'border-slate-200 dark:border-slate-800 opacity-70'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {st.status === 'running' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#1677FF]" />
                      ) : st.status === 'completed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : st.status === 'error' ? (
                        <AlertTriangle className="w-4 h-4 text-red-500" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-[#080D19] dark:text-white">
                        {st.titleAr}
                      </div>
                      {st.detail && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          {st.detail}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {runError && (
                <div role="alert" className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-3">
                  <div className="flex items-start gap-2 text-xs font-bold text-red-700 dark:text-red-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{runError}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleStartPipeline}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1677FF] text-white text-xs font-bold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>إعادة المحاولة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhase('input')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <span>العودة للمدخلات</span>
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Live Canvas Preview & Recovery Log */}
            <aside className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="text-xs font-extrabold text-[#080D19] dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#00E6C7]" />
                  <span>معاينة الإطارات الحية</span>
                </div>
                <div className="bg-[#080D19] rounded-xl p-3 flex items-center justify-center">
                  <canvas
                    ref={previewCanvasRef}
                    width={aspectRatio === '9:16' ? 540 : 960}
                    height={aspectRatio === '9:16' ? 960 : 540}
                    className={`rounded-lg bg-white ${
                      aspectRatio === '9:16' ? 'max-h-[340px] w-auto' : 'w-full h-auto'
                    }`}
                  />
                </div>
              </div>

              <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                <div className="text-xs font-extrabold text-[#080D19] dark:text-white">
                  سجل الأخطاء وإعادة المحاولة التلقائية ({liveLogs.length})
                </div>
                {liveLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد ملاحظات أو بدائل مسجلة حتى الآن.</p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {liveLogs.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300"
                      >
                        <span className="font-bold text-[#1677FF]">[{item.stage}] </span>
                        <span>{item.message}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* PHASE 3: 2-TAB RESULTS SCREEN (الفيديو + التقارير) */}
        {phase === 'results' && result && (
          <div className="space-y-4">
            {/* Top Action & Tab Bar */}
            <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2" role="tablist" aria-label="نتائج إنتاج الدرس">
                <button
                  type="button"
                  role="tab"
                  aria-selected={resultTab === 'video'}
                  onClick={() => setResultTab('video')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    resultTab === 'video'
                      ? 'bg-[#1677FF] text-white'
                      : 'bg-slate-100 dark:bg-[#162033] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  الفيديو
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={resultTab === 'reports'}
                  onClick={() => setResultTab('reports')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    resultTab === 'reports'
                      ? 'bg-[#1677FF] text-white'
                      : 'bg-slate-100 dark:bg-[#162033] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  التقارير ({result.scientificReview.length + result.qualityReport.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تم — فحص الجودة QA ناجح</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenInManualEditor(result.project)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-[#080D19] dark:text-white hover:border-[#1677FF] cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-[#1677FF]" />
                  <span>فتح في المحرر اليدوي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('input')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#162033] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>درس جديد</span>
                </button>
              </div>
            </div>

            {/* TAB 1: الفيديو */}
            {resultTab === 'video' && (
              <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="bg-[#080D19] rounded-2xl p-4 flex items-center justify-center">
                  <video
                    controls
                    playsInline
                    src={result.videoUrl}
                    className={`rounded-xl bg-black ${
                      result.width < result.height ? 'max-h-[540px] w-auto' : 'w-full max-w-3xl h-auto'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                    <span dir="ltr" className="font-mono-tabular font-bold text-[#080D19] dark:text-white">
                      {result.width}×{result.height} · {result.fps} FPS
                    </span>
                    <span>•</span>
                    <span className="font-mono-tabular">{result.durationSec} ثانية</span>
                    <span>•</span>
                    <span className="font-mono-tabular">
                      {(result.videoBlobSizeBytes / (1024 * 1024)).toFixed(2)} MB (H.264 MP4)
                    </span>
                  </div>

                  <a
                    href={result.videoUrl}
                    download={result.fileName}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#0E63DB] text-white text-xs font-extrabold transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#00E6C7]" />
                    <span>تحميل الفيديو النهائي (.mp4)</span>
                  </a>
                </div>
              </div>
            )}

            {/* TAB 2: التقارير */}
            {resultTab === 'reports' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* 1. Scientific Review Report */}
                <section className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-[#080D19] dark:text-white flex items-center gap-2">
                    <BookOpenCheck className="w-4 h-4 text-[#1677FF]" />
                    <span>تقرير المراجعة العلمية والحسابية</span>
                  </h3>
                  {result.scientificReview.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      المصدر خالٍ من الأخطاء العلمية أو الحسابية الجوهرية.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {result.scientificReview.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#1677FF]">{item.category}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                item.applied
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {item.applied ? 'تم التصحيح في الفيديو' : 'تنبيه فقط (التزام بالنص)'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500">الأصل: </span>
                            <span>{item.originalText}</span>
                          </div>
                          <div>
                            <span className="text-slate-500">الملاحظة: </span>
                            <span>{item.issue}</span>
                          </div>
                          <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            <span>التصحيح: </span>
                            <span>{item.correction}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 2. Stage 9 QA & Quality/Fallbacks Report */}
                <section className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                  <h3 className="text-sm font-extrabold text-[#080D19] dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#00E6C7]" />
                    <span>تقرير الجودة والفحص الآلي (Stage 9 QA)</span>
                  </h3>

                  <div className="space-y-2">
                    {result.qaValidation.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            chk.passed ? 'text-emerald-500' : 'text-red-500'
                          }`}
                        />
                        <div>
                          <div className="font-bold text-[#080D19] dark:text-white">{chk.labelAr}</div>
                          <div className="text-[11px] text-slate-500">{chk.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {result.qualityReport.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-bold text-[#080D19] dark:text-white">
                        سجل المعالجة والبدائل وإعادة المحاولة:
                      </div>
                      {result.qualityReport.map((qr) => (
                        <div
                          key={qr.id}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300"
                        >
                          <span className="font-bold text-[#1677FF]">[{qr.stage}] </span>
                          <span>{qr.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 3. Verified Examples & Quizzes */}
                <section className="lg:col-span-2 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-[#080D19] dark:text-white">
                    الأمثلة المحلولة ({result.workedExamples.length}) وأسئلة الاختبار الختامية ({result.quizzes.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {result.workedExamples.map((ex) => (
                      <div
                        key={ex.id}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded bg-[#1677FF] text-white text-[10px] font-bold">
                            {ex.label}
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
                            {ex.mathVerified ? 'تدقيق حسابي ✓' : 'مراجعة منطقية'}
                          </span>
                        </div>
                        <div className="font-bold text-[#080D19] dark:text-white">{ex.prompt}</div>
                        <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          {ex.steps.map((s, k) => (
                            <li key={k}>{s}</li>
                          ))}
                        </ol>
                        <div className="text-[11px] font-extrabold text-[#1677FF]">
                          الناتج النهائي: {ex.answer}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}
      </div>

      {/* STUDIO SETTINGS MODAL (Logo upload + watermark opacity + server key status — NO API key inputs) */}
      {isSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-settings-title"
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 id="lesson-settings-title" className="text-sm font-extrabold text-[#080D19] dark:text-white">
                إعدادات استوديو الدروس والشعار
              </h3>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                aria-label="إغلاق إعدادات الاستوديو"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              {/* Server API key status (read-only honest indicator) */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#080D19] dark:text-white">مفتاح Gemini على الخادم</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      serverStatus?.geminiConfigured
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {serverStatus === null
                      ? 'جاري الفحص...'
                      : serverStatus.geminiConfigured
                        ? 'مُهيّأ ويعمل'
                        : 'غير مضاف بعد'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  يُدار مفتاح API بأمان على الخادم عبر <span dir="ltr">Settings &gt; Secrets</span> ولا يتم إدخاله أو حفظه في المتصفح.
                </p>
              </div>

              {/* Logo Upload */}
              <div className="space-y-2.5">
                <span className="block font-bold text-[#080D19] dark:text-white">
                  ملف الشعار (PNG شفاف موصى به — تُزال الخلفية الداكنة تلقائياً على السبورة)
                </span>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-1.5">
                    <img
                      src={brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH}
                      alt="معاينة الشعار"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1677FF] text-white font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>رفع شعار جديد</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadLogo}
                        className="hidden"
                      />
                    </label>
                    {brandLogoDataUrl && brandLogoDataUrl !== OFFICIAL_AFH_LOGO_PATH && (
                      <button
                        type="button"
                        onClick={() => onUpdateBrandLogo(OFFICIAL_AFH_LOGO_PATH)}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                      >
                        استعادة شعار AFH AI
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Watermark opacity slider */}
              <div className="space-y-2">
                <div className="flex justify-between font-bold text-[#080D19] dark:text-white">
                  <label htmlFor="watermark-opacity">شفافية العلامة المائية بالزاوية (25% – 35%)</label>
                  <span className="font-mono-tabular text-[#1677FF]">
                    {Math.round(watermarkOpacity * 100)}%
                  </span>
                </div>
                <input
                  id="watermark-opacity"
                  type="range"
                  min={0.25}
                  max={0.35}
                  step={0.01}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-[#1677FF]"
                />
              </div>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#080D19] dark:bg-[#1677FF] text-white font-bold cursor-pointer"
              >
                حفظ وإغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
