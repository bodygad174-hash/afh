import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Loader2, X } from 'lucide-react';
import { renderWhiteboardFrame } from '../engine/canvasRenderer';
import { computeTimeline, findActiveScene, getCanvasDimensions } from '../engine/timeline';
import { decodeAudioBase64 } from '../engine/audioUtils';
import type { ProjectState } from '../types/studio';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectState;
}

function loadImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, project }) => {
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progressPct, setProgressPct] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadExt, setDownloadExt] = useState<'webm' | 'mp4'>('webm');
  const [fps, setFps] = useState<30 | 60>(30);
  const [formatChoice, setFormatChoice] = useState<'webm' | 'mp4'>('webm');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const mp4Supported =
    typeof MediaRecorder !== 'undefined' &&
    (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2') ||
      MediaRecorder.isTypeSupported('video/mp4'));

  useEffect(() => {
    return () => {
      cancelRef.current = true;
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
  const hasAnyAudio = project.scenes.some((s) => Boolean(s.audioBase64));

  const startExport = async () => {
    cancelRef.current = false;
    setStatus('rendering');
    setProgressPct(0);
    setErrorMsg(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    try {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = dims.width;
      offCanvas.height = dims.height;
      const ctx = offCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      const [loadedLogo, loadedPen] = await Promise.all([
        loadImage(project.brand.logoDataUrl),
        loadImage(project.brand.customPenDataUrl),
      ]);

      const sceneImageMap = new Map<string, HTMLImageElement>();
      await Promise.all(
        project.scenes.map(async (sc) => {
          if (sc.customImageDataUrl) {
            const img = await loadImage(sc.customImageDataUrl);
            if (img) sceneImageMap.set(sc.id, img);
          }
        })
      );

      const videoStream = offCanvas.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      let audioCtx: AudioContext | null = null;
      if (hasAnyAudio) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const dest = audioCtx.createMediaStreamDestination();

        for (const entry of entries) {
          if (entry.scene.audioBase64) {
            try {
              const buffer = await decodeAudioBase64(audioCtx, entry.scene.audioBase64);
              const src = audioCtx.createBufferSource();
              src.buffer = buffer;
              src.connect(dest);
              src.start(audioCtx.currentTime + entry.startSec);
            } catch {
              // skip invalid clip
            }
          }
        }
        tracks.push(...dest.stream.getAudioTracks());
      }

      const combinedStream = new MediaStream(tracks);
      let mimeType = 'video/webm';
      let ext: 'webm' | 'mp4' = 'webm';

      if (formatChoice === 'mp4' && mp4Supported) {
        mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')
          ? 'video/mp4;codecs=avc1,mp4a.40.2'
          : 'video/mp4';
        ext = 'mp4';
      } else {
        mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
            ? 'video/webm;codecs=vp8,opus'
            : 'video/webm';
      }

      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: fps === 60 ? 8_000_000 : 6_000_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: ext === 'mp4' ? 'video/mp4' : 'video/webm' }));
        };
      });

      recorder.start(200);
      const startMs = performance.now();

      await new Promise<void>((resolve) => {
        const step = () => {
          if (cancelRef.current) {
            resolve();
            return;
          }
          const elapsedSec = (performance.now() - startMs) / 1000;
          const clamped = Math.min(elapsedSec, totalDurationSec);
          const match = findActiveScene(entries, clamped);
          const sceneImg = match ? sceneImageMap.get(match.entry.scene.id) ?? null : null;

          renderWhiteboardFrame(ctx, project, clamped, {
            logoImg: loadedLogo,
            sceneImg,
            penImg: loadedPen,
          });
          setProgressPct(Math.min(99, Math.round((clamped / totalDurationSec) * 100)));

          if (elapsedSec >= totalDurationSec) {
            resolve();
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      if (audioCtx) {
        await audioCtx.close();
      }

      if (cancelRef.current) return;

      const blob = await recordingDone;
      const url = URL.createObjectURL(blob);
      setDownloadExt(ext);
      setDownloadUrl(url);
      setProgressPct(100);
      setStatus('done');
    } catch (err) {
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
      <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 id="export-modal-title" className="text-base font-bold text-[#0F2B46]">
            تصدير الفيديو (<span dir="ltr">{dims.width}×{dims.height}</span>)
          </h3>
          <button
            type="button"
            onClick={() => {
              cancelRef.current = true;
              onClose();
            }}
            aria-label="إغلاق نافذة التصدير"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F2B46] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
            <div className="flex justify-between">
              <span>المقاس الفعلي:</span>
              <span className="font-mono-tabular font-semibold">
                <span dir="ltr">{dims.width}×{dims.height}</span> ({project.brand.aspectRatio === 'custom' ? 'مخصص' : project.brand.aspectRatio})
              </span>
            </div>
            <div className="flex justify-between">
              <span>المدة الإجمالية:</span>
              <span className="font-mono-tabular font-semibold">{totalDurationSec.toFixed(1)} ثانية</span>
            </div>
            <div className="flex justify-between">
              <span>التعليق الصوتي المدمج:</span>
              <span className="font-semibold">
                {hasAnyAudio ? 'مفعّل (سيتم دمجه بالفيديو)' : 'صامت (يمكنك توليد الصوت أولاً)'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="space-y-1">
              <label htmlFor="export-fps" className="block font-bold text-[#0F2B46]">
                معدل الإطارات
              </label>
              <select
                id="export-fps"
                value={fps}
                disabled={status === 'rendering'}
                onChange={(e) => setFps(Number(e.target.value) === 60 ? 60 : 30)}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-[#0F2B46]"
              >
                <option value={30}>30 إطار/ث (قياسي)</option>
                <option value={60}>60 إطار/ث (فائق السلاسة)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="export-format" className="block font-bold text-[#0F2B46]">
                صيغة الملف
              </label>
              <select
                id="export-format"
                value={formatChoice}
                disabled={status === 'rendering'}
                onChange={(e) => setFormatChoice(e.target.value === 'mp4' ? 'mp4' : 'webm')}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-[#0F2B46]"
              >
                <option value="webm">WebM (أعلى جودة)</option>
                {mp4Supported && <option value="mp4">MP4 (متوافق مع الجوال)</option>}
              </select>
            </div>
          </div>

          {status === 'rendering' && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold text-[#0F2B46]">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#13879A]" />
                  جاري تسجيل الإطارات والصوت...
                </span>
                <span className="font-mono-tabular">{progressPct}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#13879A] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md p-2.5">
              {errorMsg}
            </p>
          )}

          {status === 'done' && downloadUrl ? (
            <a
              href={downloadUrl}
              download={`${project.brand.bottomTitle.replace(/\s+/g, '_') || 'qalam_studio'}_${dims.width}x${dims.height}.${downloadExt}`}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#13879A] hover:bg-[#0F7282] text-white text-xs font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>تحميل ملف الفيديو الآن (.{downloadExt})</span>
            </a>
          ) : (
            <button
              type="button"
              disabled={status === 'rendering'}
              onClick={startExport}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2B46] hover:bg-[#13879A] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Film className="w-4 h-4" />
              <span>{status === 'rendering' ? 'جاري التصدير...' : 'بدء تصدير الفيديو'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
