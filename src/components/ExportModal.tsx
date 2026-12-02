import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Loader2, RefreshCw, X } from 'lucide-react';
import { renderProjectAndExportVideo } from '../engine/lessonVideoRunner';
import { computeTimeline, getCanvasDimensions } from '../engine/timeline';
import { MUSIC_LIBRARY } from '../engine/musicLibrary';
import type { ProjectState } from '../types/studio';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectState;
  defaultFps?: 30 | 60;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  project,
  defaultFps = 30,
}) => {
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progressPct, setProgressPct] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadExt, setDownloadExt] = useState<'webm' | 'mp4'>('mp4');
  const [fps, setFps] = useState<30 | 60>(defaultFps);
  const [formatChoice, setFormatChoice] = useState<'webm' | 'mp4'>('mp4');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const cancelSignalRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  useEffect(() => {
    setFps(defaultFps);
  }, [defaultFps]);

  useEffect(() => {
    return () => {
      cancelSignalRef.current.cancelled = true;
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  if (!isOpen) return null;

  const dims = getCanvasDimensions(
    project.brand.aspectRatio,
    project.brand.customWidth,
    project.brand.customHeight
  );
  const { entries, totalDurationSec } = computeTimeline(project.scenes);
  const hasVoiceAudio = project.scenes.some((s) => Boolean(s.audioBase64));
  const hasImportedVideoAudio = project.scenes.some(
    (s) => Boolean(s.customVideoDataUrl && s.preserveVideoAudio !== false)
  );
  const trackId = project.musicTrackId || 'none';
  const hasBgMusic =
    trackId !== 'none' && (trackId !== 'custom' || Boolean(project.customMusicDataUrl));
  const activeTrackLabel =
    trackId === 'custom'
      ? project.customMusicName || 'موسيقى مخصصة'
      : MUSIC_LIBRARY.find((m) => m.id === trackId)?.name || 'بدون موسيقى';

  const cancelExport = () => {
    cancelSignalRef.current.cancelled = true;
    setStatus('idle');
    setProgressPct(0);
  };

  const startExport = async () => {
    if (entries.length === 0) {
      setErrorMsg('لا يمكن تصدير الفيديو والمشروع فارغ (0 مشاهد). أضف مشهداً أولاً.');
      setStatus('error');
      return;
    }
    const signal = { cancelled: false };
    cancelSignalRef.current = signal;
    setStatus('rendering');
    setProgressPct(0);
    setErrorMsg(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    try {
      const output = await renderProjectAndExportVideo(project, {
        fps,
        format: formatChoice,
        onProgress: (pct) => setProgressPct(pct),
        cancelSignal: signal,
      });

      if (signal.cancelled) return;

      const url = URL.createObjectURL(output.blob);
      setDownloadExt(output.ext);
      setDownloadUrl(url);
      setProgressPct(100);
      setStatus('done');
    } catch (err) {
      if (signal.cancelled) return;
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تصدير الفيديو في هذا المتصفح.');
      setStatus('error');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#162033] rounded-xl border border-[#CBD5E1] dark:border-slate-700 max-w-md w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between">
          <h3 id="export-modal-title" className="text-base font-bold text-[#2A3890] dark:text-white">
            تصدير الفيديو (<span dir="ltr">{dims.width}×{dims.height}</span>)
          </h3>
          <button
            type="button"
            onClick={() => {
              cancelExport();
              onClose();
            }}
            aria-label="إغلاق نافذة التصدير"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] dark:hover:text-white hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-lg bg-[#F6F8FA] dark:bg-slate-800/70 border border-[#CBD5E1] dark:border-slate-700 text-xs text-[#2D3748] dark:text-slate-200 space-y-1.5">
            <div className="flex justify-between">
              <span>المقاس الفعلي:</span>
              <span className="font-mono-tabular font-semibold text-[#2A3890]">
                <span dir="ltr">{dims.width}×{dims.height}</span> (
                {project.brand.aspectRatio === 'custom' ? 'مخصص' : project.brand.aspectRatio})
              </span>
            </div>
            <div className="flex justify-between">
              <span>المدة الإجمالية:</span>
              <span className="font-mono-tabular font-semibold">{totalDurationSec.toFixed(1)} ثانية</span>
            </div>
            <div className="flex justify-between">
              <span>التعليق الصوتي المدمج:</span>
              <span className={`font-semibold ${hasVoiceAudio ? 'text-[#10B981]' : ''}`}>
                {hasVoiceAudio ? 'مفعّل (سيتم دمجه بالفيديو)' : 'غير مضاف'}
              </span>
            </div>
            {project.scenes.some((s) => Boolean(s.customVideoDataUrl)) && (
              <div className="flex justify-between">
                <span>صوت الفيديوهات المرفقة:</span>
                <span className={`font-semibold ${hasImportedVideoAudio ? 'text-[#10B981]' : ''}`}>
                  {hasImportedVideoAudio ? 'محفوظ ومدمج تلقائياً' : 'مكتوم حسب الإعداد'}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span>الموسيقى الخلفية:</span>
              <span className="font-semibold truncate max-w-[200px]">
                {hasBgMusic
                  ? `${activeTrackLabel} (${Math.round((project.musicVolume ?? 0.22) * 100)}%)`
                  : 'بدون موسيقى'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="space-y-1">
              <label htmlFor="export-fps" className="block font-bold text-[#2A3890]">
                معدل الإطارات
              </label>
              <select
                id="export-fps"
                value={fps}
                disabled={status === 'rendering'}
                onChange={(e) => setFps(Number(e.target.value) === 60 ? 60 : 30)}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              >
                <option value={30}>30 إطار/ث (قياسي)</option>
                <option value={60}>60 إطار/ث (فائق السلاسة)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="export-format" className="block font-bold text-[#2A3890]">
                صيغة الملف
              </label>
              <select
                id="export-format"
                value={formatChoice}
                disabled={status === 'rendering'}
                onChange={(e) => setFormatChoice(e.target.value === 'mp4' ? 'mp4' : 'webm')}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              >
                <option value="mp4">MP4 (H.264 — موصى به لجميع الأجهزة)</option>
                <option value="webm">WebM (مباشر من المتصفح)</option>
              </select>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            تنبيه: يتم التصدير مباشرة عبر المتصفح؛ أبقِ هذه النافذة مفتوحة ونشطة لضمان أفضل جودة إطار.
          </p>

          {status === 'rendering' && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold text-[#2A3890]">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF6F61]" />
                  جاري تسجيل الإطارات والصوت...
                </span>
                <span className="font-mono-tabular text-[#FF6F61]">{progressPct}%</span>
              </div>
              <div className="w-full h-2 bg-[#EDF2F7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FF6F61] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {entries.length === 0 && (
            <p
              role="alert"
              className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2.5 leading-relaxed"
            >
              المشروع فارغ حالياً (0 مشاهد). أضف مشهداً يدوياً أو ولّد السيناريو بالذكاء الاصطناعي قبل بدء التصدير.
            </p>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md p-2.5">
              {errorMsg}
            </p>
          )}

          {status === 'done' && downloadUrl ? (
            <div className="space-y-2">
              <a
                href={downloadUrl}
                download={`${project.brand.bottomTitle.replace(/\s+/g, '_') || 'afh_ai'}_${dims.width}x${dims.height}.${downloadExt}`}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-4 h-4 text-[#10B981]" />
                <span>تحميل ملف الفيديو الآن (.{downloadExt})</span>
              </a>
              <button
                type="button"
                onClick={startExport}
                className="w-full py-1.5 text-xs font-semibold text-[#2A3890] hover:text-[#FF6F61] cursor-pointer"
              >
                إعادة التصدير بإعدادات أخرى
              </button>
            </div>
          ) : status === 'rendering' ? (
            <button
              type="button"
              onClick={cancelExport}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-red-300 bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>إلغاء عملية التصدير</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={startExport}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {status === 'error' ? (
                <>
                  <RefreshCw className="w-4 h-4 text-[#FF6F61]" />
                  <span>إعادة محاولة التصدير</span>
                </>
              ) : (
                <>
                  <Film className="w-4 h-4 text-[#FF6F61]" />
                  <span>بدء تصدير الفيديو</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
