import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { SceneListPanel } from './components/SceneListPanel';
import { CanvasStage } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ReferenceModal, TemplatesModal } from './components/StudioModals';
import { ExportModal } from './components/ExportModal';
import { InstallAppModal, OfflineIndicator } from './components/PWAInstallModal';
import {
  AFH_OUTRO_9X16_PROJECT,
  createBlankScene,
  CURATED_ELEVENLABS_VOICES,
  type StudioTemplate,
} from './data/presets';
import {
  computeTimeline,
  estimateAutoDurationSec,
  findActiveScene,
} from './engine/timeline';
import { measureAudioDurationSec } from './engine/audioUtils';
import type {
  AIVideoCategory,
  BrandConfig,
  CustomStroke,
  ElevenLabsVoiceOption,
  ProjectState,
  Scene,
  VoiceName,
  VoiceProvider,
} from './types/studio';

const STORAGE_KEY = 'qalam_whiteboard_studio_v3';

function loadInitialProject(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0 && parsed.brand) {
        return {
          ...AFH_OUTRO_9X16_PROJECT,
          ...parsed,
          brand: {
            ...AFH_OUTRO_9X16_PROJECT.brand,
            ...parsed.brand,
            aspectRatio: parsed.brand.aspectRatio || '9:16',
          },
        };
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return AFH_OUTRO_9X16_PROJECT;
}

export default function App() {
  const [project, setProject] = useState<ProjectState>(() => loadInitialProject());
  const [activeSceneId, setActiveSceneId] = useState<string>(
    () => loadInitialProject().scenes[0]?.id ?? ''
  );

  // Start paused at 5.6s so the vertical 9:16 outro immediately showcases the official AFH logo, slogan, and pen writing contact digits
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(5.6);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    }
    return false;
  });
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // ElevenLabs server status & voice list
  const [elevenLabsConfigured, setElevenLabsConfigured] = useState(false);
  const [elevenLabsVoices, setElevenLabsVoices] = useState<ElevenLabsVoiceOption[]>(
    CURATED_ELEVENLABS_VOICES
  );

  // Modals
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isInstallOpen, setIsInstallOpen] = useState(false);

  // AI loading & error states
  const [isGeneratingScenes, setIsGeneratingScenes] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [generatingAudioSceneId, setGeneratingAudioSceneId] = useState<string | null>(null);
  const [isBatchGeneratingAudio, setIsBatchGeneratingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isGeneratingSketch, setIsGeneratingSketch] = useState(false);
  const [sketchError, setSketchError] = useState<string | null>(null);

  const { entries, totalDurationSec } = useMemo(
    () => computeTimeline(project.scenes),
    [project.scenes]
  );

  const activeScene = useMemo(
    () => project.scenes.find((s) => s.id === activeSceneId) ?? project.scenes[0],
    [project.scenes, activeSceneId]
  );

  // Fetch ElevenLabs availability & voices on mount
  const refreshElevenLabsVoices = useCallback(async () => {
    try {
      const res = await fetch('/api/elevenlabs/voices');
      if (!res.ok) return;
      const data = (await res.json()) as {
        configured?: boolean;
        voices?: ElevenLabsVoiceOption[];
      };
      setElevenLabsConfigured(Boolean(data.configured));
      if (Array.isArray(data.voices) && data.voices.length > 0) {
        setElevenLabsVoices(data.voices);
        setProject((prev) => ({
          ...prev,
          voiceProvider: data.configured ? 'elevenlabs' : prev.voiceProvider,
          elevenLabsVoiceId: data.voices!.some((v) => v.voice_id === prev.elevenLabsVoiceId)
            ? prev.elevenLabsVoiceId
            : data.voices![0].voice_id,
        }));
      }
    } catch {
      // ignore network fetch failure on startup
    }
  }, []);

  useEffect(() => {
    refreshElevenLabsVoices();
  }, [refreshElevenLabsVoices]);

  // Persist project safely to localStorage
  useEffect(() => {
    try {
      const serializable: ProjectState = {
        ...project,
        scenes: project.scenes.map((s) => ({ ...s, audioBase64: undefined })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // ignore storage quota errors
    }
  }, [project]);

  // Playback RAF loop
  const lastFrameRef = useRef<number | null>(null);
  const timeRef = useRef<number>(currentTimeSec);
  timeRef.current = currentTimeSec;

  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const nextTime = timeRef.current + dt;
      if (nextTime >= totalDurationSec) {
        setCurrentTimeSec(totalDurationSec);
        setIsPlaying(false);
        return;
      }

      setCurrentTimeSec(nextTime);
      const match = findActiveScene(entries, nextTime);
      if (match && match.entry.scene.id !== activeSceneId) {
        setActiveSceneId(match.entry.scene.id);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDurationSec, entries, activeSceneId]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && timeRef.current >= totalDurationSec - 0.05) {
        setCurrentTimeSec(0);
        if (project.scenes[0]) setActiveSceneId(project.scenes[0].id);
      }
      return !prev;
    });
  }, [totalDurationSec, project.scenes]);

  const handleRestart = useCallback(() => {
    setCurrentTimeSec(0);
    if (project.scenes[0]) setActiveSceneId(project.scenes[0].id);
    setIsPlaying(true);
  }, [project.scenes]);

  const handleSelectScene = useCallback(
    (sceneId: string) => {
      setActiveSceneId(sceneId);
      setIsPlaying(false);
      const entry = entries.find((e) => e.scene.id === sceneId);
      if (entry) {
        const span = entry.endSec - entry.startSec;
        setCurrentTimeSec(entry.startSec + span * 0.55);
      }
    },
    [entries]
  );

  const handleUpdateScene = useCallback((sceneId: string, patch: Partial<Scene>) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => {
        if (s.id !== sceneId) return s;
        const next = { ...s, ...patch };
        if (next.autoDuration !== false && patch.durationSec === undefined) {
          next.durationSec = estimateAutoDurationSec(next);
        }
        return next;
      }),
    }));
  }, []);

  const handleUpdateBrand = useCallback((patch: Partial<BrandConfig>) => {
    setProject((prev) => ({
      ...prev,
      brand: { ...prev.brand, ...patch },
    }));
  }, []);

  const handleAddScene = useCallback(() => {
    setProject((prev) => {
      const nextScene = createBlankScene(prev.scenes.length);
      setActiveSceneId(nextScene.id);
      return { ...prev, scenes: [...prev.scenes, nextScene] };
    });
  }, []);

  const handleDuplicateScene = useCallback((sceneId: string) => {
    setProject((prev) => {
      const idx = prev.scenes.findIndex((s) => s.id === sceneId);
      if (idx === -1) return prev;
      const orig = prev.scenes[idx];
      const copy: Scene = {
        ...orig,
        id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const nextScenes = [...prev.scenes];
      nextScenes.splice(idx + 1, 0, copy);
      setActiveSceneId(copy.id);
      return { ...prev, scenes: nextScenes };
    });
  }, []);

  const handleDeleteScene = useCallback(
    (sceneId: string) => {
      setProject((prev) => {
        if (prev.scenes.length <= 1) return prev;
        const filtered = prev.scenes.filter((s) => s.id !== sceneId);
        if (activeSceneId === sceneId && filtered[0]) {
          setActiveSceneId(filtered[0].id);
        }
        return { ...prev, scenes: filtered };
      });
    },
    [activeSceneId]
  );

  const handleMoveScene = useCallback((sceneId: string, direction: 'up' | 'down') => {
    setProject((prev) => {
      const idx = prev.scenes.findIndex((s) => s.id === sceneId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.scenes.length) return prev;
      const next = [...prev.scenes];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, scenes: next };
    });
  }, []);

  const handleApplyTemplate = useCallback((tpl: StudioTemplate) => {
    setIsPlaying(false);
    setProject(tpl.project);
    if (tpl.project.scenes[0]) {
      setActiveSceneId(tpl.project.scenes[0].id);
      setCurrentTimeSec(Math.min(2.2, tpl.project.scenes[0].durationSec * 0.55));
    }
  }, []);

  const handleResetProject = useCallback(() => {
    setIsPlaying(false);
    setProject(AFH_OUTRO_9X16_PROJECT);
    setActiveSceneId(AFH_OUTRO_9X16_PROJECT.scenes[0].id);
    setCurrentTimeSec(5.6);
    setAiError(null);
    setAudioError(null);
    setSketchError(null);
  }, []);

  const handleGenerateStoryboard = useCallback(
    async (
      topic: string,
      sceneCount: number,
      language: 'ar' | 'en',
      mode: 'topic' | 'script',
      videoType: AIVideoCategory = 'educational'
    ) => {
      setIsGeneratingScenes(true);
      setAiError(null);
      setIsPlaying(false);
      try {
        const res = await fetch('/api/generate-scenes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic,
            brandName: project.brand.bottomTitle || project.brand.topTitle,
            sceneCount,
            language,
            mode,
            videoType,
          }),
        });
        const data = (await res.json()) as {
          title?: string;
          scenes?: Scene[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'تعذر إنشاء المشاهد.');
        }
        if (data.scenes && data.scenes.length > 0) {
          const calibrated = data.scenes.map((sc) => ({
            ...sc,
            autoDuration: true,
            durationSec: estimateAutoDurationSec(sc),
          }));
          setProject((prev) => ({
            ...prev,
            title: data.title || topic,
            scenes: calibrated,
          }));
          setActiveSceneId(calibrated[0].id);
          setCurrentTimeSec(1.8);
        }
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.');
      } finally {
        setIsGeneratingScenes(false);
      }
    },
    [project.brand.bottomTitle, project.brand.topTitle]
  );

  const handleGenerateSceneSketch = useCallback(
    async (sceneId: string, prompt: string) => {
      setIsGeneratingSketch(true);
      setSketchError(null);
      try {
        const res = await fetch('/api/generate-sketch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        });
        const data = (await res.json()) as {
          label?: string;
          strokes?: CustomStroke[];
          error?: string;
        };
        if (!res.ok || !data.strokes?.length) {
          throw new Error(data.error || 'تعذر توليد الرسمة.');
        }
        handleUpdateScene(sceneId, {
          customStrokes: data.strokes,
          customSketchLabel: data.label || prompt,
          customImageDataUrl: undefined,
        });
      } catch (err) {
        setSketchError(err instanceof Error ? err.message : 'تعذر توليد الرسمة بالذكاء الاصطناعي.');
      } finally {
        setIsGeneratingSketch(false);
      }
    },
    [handleUpdateScene]
  );

  const synthesizeOneScene = useCallback(
    async (
      scene: Scene,
      provider: VoiceProvider,
      geminiVoice: VoiceName,
      elevenVoiceId: string
    ) => {
      const endpoint = provider === 'elevenlabs' ? '/api/elevenlabs/tts' : '/api/tts';
      const body =
        provider === 'elevenlabs'
          ? { text: scene.narration, voiceId: elevenVoiceId }
          : { text: scene.narration, voiceName: geminiVoice };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'فشل توليد التعليق الصوتي.');
      }
      const audioDur = await measureAudioDurationSec(data.audioBase64);
      const syncedDuration = Math.max(2.2, Number((audioDur + 0.65).toFixed(1)));
      return {
        audioBase64: data.audioBase64,
        audioMimeType: data.mimeType || (provider === 'elevenlabs' ? 'audio/mpeg' : 'audio/wav'),
        audioDurationSec: audioDur,
        durationSec: syncedDuration,
      };
    },
    []
  );

  const handleGenerateSceneAudio = useCallback(
    async (sceneId: string) => {
      const target = project.scenes.find((s) => s.id === sceneId);
      if (!target || !target.narration.trim()) return;
      setGeneratingAudioSceneId(sceneId);
      setAudioError(null);
      try {
        const result = await synthesizeOneScene(
          target,
          project.voiceProvider,
          project.defaultVoice,
          project.elevenLabsVoiceId
        );
        handleUpdateScene(sceneId, result);
      } catch (err) {
        setAudioError(err instanceof Error ? err.message : 'تعذر توليد الصوت.');
      } finally {
        setGeneratingAudioSceneId(null);
      }
    },
    [
      project.scenes,
      project.voiceProvider,
      project.defaultVoice,
      project.elevenLabsVoiceId,
      synthesizeOneScene,
      handleUpdateScene,
    ]
  );

  const handleGenerateAllAudio = useCallback(async () => {
    setIsBatchGeneratingAudio(true);
    setAudioError(null);
    try {
      for (const scene of project.scenes) {
        if (!scene.narration.trim()) continue;
        setGeneratingAudioSceneId(scene.id);
        const result = await synthesizeOneScene(
          scene,
          project.voiceProvider,
          project.defaultVoice,
          project.elevenLabsVoiceId
        );
        handleUpdateScene(scene.id, result);
      }
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'توقف توليد الصوت بسبب خطأ.');
    } finally {
      setGeneratingAudioSceneId(null);
      setIsBatchGeneratingAudio(false);
    }
  }, [
    project.scenes,
    project.voiceProvider,
    project.defaultVoice,
    project.elevenLabsVoiceId,
    synthesizeOneScene,
    handleUpdateScene,
  ]);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F6F8FA] text-[#0F2B46] overflow-x-hidden lg:overflow-hidden">
      <TopBar
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        onOpenReference={() => setIsReferenceOpen(true)}
        onResetProject={handleResetProject}
        onOpenExport={() => {
          setIsPlaying(false);
          setIsExportOpen(true);
        }}
        onOpenInstallApp={() => setIsInstallOpen(true)}
        totalDurationSec={totalDurationSec}
        sceneCount={project.scenes.length}
        aspectRatio={project.brand.aspectRatio}
        customWidth={project.brand.customWidth}
        customHeight={project.brand.customHeight}
      />

      <main className="flex-1 flex flex-col lg:flex-row min-h-0 lg:overflow-hidden">
        <SceneListPanel
          scenes={project.scenes}
          activeSceneId={activeScene?.id ?? ''}
          brandTitle={project.brand.bottomTitle}
          onSelectScene={handleSelectScene}
          onAddScene={handleAddScene}
          onDuplicateScene={handleDuplicateScene}
          onDeleteScene={handleDeleteScene}
          onMoveScene={handleMoveScene}
          onGenerateStoryboard={handleGenerateStoryboard}
          isGeneratingScenes={isGeneratingScenes}
          aiError={aiError}
        />

        <CanvasStage
          project={project}
          currentTimeSec={currentTimeSec}
          isPlaying={isPlaying}
          isMuted={isMuted}
          onTimeChange={(t) => {
            setIsPlaying(false);
            setCurrentTimeSec(t);
          }}
          onTogglePlay={handleTogglePlay}
          onRestart={handleRestart}
          onToggleMute={() => setIsMuted((m) => !m)}
          onSelectSceneById={setActiveSceneId}
          activeSceneId={activeScene?.id ?? ''}
        />

        <InspectorPanel
          scene={activeScene}
          brand={project.brand}
          voiceProvider={project.voiceProvider}
          defaultVoice={project.defaultVoice}
          elevenLabsVoiceId={project.elevenLabsVoiceId}
          elevenLabsVoices={elevenLabsVoices}
          elevenLabsConfigured={elevenLabsConfigured}
          onUpdateScene={handleUpdateScene}
          onUpdateBrand={handleUpdateBrand}
          onChangeVoiceProvider={(provider) =>
            setProject((p) => ({ ...p, voiceProvider: provider }))
          }
          onChangeVoice={(voice) => setProject((p) => ({ ...p, defaultVoice: voice }))}
          onChangeElevenLabsVoice={(voiceId) =>
            setProject((p) => ({ ...p, elevenLabsVoiceId: voiceId }))
          }
          onRefreshElevenLabsVoices={refreshElevenLabsVoices}
          onGenerateSceneAudio={handleGenerateSceneAudio}
          onGenerateAllAudio={handleGenerateAllAudio}
          onGenerateSceneSketch={handleGenerateSceneSketch}
          generatingAudioSceneId={generatingAudioSceneId}
          isBatchGeneratingAudio={isBatchGeneratingAudio}
          isGeneratingSketch={isGeneratingSketch}
          sketchError={sketchError}
          audioError={audioError}
        />
      </main>

      <ReferenceModal
        isOpen={isReferenceOpen}
        onClose={() => setIsReferenceOpen(false)}
      />

      <TemplatesModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        onSelectTemplate={handleApplyTemplate}
      />

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        project={project}
      />

      <InstallAppModal
        isOpen={isInstallOpen}
        onClose={() => setIsInstallOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
