import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Loader2, RefreshCw, X } from 'lucide-react';
import { renderWhiteboardFrame } from '../engine/canvasRenderer';
import { computeTimeline, findActiveScene, getCanvasDimensions } from '../engine/timeline';
import { decodeAudioBase64 } from '../engine/audioUtils';
import { MUSIC_LIBRARY, resolveProjectMusicBuffer } from '../engine/musicLibrary';
import type { ProjectState } from '../types/studio';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectState;
  defaultFps?: 30 | 60;
}

function loadImage(src?: string, fallbackSrc?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (fallbackSrc && img.src !== fallbackSrc && !img.src.endsWith('unnamed_85d7f1a0.jpg')) {
        img.src = fallbackSrc;
      } else {
        resolve(null);
      }
    };
    img.src = src;
  });
}

function loadVideo(src?: string): Promise<HTMLVideoElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.loop = true;
    vid.preload = 'auto';
    const done = (ok: boolean) => {
      vid.onloadeddata = null;
      vid.onerror = null;
      resolve(ok ? vid : null);
    };
    vid.onloadeddata = () => done(true);
    vid.onerror = () => done(false);
    vid.src = src;
  });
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
  const [downloadExt, setDownloadExt] = useState<'webm' | 'mp4'>('webm');
  const [fps, setFps] = useState<30 | 60>(defaultFps);
  const [formatChoice, setFormatChoice] = useState<'webm' | 'mp4'>('webm');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const activeRecorderRef = useRef<MediaRecorder | null>(null);

  const mp4Supported =
    typeof MediaRecorder !== 'undefined' &&
    (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2') ||
      MediaRecorder.isTypeSupported('video/mp4'));

  useEffect(() => {
    setFps(defaultFps);
  }, [defaultFps]);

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
  const hasVoiceAudio = project.scenes.some((s) => Boolean(s.audioBase64));
  const hasImportedVideoAudio = project.scenes.some(
    (s) => Boolean(s.customVideoDataUrl && s.preserveVideoAudio !== false)
  );
  const trackId = project.musicTrackId || 'none';
  const hasBgMusic =
    trackId !== 'none' && (trackId !== 'custom' || Boolean(project.customMusicDataUrl));
  const hasAnyAudio = hasVoiceAudio || hasBgMusic || hasImportedVideoAudio;
  const activeTrackLabel =
    trackId === 'custom'
      ? project.customMusicName || 'موسيقى مخصصة'
      : MUSIC_LIBRARY.find((m) => m.id === trackId)?.name || 'بدون موسيقى';

  const cancelExport = () => {
    cancelRef.current = true;
    try {
      if (activeRecorderRef.current && activeRecorderRef.current.state !== 'inactive') {
        activeRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    setStatus('idle');
    setProgressPct(0);
  };

  const startExport = async () => {
    if (entries.length === 0) {
      setErrorMsg('لا يمكن تصدير الفيديو والمشروع فارغ (0 مشاهد). أضف مشهداً أولاً.');
      setStatus('error');
      return;
    }
    cancelRef.current = false;
    setStatus('rendering');
    setProgressPct(0);
    setErrorMsg(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    let audioCtx: AudioContext | null = null;
    try {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = dims.width;
      offCanvas.height = dims.height;
      const ctx = offCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      const [loadedLogo, loadedPen] = await Promise.all([
        loadImage(
          project.brand.logoDataUrl,
          '/assets/aistudio/WhatsApp_Image_2026-11-22_at_9.14.53_PM_a715e1d4.jpeg'
        ),
        loadImage(project.brand.customPenDataUrl),
      ]);

      const sceneImageMap = new Map<string, HTMLImageElement>();
      const sceneBeforeImageMap = new Map<string, HTMLImageElement>();
      const sceneVideoMap = new Map<string, HTMLVideoElement>();
      await Promise.all(
        project.scenes.map(async (sc) => {
          if (sc.customImageDataUrl) {
            const img = await loadImage(sc.customImageDataUrl);
            if (img) sceneImageMap.set(sc.id, img);
          }
          if (sc.beforeImageDataUrl) {
            const bImg = await loadImage(sc.beforeImageDataUrl);
            if (bImg) sceneBeforeImageMap.set(sc.id, bImg);
          }
          if (sc.customVideoDataUrl) {
            const vid = await loadVideo(sc.customVideoDataUrl);
            if (vid) sceneVideoMap.set(sc.id, vid);
          }
        })
      );

      const videoStream = offCanvas.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      if (hasAnyAudio) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        const dest = audioCtx.createMediaStreamDestination();

        if (hasBgMusic) {
          const musicBuffer = await resolveProjectMusicBuffer(audioCtx, project);
          if (musicBuffer) {
            const musicGain = audioCtx.createGain();
            musicGain.gain.value = Math.max(0, Math.min(1, project.musicVolume ?? 0.22));
            const bgSrc = audioCtx.createBufferSource();
            bgSrc.buffer = musicBuffer;
            bgSrc.loop = true;
            bgSrc.connect(musicGain);
            musicGain.connect(dest);
            bgSrc.start(audioCtx.currentTime);
            bgSrc.stop(audioCtx.currentTime + totalDurationSec + 0.15);
          }
        }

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
          if (entry.scene.customVideoDataUrl && entry.scene.preserveVideoAudio !== false) {
            try {
              const resp = await fetch(entry.scene.customVideoDataUrl);
              const arrBuf = await resp.arrayBuffer();
              const vidAudioBuf = await audioCtx.decodeAudioData(arrBuf);
              const vGain = audioCtx.createGain();
              vGain.gain.value = Math.max(0, Math.min(1, entry.scene.videoAudioVolume ?? 1));
              const vSrc = audioCtx.createBufferSource();
              vSrc.buffer = vidAudioBuf;
              vSrc.loop = true;
              vSrc.connect(vGain);
              vGain.connect(dest);
              const sceneDur = Math.max(0.1, entry.endSec - entry.startSec);
              vSrc.start(audioCtx.currentTime + entry.startSec);
              vSrc.stop(audioCtx.currentTime + entry.startSec + sceneDur);
            } catch {
              // skip video clip if container has no decodable audio track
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
      activeRecorderRef.current = recorder;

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

      let activeExportVideoId: string | null = null;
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
          const beforeImg = match ? sceneBeforeImageMap.get(match.entry.scene.id) ?? null : null;
          const sceneVideo = match ? sceneVideoMap.get(match.entry.scene.id) ?? null : null;

          if (match && sceneVideo && activeExportVideoId !== match.entry.scene.id) {
            sceneVideoMap.forEach((v, id) => {
              if (id !== match.entry.scene.id && !v.paused) v.pause();
            });
            sceneVideo.currentTime = 0;
            sceneVideo.play().catch(() => {});
            activeExportVideoId = match.entry.scene.id;
          }

          renderWhiteboardFrame(ctx, project, clamped, {
            logoImg: loadedLogo,
            sceneImg,
            beforeImg,
            penImg: loadedPen,
            sceneVideo,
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

      sceneVideoMap.forEach((v) => {
        v.pause();
        v.removeAttribute('src');
      });

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      tracks.forEach((t) => t.stop());
      if (audioCtx && audioCtx.state !== 'closed') {
        await audioCtx.close();
      }

      if (cancelRef.current) return;

      const blob = await recordingDone;
      if (blob.size < 1000) {
        throw new Error('ملف الفيديو الناتج فارغ أو غير صالح. تأكد من إبقاء التبويب نشطاً وأعد المحاولة.');
      }

      // Record validated export metadata on server
      fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: project.title,
          width: dims.width,
          height: dims.height,
          fps,
          format: ext,
          sceneCount: entries.length,
          totalDurationSec,
          status: 'completed',
        }),
      }).catch(() => {});

      const url = URL.createObjectURL(blob);
      setDownloadExt(ext);
      setDownloadUrl(url);
      setProgressPct(100);
      setStatus('done');
    } catch (err) {
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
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
                <option value="webm">WebM (أعلى جودة)</option>
                {mp4Supported && <option value="mp4">MP4 (متوافق مع الجوال)</option>}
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
