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
import type { ProjectState } from '../types/studio';

interface CanvasStageProps {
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
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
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
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const sceneImgRef = useRef<HTMLImageElement | null>(null);
  const penImgRef = useRef<HTMLImageElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playedSceneKeyRef = useRef<string | null>(null);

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
      penImg: penImgRef.current,
    });
  };

  // Load brand logo image
  useEffect(() => {
    if (!project.brand.logoDataUrl) {
      logoImgRef.current = null;
      redrawNow();
      return;
    }
    const img = new Image();
    img.src = project.brand.logoDataUrl;
    img.onload = () => {
      logoImgRef.current = img;
      redrawNow();
    };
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

  return (
    <section
      aria-label="منصة معاينة الفيديو"
      className="flex-1 flex flex-col min-w-0 bg-[#EDF2F7] p-4 lg:p-6 overflow-y-auto"
    >
      {/* Dynamic-Aspect Video Stage */}
      <div className="flex-1 flex items-center justify-center min-h-[240px] w-full overflow-hidden">
        <div
          style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
          className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden max-w-full ${
            isPortraitOrTall
              ? 'h-[420px] sm:h-[480px] lg:h-[calc(100vh-235px)] max-h-[680px] w-auto'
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
      <div className="mt-4 w-full max-w-[920px] mx-auto bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F2B46] hover:bg-[#13879A] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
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
              onClick={onRestart}
              aria-label="إعادة التشغيل من البداية"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F2B46] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrevScene}
              aria-label="المشهد السابق"
              disabled={currentSceneIdx === 0}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F2B46] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleNextScene}
              aria-label="المشهد التالي"
              disabled={currentSceneIdx >= entries.length - 1}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F2B46] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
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
              value={Math.min(currentTimeSec, totalDurationSec)}
              onChange={(e) => {
                playedSceneKeyRef.current = null;
                onTimeChange(Number(e.target.value));
              }}
              dir="ltr"
              className="w-full accent-[#13879A] cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="timecode-display"
              dir="ltr"
              className="font-mono-tabular text-xs font-semibold text-[#0F2B46]"
            >
              {formatTimecode(currentTimeSec)} / {formatTimecode(totalDurationSec)}
            </span>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F2B46] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-stretch gap-1 h-8" dir="rtl">
          {entries.map((entry, idx) => {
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
                    ? 'bg-[#13879A]/15 border-[#13879A] text-[#0F2B46]'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
                title={`${idx + 1}. ${entry.scene.headline || entry.scene.subline}`}
              >
                {String(idx + 1).padStart(2, '0')} · {entry.scene.headline || entry.scene.subline || 'مشهد'}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
