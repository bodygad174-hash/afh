import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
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
import type { UILanguage } from '../i18n/translations';
import type { BrandConfig, ProjectState, TransitionType } from '../types/studio';
import type { LayoutMode } from '../utils/layoutMode';

const STAGE_TRANSITIONS: Array<{
  id: TransitionType;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'fade', labelAr: 'تلاشي ناعم (Fade)', labelEn: 'Fade' },
  { id: 'slide-left', labelAr: 'انزلاق يسار (Slide Left)', labelEn: 'Slide Left' },
  { id: 'slide-right', labelAr: 'انزلاق يمين (Slide Right)', labelEn: 'Slide Right' },
  { id: 'slide-up', labelAr: 'انزلاق للأعلى (Slide Up)', labelEn: 'Slide Up' },
  { id: 'zoom-in', labelAr: 'تقريب (Zoom In)', labelEn: 'Zoom In' },
  { id: 'zoom-out', labelAr: 'تبعيد (Zoom Out)', labelEn: 'Zoom Out' },
  { id: 'wipe', labelAr: 'مسح أفقي (Wipe)', labelEn: 'Wipe' },
  { id: 'none', labelAr: 'قطع مباشر (Cut)', labelEn: 'Cut (None)' },
];

interface CanvasStageProps {
  layoutMode?: LayoutMode;
  language?: UILanguage;
  project: ProjectState;
  currentTimeSec: number;
  isPlaying: boolean;
  isMuted: boolean;
  loopPlayback?: boolean;
  onTimeChange: (timeSec: number) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleLoop?: () => void;
  onUpdateBrand?: (patch: Partial<BrandConfig>) => void;
  onChangeTransition?: (transition: TransitionType) => void;
  onSelectSceneById: (sceneId: string) => void;
  activeSceneId: string;
  onAddScene?: () => void;
  onOpenTemplates?: () => void;
  onLoadDemoAndPlay?: () => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  layoutMode = 'desktop',
  language = 'ar',
  project,
  currentTimeSec,
  isPlaying,
  isMuted,
  loopPlayback = false,
  onTimeChange,
  onTogglePlay,
  onRestart,
  onToggleMute,
  onToggleLoop,
  onUpdateBrand,
  onChangeTransition,
  onSelectSceneById,
  activeSceneId,
  onAddScene,
  onOpenTemplates,
  onLoadDemoAndPlay,
}) => {
  const [isTheaterMode, setIsTheaterMode] = useState(false);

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

  const isAr = language === 'ar';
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
  const activeTransition: TransitionType =
    activeRenderScene?.transition ?? project.brand.defaultTransition ?? 'fade';
  const transDurSec = Math.max(0.2, Math.min(1.2, activeRenderScene?.transitionDurationSec ?? 0.45));
  const isTransitioning =
    Boolean(isPlaying && currentMatch && currentSceneIdx > 0 && activeTransition !== 'none') &&
    (currentMatch?.localTimeSec ?? 10) <= transDurSec;
  const activeTransitionMeta =
    STAGE_TRANSITIONS.find((t) => t.id === activeTransition) || STAGE_TRANSITIONS[0];

  const handleTransitionSelect = (nextTransition: TransitionType) => {
    if (onChangeTransition) {
      onChangeTransition(nextTransition);
    } else if (onUpdateBrand) {
      onUpdateBrand({ defaultTransition: nextTransition });
    }
  };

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
        aria-label={isAr ? 'منصة معاينة ومحاكاة الفيديو' : 'Video Simulation Stage'}
        data-testid="mobile-preview-stage"
        className="shrink-0 bg-[#E2E4F0] dark:bg-[#0B1120] border-b border-[#CBD5E1] dark:border-slate-800 px-3 py-2 space-y-2"
      >
        {/* Mobile Video Simulation Status Strip */}
        <div
          data-testid="video-simulation-hud"
          className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isPlaying ? 'bg-[#00E6C7] animate-pulse' : 'bg-[#1677FF]'
              }`}
            />
            <span className="truncate">
              {entries.length === 0
                ? isAr
                  ? 'مسرح الفيديو فارغ'
                  : 'Empty Video Stage'
                : isPlaying
                  ? isAr
                    ? `محاكاة تشغيل الفيديو · مشهد ${currentSceneIdx + 1}/${entries.length}`
                    : `Simulating Video · Scene ${currentSceneIdx + 1}/${entries.length}`
                  : isAr
                    ? `جاهز للمحاكاة · ${entries.length} مشاهد`
                    : `Ready · ${entries.length} scenes`}
            </span>
          </span>
          {entries.length > 0 && (
            <span className="text-[10px] text-[#1677FF] dark:text-[#00D5FF] shrink-0">
              {isTransitioning
                ? isAr
                  ? `انتقال: ${activeTransitionMeta.labelAr}`
                  : `Transition: ${activeTransitionMeta.labelEn}`
                : isAr
                  ? activeTransitionMeta.labelAr
                  : activeTransitionMeta.labelEn}
            </span>
          )}
        </div>

        <div className="flex items-center justify-center w-full overflow-hidden">
          <div
            style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
            data-simulating={isPlaying ? 'true' : 'false'}
            data-transitioning={isTransitioning ? 'true' : 'false'}
            data-transition-type={activeTransition}
            className={`relative bg-white rounded-xl border border-[#CBD5E1] dark:border-slate-700 shadow-xs overflow-hidden max-w-full transition-transform duration-300 ${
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
          {entries.length === 0 && onLoadDemoAndPlay ? (
            <button
              type="button"
              data-testid="load-demo-simulation-btn"
              onClick={onLoadDemoAndPlay}
              className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#00D5FF]" />
              <span>{isAr ? 'محاكاة وتشغيل فيديو تجريبي' : 'Simulate Demo Video'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="canvas-play-btn"
                disabled={entries.length === 0}
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'إيقاف المعاينة' : 'تشغيل المعاينة'}
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 disabled:opacity-40 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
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
                className="flex-1 min-w-0 accent-[#00D5FF] cursor-pointer disabled:opacity-40"
              />

              <span
                data-testid="timecode-display"
                dir="ltr"
                className="font-mono-tabular text-[11px] font-semibold text-[#1677FF] dark:text-[#00D5FF] shrink-0"
              >
                {formatTimecode(entries.length === 0 ? 0 : currentTimeSec)} / {formatTimecode(totalDurationSec)}
              </span>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-200 hover:border-[#00D5FF] transition-colors shrink-0 cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-[#FF6F61]" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={isAr ? 'منصة معاينة ومحاكاة الفيديو' : 'Video Simulation Stage'}
      data-testid={layoutMode === 'tablet' ? 'tablet-preview-stage' : 'desktop-preview-stage'}
      className={
        isTheaterMode
          ? 'fixed inset-0 z-50 flex flex-col bg-[#080D19] p-4 lg:p-6 overflow-y-auto'
          : `flex-1 flex flex-col min-w-0 bg-[#E2E4F0] dark:bg-[#0B1120] overflow-y-auto ${
              layoutMode === 'tablet' ? 'p-4' : 'p-4 lg:p-6'
            }`
      }
    >
      {/* Video Playback Simulation HUD */}
      <div
        data-testid="video-simulation-hud"
        className="w-full max-w-[920px] mx-auto mb-3 px-3.5 py-2 rounded-xl bg-white dark:bg-[#101A30] border border-[#CBD5E1] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              isPlaying
                ? 'bg-[#00E6C7] animate-pulse'
                : entries.length > 0
                  ? 'bg-[#1677FF]'
                  : 'bg-slate-400'
            }`}
          />
          <span className="font-extrabold text-[#080D19] dark:text-[#F5F8FF] truncate">
            {isPlaying
              ? isAr
                ? 'محاكاة تشغيل الفيديو — قيد التشغيل'
                : 'Video Playback Simulation — Live'
              : isAr
                ? 'محاكاة تشغيل الفيديو — معاينة'
                : 'Video Playback Simulation'}
          </span>
          {entries.length > 0 && (
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              · {isAr ? `المشهد ${currentSceneIdx + 1} من ${entries.length}` : `Scene ${currentSceneIdx + 1} / ${entries.length}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {entries.length > 0 && (
            <span
              data-testid="simulation-transition-status"
              className={`text-[11px] font-bold ${
                isTransitioning
                  ? 'text-[#00E6C7]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {isTransitioning
                ? isAr
                  ? `تأثير انتقالي نشط: ${activeTransitionMeta.labelAr}`
                  : `Transitioning: ${activeTransitionMeta.labelEn}`
                : isAr
                  ? `الانتقال: ${activeTransitionMeta.labelAr}`
                  : `Transition: ${activeTransitionMeta.labelEn}`}
            </span>
          )}

          <button
            type="button"
            data-testid="canvas-theater-btn"
            onClick={() => setIsTheaterMode((v) => !v)}
            aria-label={isTheaterMode ? (isAr ? 'إنهاء وضع السينما' : 'Exit Theater') : isAr ? 'تكبير مسرح الفيديو' : 'Expand Stage'}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#00D5FF] cursor-pointer"
          >
            {isTheaterMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Dynamic-Aspect Video Stage */}
      <div className="flex-1 flex items-center justify-center min-h-[240px] w-full overflow-hidden">
        <div
          style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
          data-simulating={isPlaying ? 'true' : 'false'}
          data-transitioning={isTransitioning ? 'true' : 'false'}
          data-transition-type={activeTransition}
          className={`relative bg-white rounded-xl border border-[#CBD5E1] dark:border-slate-700 shadow-sm overflow-hidden max-w-full ${
            isPortraitOrTall
              ? layoutMode === 'tablet'
                ? 'h-[calc(100vh-305px)] max-h-[540px] w-auto'
                : 'h-[400px] sm:h-[460px] lg:h-[calc(100vh-275px)] max-h-[650px] w-auto'
              : layoutMode === 'tablet'
                ? 'w-full max-w-[680px] max-h-[calc(100vh-305px)]'
                : 'w-full max-w-[920px] max-h-[calc(100vh-275px)]'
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

          {/* Quick Overlay Play / Empty Demo Trigger when Paused */}
          {!isPlaying && entries.length === 0 && onLoadDemoAndPlay && (
            <div className="absolute inset-x-0 bottom-5 flex justify-center px-4 pointer-events-none">
              <button
                type="button"
                data-testid="stage-empty-simulate-btn"
                onClick={onLoadDemoAndPlay}
                className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold shadow-lg cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current text-[#00D5FF]" />
                <span>
                  {isAr
                    ? 'تشغيل محاكاة فيديو تجريبية (4 مشاهد + انتقالات)'
                    : 'Play Demo Video Simulation (4 Scenes + Transitions)'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Transport & Timeline Controls */}
      <div className="mt-4 w-full max-w-[920px] mx-auto bg-white dark:bg-[#162033] border border-[#CBD5E1] dark:border-slate-700 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="canvas-play-btn"
              disabled={entries.length === 0}
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إيقاف' : 'Pause'}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تشغيل الفيديو' : 'Play Simulation'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={entries.length === 0}
              onClick={onRestart}
              aria-label={isAr ? 'إعادة التشغيل من البداية' : 'Restart from beginning'}
              className="p-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-200 hover:border-[#00D5FF] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrevScene}
              aria-label={isAr ? 'المشهد السابق' : 'Previous scene'}
              disabled={entries.length === 0 || currentSceneIdx === 0}
              className="p-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-200 hover:border-[#00D5FF] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleNextScene}
              aria-label={isAr ? 'المشهد التالي' : 'Next scene'}
              disabled={entries.length === 0 || currentSceneIdx >= entries.length - 1}
              className="p-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-200 hover:border-[#00D5FF] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            {onToggleLoop && (
              <button
                type="button"
                data-testid="canvas-loop-btn"
                onClick={onToggleLoop}
                aria-pressed={loopPlayback}
                title={isAr ? 'تكرار التشغيل تلقائياً' : 'Loop simulation'}
                aria-label={isAr ? 'تكرار التشغيل' : 'Loop playback'}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  loopPlayback
                    ? 'border-[#00E6C7] bg-[#00E6C7]/15 text-[#00E6C7]'
                    : 'border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-200 hover:border-[#00D5FF]'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex-1 min-w-[160px] flex items-center gap-3 px-2">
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
              className="w-full accent-[#00D5FF] cursor-pointer disabled:opacity-40"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="canvas-transition-select" className="sr-only">
              {isAr ? 'تأثير الانتقال بين المشاهد' : 'Scene Transition Effect'}
            </label>
            <select
              id="canvas-transition-select"
              data-testid="canvas-transition-select"
              value={project.brand.defaultTransition ?? 'fade'}
              onChange={(e) => handleTransitionSelect(e.target.value as TransitionType)}
              title={isAr ? 'تأثير الانتقال بين المشاهد' : 'Scene Transition'}
              className="rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-1.5 text-[11px] font-semibold text-[#080D19] dark:text-[#F5F8FF] focus:border-[#00D5FF] focus:outline-none cursor-pointer"
            >
              {STAGE_TRANSITIONS.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {isAr ? tr.labelAr : tr.labelEn}
                </option>
              ))}
            </select>

            <span
              data-testid="timecode-display"
              dir="ltr"
              className="font-mono-tabular text-xs font-semibold text-[#1677FF] dark:text-[#00D5FF]"
            >
              {formatTimecode(entries.length === 0 ? 0 : currentTimeSec)} / {formatTimecode(totalDurationSec)}
            </span>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
              className="p-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-200 hover:border-[#00D5FF] transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-[#FF6F61]" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-stretch gap-1 h-8" dir={isAr ? 'rtl' : 'ltr'}>
          {entries.length === 0 ? (
            <div className="w-full rounded-md bg-[#F6F8FA] dark:bg-[#080D19] border border-dashed border-[#CBD5E1] dark:border-slate-700 px-3 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
              <span>{isAr ? 'المشروع فارغ حالياً (0 مشاهد)' : 'Project is empty (0 scenes)'}</span>
              <div className="flex items-center gap-3">
                {onLoadDemoAndPlay && (
                  <button
                    type="button"
                    data-testid="load-demo-simulation-btn"
                    onClick={onLoadDemoAndPlay}
                    className="font-bold text-[#00D5FF] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? '▶ محاكاة فيديو تجريبي' : '▶ Simulate Demo'}
                  </button>
                )}
                {onAddScene && (
                  <button
                    type="button"
                    onClick={onAddScene}
                    className="font-semibold text-[#1677FF] dark:text-[#00D5FF] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? '+ إضافة مشهد' : '+ Add Scene'}
                  </button>
                )}
                {onOpenTemplates && (
                  <button
                    type="button"
                    onClick={onOpenTemplates}
                    className="font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'اختر قالباً جاهزاً' : 'Templates'}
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
                      ? 'bg-[#1677FF]/12 border-[#00D5FF] text-[#1677FF] dark:text-[#00D5FF] font-semibold'
                      : 'bg-[#F6F8FA] dark:bg-[#080D19] border-[#E2E8F0] dark:border-slate-700 text-[#2D3748] dark:text-slate-300 hover:border-[#00D5FF]/60'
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

