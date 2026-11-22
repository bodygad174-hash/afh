import React, { useEffect, useRef } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { renderWhiteboardFrame } from '../engine/canvasRenderer';
import {
  computeTimeline,
  findActiveScene,
  getCanvasDimensions,
  getEffectiveSceneDuration,
} from '../engine/timeline';
import { decodeAudioBase64, formatTimecode } from '../engine/audioUtils';
import { resolveProjectMusicBuffer } from '../engine/musicLibrary';
import type { ProjectState } from '../types/studio';
import type { LayoutMode } from '../utils/layoutMode';

interface CanvasStageProps {
  layoutMode?: LayoutMode;
  project: ProjectState;
  currentTimeSec: number;
  isPlaying: boolean;
  isMuted: boolean;
  onTimeChange: (timeSec: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onSelectSceneById: (sceneId: string) => void;
  activeSceneId: string;
  onAddScene?: () => void;
  onOpenTemplates?: () => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  layoutMode = 'desktop',
  project,
  currentTimeSec,
  isPlaying,
  isMuted,
  onTimeChange,
  onTogglePlay,
  onRestart,
  onToggleMute,
  onSelectSceneById,
  activeSceneId,
  onAddScene,
  onOpenTemplates,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const sceneImgRef = useRef<HTMLImageElement | null>(null);
  const beforeImgRef = useRef<HTMLImageElement | null>(null);
  const penImgRef = useRef<HTMLImageElement | null>(null);
  const sceneVideoRef = useRef<HTMLVideoElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playedSceneKeyRef = useRef<string | null>(null);

  const musicSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const musicBufferCacheRef = useRef<{ key: string; buffer: AudioBuffer } | null>(null);
  const timeRef = useRef<number>(currentTimeSec);
  timeRef.current = currentTimeSec;

  const dims = getCanvasDimensions(
    project.brand.aspectRatio,
    project.brand.customWidth,
    project.brand.customHeight
  );
  const isPortraitOrTall = dims.height > dims.width * 1.08;

  const { entries, totalDurationSec } = computeTimeline(project.scenes);
  const currentMatch = findActiveScene(entries, currentTimeSec);
  const currentSceneIdx = currentMatch ? currentMatch.entry.sceneIndex : 0;
  const activeRenderScene = currentMatch?.entry.scene;

  const redrawNow = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderWhiteboardFrame(ctx, project, currentTimeSec, {
      logoImg: logoImgRef.current,
      sceneImg: sceneImgRef.current,
      beforeImg: beforeImgRef.current,
      penImg: penImgRef.current,
      sceneVideo: sceneVideoRef.current,
    });
  };

  // Load brand logo image with automatic fallback
  useEffect(() => {
    if (!project.brand.logoDataUrl) {
      logoImgRef.current = null;
      redrawNow();
      return;
    }
    const img = new Image();
    img.onload = () => {
      logoImgRef.current = img;
      redrawNow();
    };
    img.onerror = () => {
      if (!img.src.endsWith('WhatsApp_Image_2026-11-22_at_9.14.53_PM_a715e1d4.jpeg')) {
        img.src = '/assets/aistudio/WhatsApp_Image_2026-11-22_at_9.14.53_PM_a715e1d4.jpeg';
      }
    };
    img.src = project.brand.logoDataUrl;
  }, [project.brand.logoDataUrl]);

  // Load custom pen hand image
  useEffect(() => {
    if (!project.brand.customPenDataUrl) {
      penImgRef.current = null;
      redrawNow();
      return;
    }
    const img = new Image();
    img.src = project.brand.customPenDataUrl;
    img.onload = () => {
      penImgRef.current = img;
      redrawNow();
    };
  }, [project.brand.customPenDataUrl]);

  // Load active scene custom image
  useEffect(() => {
    const url = activeRenderScene?.customImageDataUrl;
    if (!url) {
      sceneImgRef.current = null;
      redrawNow();
      return;
    }
    const img = new Image();
    img.src = url;
    img.onload = () => {
      sceneImgRef.current = img;
      redrawNow();
    };
  }, [activeRenderScene?.customImageDataUrl]);

  // Load active scene before-sketch image
  useEffect(() => {
    const url = activeRenderScene?.beforeImageDataUrl;
    if (!url) {
      beforeImgRef.current = null;
      redrawNow();
      return;
    }
    const img = new Image();
    img.src = url;
    img.onload = () => {
      beforeImgRef.current = img;
      redrawNow();
    };
  }, [activeRenderScene?.beforeImageDataUrl]);

  // Load & sync active scene imported video clip + preserve original audio
  useEffect(() => {
    const videoUrl = activeRenderScene?.customVideoDataUrl;
    if (!videoUrl) {
      if (sceneVideoRef.current) {
        sceneVideoRef.current.pause();
        sceneVideoRef.current.removeAttribute('src');
        sceneVideoRef.current = null;
      }
      redrawNow();
      return;
    }

    const vid = document.createElement('video');
    vid.src = videoUrl;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.loop = true;
    sceneVideoRef.current = vid;

    const handleLoaded = () => {
      const localSec = currentMatch?.localTimeSec ?? 0;
      if (vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
        vid.currentTime = localSec % vid.duration;
      }
      redrawNow();
    };

    vid.addEventListener('loadeddata', handleLoaded);
    vid.addEventListener('seeked', redrawNow);

    return () => {
      vid.removeEventListener('loadeddata', handleLoaded);
      vid.removeEventListener('seeked', redrawNow);
      vid.pause();
      vid.removeAttribute('src');
    };
  }, [activeRenderScene?.customVideoDataUrl]);

  // Sync video element playback & original audio state with transport
  useEffect(() => {
    const vid = sceneVideoRef.current;
    if (!vid || !activeRenderScene?.customVideoDataUrl) return;
    const localSec = currentMatch?.localTimeSec ?? 0;

    vid.muted = isMuted || activeRenderScene.preserveVideoAudio === false;
    vid.volume = Math.max(0, Math.min(1, activeRenderScene.videoAudioVolume ?? 1));

    if (isPlaying) {
      const targetTime =
        vid.duration && Number.isFinite(vid.duration) && vid.duration > 0
          ? localSec % vid.duration
          : localSec;
      if (Math.abs(vid.currentTime - targetTime) > 0.35) {
        try {
          vid.currentTime = targetTime;
        } catch {
          // ignore seek error before metadata
        }
      }
      if (vid.paused) {
        vid.play().catch(() => {});
      }
    } else {
      if (!vid.paused) vid.pause();
      if (vid.readyState >= 1) {
        const targetTime =
          vid.duration && Number.isFinite(vid.duration) && vid.duration > 0
            ? localSec % vid.duration
            : localSec;
        if (Math.abs(vid.currentTime - targetTime) > 0.08) {
          try {
            vid.currentTime = targetTime;
          } catch {
            // ignore seek error
          }
        }
      }
    }
  }, [
    isPlaying,
    isMuted,
    currentTimeSec,
    activeRenderScene?.customVideoDataUrl,
    activeRenderScene?.preserveVideoAudio,
    activeRenderScene?.videoAudioVolume,
  ]);

  // Render frame whenever project or currentTimeSec updates
  useEffect(() => {
    redrawNow();
  }, [project, currentTimeSec]);

  useEffect(() => {
    let mounted = true;
    document.fonts?.ready.then(() => {
      if (mounted) redrawNow();
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Cleanup AudioContext on unmount
  useEffect(() => {
    return () => {
      if (activeSourceRef.current) {
        try {
          activeSourceRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (musicSourceRef.current) {
        try {
          musicSourceRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Live update background music volume without interrupting playback
  useEffect(() => {
    if (musicGainRef.current) {
      musicGainRef.current.gain.value = Math.max(0, Math.min(1, project.musicVolume ?? 0.22));
    }
  }, [project.musicVolume]);

  // Synchronized background music loop during playback
  useEffect(() => {
    const stopMusic = () => {
      if (musicSourceRef.current) {
        try {
          musicSourceRef.current.stop();
        } catch {
          // ignore
        }
        musicSourceRef.current = null;
      }
      musicGainRef.current = null;
    };

    const trackId = project.musicTrackId || 'none';
    if (!isPlaying || isMuted || trackId === 'none') {
      stopMusic();
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === 'suspended') {
          await audioCtxRef.current.resume();
        }

        const cacheKey = `${trackId}:${project.customMusicDataUrl || ''}`;
        let buffer: AudioBuffer | null = null;
        if (musicBufferCacheRef.current?.key === cacheKey) {
          buffer = musicBufferCacheRef.current.buffer;
        } else {
          buffer = await resolveProjectMusicBuffer(audioCtxRef.current, project);
          if (buffer) {
            musicBufferCacheRef.current = { key: cacheKey, buffer };
          }
        }
        if (cancelled || !buffer) return;

        stopMusic();
        const gain = audioCtxRef.current.createGain();
        gain.gain.value = Math.max(0, Math.min(1, project.musicVolume ?? 0.22));
        const src = audioCtxRef.current.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.connect(gain);
        gain.connect(audioCtxRef.current.destination);

        const offset = buffer.duration > 0 ? timeRef.current % buffer.duration : 0;
        src.start(0, Math.max(0, offset));
        musicSourceRef.current = src;
        musicGainRef.current = gain;
      } catch {
        // ignore background music preview errors
      }
    })();

    return () => {
      cancelled = true;
      stopMusic();
    };
  }, [isPlaying, isMuted, project.musicTrackId, project.customMusicDataUrl]);

  // Synchronized Web Audio voiceover playback while playing
  useEffect(() => {
    if (!isPlaying || isMuted) {
      if (activeSourceRef.current) {
        try {
          activeSourceRef.current.stop();
        } catch {
          // ignore
        }
        activeSourceRef.current = null;
      }
      playedSceneKeyRef.current = null;
      return;
    }

    if (!currentMatch) return;
    const { entry, localTimeSec } = currentMatch;
    const scene = entry.scene;
    const playKey = `${scene.id}:${entry.startSec}`;

    if (playedSceneKeyRef.current === playKey) {
      return;
    }

    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch {
        // ignore
      }
      activeSourceRef.current = null;
    }

    playedSceneKeyRef.current = playKey;

    if (!scene.audioBase64) return;

    let cancelled = false;
    (async () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === 'suspended') {
          await audioCtxRef.current.resume();
        }
        const buffer = await decodeAudioBase64(audioCtxRef.current, scene.audioBase64!);
        if (cancelled) return;
        const offset = Math.max(0, Math.min(localTimeSec, buffer.duration - 0.05));
        if (offset >= buffer.duration - 0.05) return;

        const src = audioCtxRef.current.createBufferSource();
        src.buffer = buffer;
        src.connect(audioCtxRef.current.destination);
        src.start(0, offset);
        activeSourceRef.current = src;
      } catch {
        // ignore audio decode error during preview
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isPlaying, isMuted, currentMatch?.entry.scene.id]);

  const handlePrevScene = () => {
    const prevIdx = Math.max(0, currentSceneIdx - 1);
    const target = entries[prevIdx];
    if (target) {
      onTimeChange(target.startSec + 0.01);
      onSelectSceneById(target.scene.id);
    }
  };

  const handleNextScene = () => {
    const nextIdx = Math.min(entries.length - 1, currentSceneIdx + 1);
    const target = entries[nextIdx];
    if (target) {
      onTimeChange(target.startSec + 0.01);
      onSelectSceneById(target.scene.id);
    }
  };

  if (layoutMode === 'mobile') {
    return (
      <section
        aria-label="منصة معاينة الفيديو"
        data-testid="mobile-preview-stage"
        className="shrink-0 bg-[#E2E4F0] dark:bg-[#0B1120] border-b border-[#CBD5E1] dark:border-slate-800 px-3 py-2 space-y-2"
      >
        <div className="flex items-center justify-center w-full overflow-hidden">
          <div
            style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
            className={`bg-white rounded-xl border border-[#CBD5E1] dark:border-slate-700 shadow-xs overflow-hidden max-w-full ${
              isPortraitOrTall ? 'h-[188px] w-auto' : 'w-full max-w-[330px] max-h-[168px]'
            }`}
          >
            <canvas
              ref={canvasRef}
              width={dims.width}
              height={dims.height}
              data-testid="whiteboard-canvas"
              data-aspect={project.brand.aspectRatio}
              data-dimensions={`${dims.width}x${dims.height}`}
              data-style={project.brand.videoStyle || 'whiteboard'}
              data-playing={isPlaying ? 'true' : 'false'}
              data-scene-index={currentSceneIdx}
              className="w-full h-full block"
            />
          </div>
        </div>

        {/* Essential Mobile Transport Bar */}
        <div className="bg-white dark:bg-[#162033] border border-[#CBD5E1] dark:border-slate-700 rounded-xl px-2.5 py-1.5 flex items-center gap-2">
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'إيقاف المعاينة' : 'تشغيل المعاينة'}
            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-40 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <label htmlFor="timeline-scrubber" className="sr-only">
            شريط تمرير زمن الفيديو
          </label>
          <input
            id="timeline-scrubber"
            type="range"
            min={0}
            max={Math.max(0.1, totalDurationSec)}
            step={0.05}
            disabled={entries.length === 0}
            value={entries.length === 0 ? 0 : Math.min(currentTimeSec, totalDurationSec)}
            onChange={(e) => {
              playedSceneKeyRef.current = null;
              onTimeChange(Number(e.target.value));
            }}
            dir="ltr"
            className="flex-1 min-w-0 accent-[#FF6F61] cursor-pointer disabled:opacity-40"
          />

          <span
            data-testid="timecode-display"
            dir="ltr"
            className="font-mono-tabular text-[11px] font-semibold text-[#2A3890] shrink-0"
          >
            {formatTimecode(entries.length === 0 ? 0 : currentTimeSec)} / {formatTimecode(totalDurationSec)}
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-[#CBD5E1] text-[#2D3748] hover:text-[#2A3890] hover:bg-[#F6F8FA] transition-colors shrink-0 cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-[#FF6F61]" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="منصة معاينة الفيديو"
      data-testid={layoutMode === 'tablet' ? 'tablet-preview-stage' : 'desktop-preview-stage'}
      className={`flex-1 flex flex-col min-w-0 bg-[#E2E4F0] dark:bg-[#0B1120] overflow-y-auto ${
        layoutMode === 'tablet' ? 'p-4' : 'p-4 lg:p-6'
      }`}
    >
      {/* Dynamic-Aspect Video Stage */}
      <div className="flex-1 flex items-center justify-center min-h-[240px] w-full overflow-hidden">
        <div
          style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
          className={`bg-white rounded-xl border border-[#CBD5E1] dark:border-slate-700 shadow-sm overflow-hidden max-w-full ${
            isPortraitOrTall
              ? layoutMode === 'tablet'
                ? 'h-[calc(100vh-275px)] max-h-[560px] w-auto'
                : 'h-[420px] sm:h-[480px] lg:h-[calc(100vh-235px)] max-h-[680px] w-auto'
              : layoutMode === 'tablet'
                ? 'w-full max-w-[680px] max-h-[calc(100vh-275px)]'
                : 'w-full max-w-[920px] max-h-[calc(100vh-245px)]'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            data-testid="whiteboard-canvas"
            data-aspect={project.brand.aspectRatio}
            data-dimensions={`${dims.width}x${dims.height}`}
            data-style={project.brand.videoStyle || 'whiteboard'}
            data-playing={isPlaying ? 'true' : 'false'}
            data-scene-index={currentSceneIdx}
            className="w-full h-full block"
          />
        </div>
      </div>

      {/* Transport & Timeline Controls */}
      <div className="mt-4 w-full max-w-[920px] mx-auto bg-white dark:bg-[#162033] border border-[#CBD5E1] dark:border-slate-700 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={entries.length === 0}
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>إيقاف</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>تشغيل</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={entries.length === 0}
              onClick={onRestart}
              aria-label="إعادة التشغيل من البداية"
              className="p-2 rounded-lg border border-[#CBD5E1] text-[#2D3748] hover:text-[#2A3890] hover:bg-[#F6F8FA] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrevScene}
              aria-label="المشهد السابق"
              disabled={entries.length === 0 || currentSceneIdx === 0}
              className="p-2 rounded-lg border border-[#CBD5E1] text-[#2D3748] hover:text-[#2A3890] hover:bg-[#F6F8FA] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleNextScene}
              aria-label="المشهد التالي"
              disabled={entries.length === 0 || currentSceneIdx >= entries.length - 1}
              className="p-2 rounded-lg border border-[#CBD5E1] text-[#2D3748] hover:text-[#2A3890] hover:bg-[#F6F8FA] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-w-[180px] flex items-center gap-3 px-2">
            <label htmlFor="timeline-scrubber" className="sr-only">
              شريط تمرير زمن الفيديو
            </label>
            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={Math.max(0.1, totalDurationSec)}
              step={0.05}
              disabled={entries.length === 0}
              value={entries.length === 0 ? 0 : Math.min(currentTimeSec, totalDurationSec)}
              onChange={(e) => {
                playedSceneKeyRef.current = null;
                onTimeChange(Number(e.target.value));
              }}
              dir="ltr"
              className="w-full accent-[#FF6F61] cursor-pointer disabled:opacity-40"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="timecode-display"
              dir="ltr"
              className="font-mono-tabular text-xs font-semibold text-[#2A3890]"
            >
              {formatTimecode(entries.length === 0 ? 0 : currentTimeSec)} / {formatTimecode(totalDurationSec)}
            </span>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
              className="p-2 rounded-lg border border-[#CBD5E1] text-[#2D3748] hover:text-[#2A3890] hover:bg-[#F6F8FA] transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-[#FF6F61]" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-stretch gap-1 h-8" dir="rtl">
          {entries.length === 0 ? (
            <div className="w-full rounded-md bg-[#F6F8FA] border border-dashed border-[#CBD5E1] px-3 flex items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>المشروع فارغ حالياً (0 مشاهد)</span>
              <div className="flex items-center gap-3">
                {onAddScene && (
                  <button
                    type="button"
                    onClick={onAddScene}
                    className="font-semibold text-[#2A3890] hover:text-[#FF6F61] cursor-pointer whitespace-nowrap"
                  >
                    + إضافة مشهد
                  </button>
                )}
                {onOpenTemplates && (
                  <button
                    type="button"
                    onClick={onOpenTemplates}
                    className="font-semibold text-[#2D3748] hover:text-[#2A3890] cursor-pointer whitespace-nowrap"
                  >
                    اختر قالباً جاهزاً
                  </button>
                )}
              </div>
            </div>
          ) : (
            entries.map((entry, idx) => {
              const widthPct =
                totalDurationSec > 0
                  ? ((entry.endSec - entry.startSec) / totalDurationSec) * 100
                  : 100 / Math.max(1, entries.length);
              const isActive = entry.scene.id === activeSceneId || idx === currentSceneIdx;
              const effDur = getEffectiveSceneDuration(entry.scene);
              return (
                <button
                  key={entry.scene.id}
                  type="button"
                  style={{ width: `${widthPct}%` }}
                  onClick={() => {
                    playedSceneKeyRef.current = null;
                    onTimeChange(entry.startSec + effDur * 0.55);
                    onSelectSceneById(entry.scene.id);
                  }}
                  className={`rounded-md px-2 text-[11px] font-medium truncate border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#2A3890]/10 border-[#FF6F61] text-[#2A3890] font-semibold'
                      : 'bg-[#F6F8FA] border-[#E2E8F0] text-[#2D3748] hover:bg-[#EDF2F7]'
                  }`}
                  title={`${idx + 1}. ${entry.scene.headline || entry.scene.subline}`}
                >
                  {String(idx + 1).padStart(2, '0')} · {entry.scene.headline || entry.scene.subline || 'مشهد'}
                </button>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
};
