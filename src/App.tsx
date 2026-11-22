import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar, type WorkspaceView } from './components/TopBar';
import { DesktopNavySidebar } from './components/DesktopNavySidebar';
import { AIChatWorkspace } from './components/AIChatWorkspace';
import { ImageGeneratorWorkspace } from './components/ImageGeneratorWorkspace';
import { SceneListPanel } from './components/SceneListPanel';
import { CanvasStage } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ReferenceModal, TemplatesModal } from './components/StudioModals';
import { ExportModal } from './components/ExportModal';
import { CloudProjectsModal } from './components/CloudProjectsModal';
import { StoryboardModal } from './components/StoryboardModal';
import { SettingsModal } from './components/SettingsModal';
import { HelpSupportModal } from './components/HelpSupportModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileMorePanel } from './components/MobileMorePanel';
import { TabletWorkspaceDrawer } from './components/TabletWorkspaceDrawer';
import { useCloudAuth } from './hooks/useCloudAuth';
import { useViewportLayout } from './hooks/useViewportLayout';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import {
  createEmptyChatSession,
  detectVideoGenerationIntent,
  stripChatBinaryDataForStorage,
} from './utils/chatHelpers';
import {
  applyThemeToDocument,
  loadAppSettings,
  saveAppSettings,
} from './utils/settingsStorage';
import type { MobileTab, TabletDrawerTab } from './utils/layoutMode';
import {
  createBlankScene,
  CURATED_ELEVENLABS_VOICES,
  EMPTY_INITIAL_PROJECT,
  type AITemplate,
} from './data/presets';
import {
  computeTimeline,
  deleteSceneFromList,
  estimateAutoDurationSec,
  findActiveScene,
} from './engine/timeline';
import { measureAudioDurationSec } from './engine/audioUtils';
import { safeParseJsonResponse } from './utils/httpUtils';
import type {
  AIModelInfo,
  AIVideoCategory,
  AppSettings,
  BrandConfig,
  BrandProfile,
  ChatAttachment,
  ChatMessage,
  ChatSession,
  CustomStroke,
  ElevenLabsVoiceOption,
  FactCheckAlert,
  GeneratedImageItem,
  GeneratedMediaCard,
  GroundingSource,
  ProjectState,
  Scene,
  SubjectMode,
  VoiceName,
  VoiceProvider,
  WorkspaceNotification,
} from './types/studio';

const STORAGE_KEY = 'afh_ai_workspace_v5';
const LEGACY_STORAGE_KEY = 'afh_nexus_workspace_v4';
const BRAND_PROFILES_KEY = 'afh_brand_profiles_v1';
const CHAT_SESSIONS_KEY = 'afh_ai_chats_v3';
const LEGACY_CHAT_SESSIONS_KEY = 'afh_nexus_chats_v2';

function loadBrandProfiles(): BrandProfile[] {
  try {
    const raw = localStorage.getItem(BRAND_PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as BrandProfile[];
    }
  } catch {
    // ignore storage parse failure
  }
  return [
    {
      id: 'afh-official-default',
      name: 'هوية AFH AI الرسمية',
      savedAt: '2026-01-01T00:00:00.000Z',
      brand: { ...EMPTY_INITIAL_PROJECT.brand, brandProfileName: 'هوية AFH AI الرسمية' },
    },
  ];
}

function loadInitialProject(settings: AppSettings): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && Array.isArray(parsed.scenes) && parsed.brand) {
        const legacyLogos = new Set([
          '/assets/aistudio/file_00000000b64081f49dbb8faacad9ec7e_12ffc054.png',
          '/assets/aistudio/file_000000006980820aa20a2eb1bf69ce33_0c432435.png',
          '/assets/aistudio/unnamed_85d7f1a0.jpg',
        ]);
        const nextLogo =
          parsed.brand.logoDataUrl && !legacyLogos.has(parsed.brand.logoDataUrl)
            ? parsed.brand.logoDataUrl
            : EMPTY_INITIAL_PROJECT.brand.logoDataUrl;
        return {
          ...EMPTY_INITIAL_PROJECT,
          ...parsed,
          brand: {
            ...EMPTY_INITIAL_PROJECT.brand,
            ...parsed.brand,
            logoDataUrl: nextLogo,
            aspectRatio: parsed.brand.aspectRatio || settings.defaultAspectRatio || '9:16',
          },
        };
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return {
    ...EMPTY_INITIAL_PROJECT,
    voiceProvider: settings.preferredVoiceProvider,
    defaultVoice: settings.preferredGeminiVoice,
    musicVolume: settings.defaultMusicVolume,
    brand: {
      ...EMPTY_INITIAL_PROJECT.brand,
      aspectRatio: settings.defaultAspectRatio,
      videoStyle: settings.defaultVideoStyle,
    },
  };
}

function loadInitialChatSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(CHAT_SESSIONS_KEY) || localStorage.getItem(LEGACY_CHAT_SESSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as ChatSession[];
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return [createEmptyChatSession('محادثة جديدة')];
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [project, setProject] = useState<ProjectState>(() => loadInitialProject(loadAppSettings()));
  const [activeSceneId, setActiveSceneId] = useState<string>(
    () => loadInitialProject(loadAppSettings()).scenes[0]?.id ?? ''
  );

  // Chat sessions state (AFH AI primary workspace)
  const [chatSessions, setChatSessions] = useState<ChatSession[]>(() => loadInitialChatSessions());
  const [activeChatId, setActiveChatId] = useState<string>(() => loadInitialChatSessions()[0].id);
  const [composerText, setComposerText] = useState('');
  const [isChatSending, setIsChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [codeAssistEnabled, setCodeAssistEnabled] = useState(false);
  const [isTemporaryChat, setIsTemporaryChat] = useState<boolean>(settings.temporaryChatDefault);

  // AI Models & Generated Images (starts empty: zero mock data)
  const [models, setModels] = useState<AIModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>(settings.defaultModel);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageItem[]>([]);
  const [imagesInitialPrompt, setImagesInitialPrompt] = useState<string | undefined>(undefined);

  // Active workspace view ('chat' | 'images' | 'production')
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>(settings.defaultWorkspace);

  // Workspace notifications feed
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([
    {
      id: 'notif-welcome',
      title: 'مرحباً بك في منصة AFH AI',
      message: 'يمكنك بدء محادثة ذكية، إنشاء صور احترافية، أو إنتاج مشاهد فيديو متكاملة.',
      type: 'info',
      createdAt: new Date().toISOString(),
      read: false,
    },
  ]);

  // Timeline playback state
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    }
    return false;
  });
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // ElevenLabs status & voices
  const [elevenLabsConfigured, setElevenLabsConfigured] = useState(false);
  const [elevenLabsVoices, setElevenLabsVoices] = useState<ElevenLabsVoiceOption[]>(
    CURATED_ELEVENLABS_VOICES
  );

  // Modals & Brand Profiles
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isCloudProjectsOpen, setIsCloudProjectsOpen] = useState(false);
  const [isStoryboardOpen, setIsStoryboardOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [activeCloudProjectId, setActiveCloudProjectId] = useState<number | null>(null);
  const [brandProfiles, setBrandProfiles] = useState<BrandProfile[]>(() => loadBrandProfiles());

  const layoutMode = useViewportLayout();
  const [mobileTab, setMobileTab] = useState<MobileTab>('chat');
  const [mobileProductionTab, setMobileProductionTab] = useState<'scenes' | 'brand' | 'voice' | null>(null);
  const [mobileShowDesignEditor, setMobileShowDesignEditor] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [tabletTab, setTabletTab] = useState<TabletDrawerTab>('scenes');

  const cloudAuth = useCloudAuth();
  const abortControllerRef = useRef<AbortController | null>(null);

  // AI loading & error states
  const [isGeneratingScenes, setIsGeneratingScenes] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [generatingAudioSceneId, setGeneratingAudioSceneId] = useState<string | null>(null);
  const [isBatchGeneratingAudio, setIsBatchGeneratingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isGeneratingSketch, setIsGeneratingSketch] = useState(false);
  const [sketchError, setSketchError] = useState<string | null>(null);

  // Apply theme & accent color whenever settings change
  useEffect(() => {
    applyThemeToDocument(settings);
    saveAppSettings(settings);
  }, [settings]);

  const pushNotification = useCallback(
    (title: string, message: string, type: WorkspaceNotification['type'] = 'info') => {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          message,
          type,
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.defaultModel) {
        setSelectedModel(patch.defaultModel);
      }
      if (patch.temporaryChatDefault !== undefined) {
        setIsTemporaryChat(patch.temporaryChatDefault);
      }
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setSettings((prev) => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const currentlyDark = prev.theme === 'dark' || (prev.theme === 'system' && prefersDark);
      return {
        ...prev,
        theme: currentlyDark ? 'light' : 'dark',
      };
    });
  }, []);

  const activeChatSession = useMemo(
    () => chatSessions.find((s) => s.id === activeChatId) ?? chatSessions[0],
    [chatSessions, activeChatId]
  );

  const { entries, totalDurationSec } = useMemo(
    () => computeTimeline(project.scenes),
    [project.scenes]
  );

  const activeScene = useMemo(
    () => project.scenes.find((s) => s.id === activeSceneId) ?? project.scenes[0],
    [project.scenes, activeSceneId]
  );

  // Fetch /api/models on startup
  useEffect(() => {
    let active = true;
    fetch('/api/models')
      .then((res) =>
        res.ok
          ? safeParseJsonResponse<{ models?: AIModelInfo[]; defaultModel?: string }>(res)
          : null
      )
      .then((data: { models?: AIModelInfo[]; defaultModel?: string } | null) => {
        if (!active || !data?.models) return;
        setModels(data.models);
        const fallbackModel =
          data.defaultModel || data.models.find((m) => m.isDefault)?.id || data.models[0]?.id;
        if (fallbackModel && !data.models.some((m) => m.id === selectedModel)) {
          setSelectedModel(fallbackModel);
        }
      })
      .catch(() => {
        // ignore network errors on startup
      });
    return () => {
      active = false;
    };
  }, [selectedModel]);

  // Fetch ElevenLabs availability & voices on mount
  const refreshElevenLabsVoices = useCallback(async () => {
    try {
      const res = await fetch('/api/elevenlabs/voices');
      if (!res.ok) return;
      const data = await safeParseJsonResponse<{
        configured?: boolean;
        voices?: ElevenLabsVoiceOption[];
      }>(res);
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

  // Persist project, brand profiles, and chat sessions safely to localStorage
  useEffect(() => {
    const baseSerializable: ProjectState = {
      ...project,
      scenes: project.scenes.map((s) => ({ ...s, audioBase64: undefined })),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(baseSerializable));
    } catch {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            ...baseSerializable,
            customMusicDataUrl: undefined,
            brand: {
              ...baseSerializable.brand,
              styleReferenceDataUrl: undefined,
            },
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }
  }, [project]);

  useEffect(() => {
    try {
      localStorage.setItem(BRAND_PROFILES_KEY, JSON.stringify(brandProfiles));
    } catch {
      // ignore storage quota errors
    }
  }, [brandProfiles]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CHAT_SESSIONS_KEY,
        JSON.stringify(stripChatBinaryDataForStorage(chatSessions))
      );
    } catch {
      // ignore storage quota errors
    }
  }, [chatSessions]);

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

  const handleSaveBrandProfile = useCallback(
    (name: string) => {
      const cleanName = name.trim() || 'هوية AFH AI';
      const nowIso = new Date().toISOString();
      const snapshotBrand: BrandConfig = {
        ...project.brand,
        brandProfileName: cleanName,
      };
      setProject((prev) => ({
        ...prev,
        brand: { ...prev.brand, brandProfileName: cleanName },
      }));
      setBrandProfiles((prev) => {
        const existingIdx = prev.findIndex((p) => p.name === cleanName);
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            savedAt: nowIso,
            brand: snapshotBrand,
          };
          return updated;
        }
        return [
          {
            id: `brand-${Date.now()}`,
            name: cleanName,
            savedAt: nowIso,
            brand: snapshotBrand,
          },
          ...prev,
        ];
      });
    },
    [project.brand]
  );

  const handleApplyBrandProfile = useCallback((profile: BrandProfile) => {
    setProject((prev) => ({
      ...prev,
      brand: {
        ...prev.brand,
        ...profile.brand,
        brandProfileName: profile.name,
      },
    }));
  }, []);

  const handleDeleteBrandProfile = useCallback((profileId: string) => {
    setBrandProfiles((prev) => prev.filter((p) => p.id !== profileId));
  }, []);

  const handleAddScene = useCallback(() => {
    setIsPlaying(false);
    setProject((prev) => {
      const nextScene = createBlankScene(prev.scenes.length);
      const prevTotal = computeTimeline(prev.scenes).totalDurationSec;
      setActiveSceneId(nextScene.id);
      setCurrentTimeSec(prevTotal + nextScene.durationSec * 0.55);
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

  // Allows deleting ANY scene including the final scene (scenes -> [])
  const handleDeleteScene = useCallback(
    (sceneId: string) => {
      setIsPlaying(false);
      setProject((prev) => {
        const filtered = deleteSceneFromList(prev.scenes, sceneId);
        if (filtered.length === 0) {
          setActiveSceneId('');
          setCurrentTimeSec(0);
        } else if (activeSceneId === sceneId) {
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

  const handleReorderScenes = useCallback((fromIdx: number, toIdx: number) => {
    setProject((prev) => {
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= prev.scenes.length ||
        toIdx >= prev.scenes.length ||
        fromIdx === toIdx
      ) {
        return prev;
      }
      const next = [...prev.scenes];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, scenes: next };
    });
  }, []);

  const openProductionView = useCallback(() => {
    if (layoutMode === 'mobile') {
      setWorkspaceView('chat');
      setMobileProductionTab('scenes');
    } else {
      setWorkspaceView('production');
    }
  }, [layoutMode]);

  const openImagesWorkspace = useCallback(
    (prefillPrompt?: string) => {
      if (prefillPrompt) {
        setImagesInitialPrompt(prefillPrompt);
      }
      if (layoutMode === 'mobile') {
        setMobileProductionTab(null);
        setMobileTab('images');
      } else {
        setWorkspaceView('images');
      }
    },
    [layoutMode]
  );

  const handleApplyTemplate = useCallback(
    (tpl: AITemplate) => {
      setIsPlaying(false);
      setActiveCloudProjectId(null);
      setProject(tpl.project);
      if (tpl.project.scenes[0]) {
        setActiveSceneId(tpl.project.scenes[0].id);
        setCurrentTimeSec(Math.min(2.2, tpl.project.scenes[0].durationSec * 0.55));
      }
      openProductionView();
    },
    [openProductionView]
  );

  const handleResetProject = useCallback(() => {
    setIsPlaying(false);
    setActiveCloudProjectId(null);
    setProject(EMPTY_INITIAL_PROJECT);
    setActiveSceneId('');
    setCurrentTimeSec(0);
    setAiError(null);
    setAudioError(null);
    setSketchError(null);
    pushNotification('مشروع جديد', 'تم تصفير المشروع إلى 0 مشاهد جاهزاً للبدء.', 'info');
  }, [pushNotification]);

  const handleLoadCloudProject = useCallback(
    (id: number, projectData: ProjectState) => {
      setIsPlaying(false);
      setActiveCloudProjectId(id);
      setProject({
        ...EMPTY_INITIAL_PROJECT,
        ...projectData,
        brand: {
          ...EMPTY_INITIAL_PROJECT.brand,
          ...projectData.brand,
        },
      });
      if (projectData.scenes[0]) {
        setActiveSceneId(projectData.scenes[0].id);
        setCurrentTimeSec(Math.min(2.2, projectData.scenes[0].durationSec * 0.55));
      } else {
        setActiveSceneId('');
        setCurrentTimeSec(0);
      }
      pushNotification('فتح مشروع سحابي', `تم تحميل مشروع "${projectData.title || 'بدون عنوان'}".`, 'success');
      openProductionView();
    },
    [openProductionView, pushNotification]
  );

  const handleGenerateStoryboard = useCallback(
    async (
      topic: string,
      sceneCount: number,
      language: 'ar' | 'en',
      mode: 'topic' | 'script',
      videoType: AIVideoCategory = 'general',
      subjectMode: SubjectMode = 'general'
    ): Promise<GeneratedMediaCard | null> => {
      setIsGeneratingScenes(true);
      setAiError(null);
      setIsPlaying(false);
      try {
        const res = await fetch('/api/generate-scenes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic,
            brandName: project.brand.bottomTitle || project.brand.topTitle || 'AFH AI',
            sceneCount,
            language,
            mode,
            videoType,
            subjectMode,
          }),
        });
        const data = await safeParseJsonResponse<{
          title?: string;
          scenes?: Scene[];
          error?: string;
        }>(res);
        if (!res.ok) {
          throw new Error(data.error || 'تعذر إنشاء المشاهد.');
        }
        if (data.scenes && data.scenes.length > 0) {
          const calibrated = data.scenes.map((sc) => ({
            ...sc,
            autoDuration: true,
            durationSec: estimateAutoDurationSec(sc),
          }));
          const finalTitle = data.title || topic.slice(0, 48);
          setProject((prev) => ({
            ...prev,
            title: finalTitle,
            subjectMode,
            scenes: calibrated,
          }));
          setActiveSceneId(calibrated[0].id);
          setCurrentTimeSec(1.8);

          const totalSec = calibrated.reduce((sum, sc) => sum + sc.durationSec, 0);
          return {
            title: finalTitle,
            sceneCount: calibrated.length,
            totalDurationSec: totalSec,
            aspectRatio: project.brand.aspectRatio,
            videoStyle: project.brand.videoStyle || 'whiteboard',
            thumbnailHeadline: calibrated[0].headline,
          };
        }
        return null;
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.');
        return null;
      } finally {
        setIsGeneratingScenes(false);
      }
    },
    [
      project.brand.aspectRatio,
      project.brand.bottomTitle,
      project.brand.topTitle,
      project.brand.videoStyle,
    ]
  );

  // Stop active streaming request
  const handleStopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsChatSending(false);
  }, []);

  // Core chat dispatch (supports SSE streaming & non-streaming fallback)
  const executeChatTurn = useCallback(
    async (
      sessionId: string,
      priorHistory: Array<{ role: 'user' | 'assistant'; text: string }>,
      userText: string,
      attachments: ChatAttachment[],
      options?: { forceVideo?: boolean; webSearch?: boolean; codeAssist?: boolean }
    ): Promise<string | null> => {
      setChatError(null);
      setIsChatSending(true);
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const assistantMsgId = `msg-a-${Date.now()}`;
      const effectivePrompt = options?.codeAssist
        ? `[وضع المساعد البرمجي المتخصص] ${userText}`
        : userText;

      const addOrUpdateAssistant = (patch: Partial<ChatMessage>) => {
        setChatSessions((prev) =>
          prev.map((s) => {
            if (s.id !== sessionId) return s;
            const exists = s.messages.some((m) => m.id === assistantMsgId);
            const nextMsgs = exists
              ? s.messages.map((m) => (m.id === assistantMsgId ? { ...m, ...patch } : m))
              : [
                  ...s.messages,
                  {
                    id: assistantMsgId,
                    role: 'assistant' as const,
                    content: '',
                    createdAt: new Date().toISOString(),
                    ...patch,
                  },
                ];
            return { ...s, updatedAt: new Date().toISOString(), messages: nextMsgs };
          })
        );
      };

      const requestPayload = {
        messages: [...priorHistory, { role: 'user', text: effectivePrompt }],
        attachments: attachments.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          dataBase64: a.dataBase64,
        })),
        model: selectedModel,
        webSearch: Boolean(options?.webSearch ?? webSearchEnabled),
        projectSummary: {
          sceneCount: project.scenes.length,
          aspectRatio: project.brand.aspectRatio,
          videoStyle: project.brand.videoStyle || 'whiteboard',
        },
        defaultVideoType: 'general' as AIVideoCategory,
        subjectMode: project.subjectMode || 'general',
      };

      try {
        if (settings.streamingEnabled) {
          addOrUpdateAssistant({ content: '' });
          const res = await fetch('/api/chat/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestPayload),
            signal: controller.signal,
          });

          if (!res.ok || !res.body) {
            const errJson = await safeParseJsonResponse<{ error?: string }>(res);
            throw new Error(errJson.error || 'تعذر الاتصال بخدمة AFH AI.');
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let fullText = '';
          type StreamedVideoPlan = {
            title?: string;
            topicOrScript?: string;
            mode?: 'script' | 'topic';
            videoType?: AIVideoCategory;
            subjectMode?: SubjectMode;
            language?: 'ar' | 'en';
            sceneCount?: number;
          };
          const streamMeta: {
            intent: 'chat' | 'generate_video';
            videoPlan?: StreamedVideoPlan;
            factCheck?: FactCheckAlert;
            groundingUrls?: GroundingSource[];
          } = { intent: 'chat' };
          let currentEvent = '';

          const processSseLine = (rawLine: string) => {
            const line = rawLine.trim();
            if (!line) {
              currentEvent = '';
              return;
            }
            if (line.startsWith('event:')) {
              currentEvent = line.slice(6).trim();
              return;
            }
            if (!line.startsWith('data:')) return;
            const payloadStr = line.slice(5).trim();
            if (!payloadStr || payloadStr === '[DONE]') return;

            try {
              const evt = JSON.parse(payloadStr) as {
                type?: string;
                delta?: string;
                text?: string;
                reply?: string;
                intent?: 'chat' | 'generate_video';
                videoPlan?: StreamedVideoPlan;
                factCheck?: FactCheckAlert;
                groundingUrls?: GroundingSource[];
                error?: string;
              };
              const deltaText = evt.delta ?? evt.text;
              if ((currentEvent === 'chunk' || evt.type === 'delta' || Boolean(deltaText)) && deltaText) {
                fullText += deltaText;
                addOrUpdateAssistant({ content: fullText });
              }
              if (currentEvent === 'done' || evt.type === 'meta') {
                if (!fullText && evt.reply) {
                  fullText = evt.reply;
                  addOrUpdateAssistant({ content: fullText });
                }
                if (evt.intent) streamMeta.intent = evt.intent;
                if (evt.videoPlan) streamMeta.videoPlan = evt.videoPlan;
                if (evt.factCheck) streamMeta.factCheck = evt.factCheck;
                if (evt.groundingUrls) streamMeta.groundingUrls = evt.groundingUrls;
              }
              if ((currentEvent === 'error' || evt.type === 'error') && evt.error) {
                throw new Error(evt.error);
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
                if (!parseErr.message.includes('JSON')) throw parseErr;
              }
            }
          };

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const rawLine of lines) {
              processSseLine(rawLine);
            }
          }
          if (buffer.trim()) {
            processSseLine(buffer);
          }

          let mediaCard: GeneratedMediaCard | undefined;
          const shouldBuildVideo =
            options?.forceVideo ||
            streamMeta.intent === 'generate_video' ||
            detectVideoGenerationIntent(userText);

          if (shouldBuildVideo) {
            const plan = streamMeta.videoPlan;
            const generated = await handleGenerateStoryboard(
              plan?.topicOrScript || userText,
              plan?.sceneCount || 5,
              plan?.language || 'ar',
              plan?.mode || 'topic',
              plan?.videoType || 'general',
              plan?.subjectMode || project.subjectMode || 'general'
            );
            if (generated) mediaCard = generated;
          }

          addOrUpdateAssistant({
            content: fullText || 'تم تنفيذ طلبك عبر AFH AI بنجاح.',
            factCheck: streamMeta.factCheck,
            groundingUrls: streamMeta.groundingUrls,
            mediaCard,
          });
          return fullText;
        }

        // Standard non-streaming request
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestPayload),
          signal: controller.signal,
        });
        const data = await safeParseJsonResponse<{
          reply?: string;
          intent?: 'chat' | 'generate_video';
          factCheck?: FactCheckAlert;
          groundingUrls?: GroundingSource[];
          videoPlan?: {
            title: string;
            topicOrScript: string;
            mode: 'script' | 'topic';
            videoType: AIVideoCategory;
            subjectMode: SubjectMode;
            language: 'ar' | 'en';
            sceneCount: number;
          };
          error?: string;
        }>(res);

        if (!res.ok) {
          throw new Error(data.error || 'تعذر الاتصال بخدمة AFH AI.');
        }

        let mediaCard: GeneratedMediaCard | undefined;
        const shouldBuildVideo =
          options?.forceVideo ||
          data.intent === 'generate_video' ||
          (!data.intent && detectVideoGenerationIntent(userText));

        if (shouldBuildVideo) {
          const plan = data.videoPlan;
          const generated = await handleGenerateStoryboard(
            plan?.topicOrScript || userText,
            plan?.sceneCount || 5,
            plan?.language || 'ar',
            plan?.mode || 'topic',
            plan?.videoType || 'general',
            plan?.subjectMode || project.subjectMode || 'general'
          );
          if (generated) mediaCard = generated;
        }

        const replyText = data.reply || 'تم تنفيذ طلبك عبر AFH AI بنجاح.';
        addOrUpdateAssistant({
          content: replyText,
          factCheck: data.factCheck,
          groundingUrls: data.groundingUrls,
          mediaCard,
        });
        return replyText;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          addOrUpdateAssistant({ error: 'تم إيقاف التوليد بناءً على طلبك.' });
          return null;
        }
        const msg = err instanceof Error ? err.message : 'تعذر إرسال الرسالة.';
        setChatError(msg);
        addOrUpdateAssistant({ content: msg, error: msg });
        return null;
      } finally {
        abortControllerRef.current = null;
        setIsChatSending(false);
      }
    },
    [
      handleGenerateStoryboard,
      project.brand.aspectRatio,
      project.brand.videoStyle,
      project.scenes.length,
      project.subjectMode,
      selectedModel,
      settings.streamingEnabled,
      webSearchEnabled,
    ]
  );

  // Send new user message
  const handleSendChatMessage = useCallback(
    async (
      rawText: string,
      attachments: ChatAttachment[] = [],
      options?: { forceVideo?: boolean; webSearch?: boolean; codeAssist?: boolean }
    ): Promise<string | null> => {
      const text = rawText.trim();
      if (!text && attachments.length === 0) return null;

      const sessionId = activeChatSession.id;
      const userMessage: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: text || (attachments.length > 0 ? 'حلل هذه الملفات المرفقة.' : ''),
        createdAt: new Date().toISOString(),
        attachments: attachments.length > 0 ? attachments : undefined,
      };

      const prevHistory = activeChatSession.messages.map((m) => ({
        role: m.role,
        text: m.content,
      }));

      setChatSessions((prev) =>
        prev.map((s) => {
          if (s.id !== sessionId) return s;
          const updatedTitle =
            s.messages.length === 0 && text ? text.slice(0, 42) : s.title;
          return {
            ...s,
            title: updatedTitle,
            isTemporary: isTemporaryChat || s.isTemporary,
            updatedAt: new Date().toISOString(),
            messages: [...s.messages, userMessage],
          };
        })
      );

      return executeChatTurn(sessionId, prevHistory, userMessage.content, attachments, options);
    },
    [activeChatSession, executeChatTurn, isTemporaryChat]
  );

  // Edit user message and resend from that turn
  const handleEditAndResend = useCallback(
    async (messageId: string, newText: string) => {
      const idx = activeChatSession.messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return;
      const original = activeChatSession.messages[idx];
      const kept = activeChatSession.messages.slice(0, idx);
      const updatedUserMsg: ChatMessage = {
        ...original,
        content: newText,
        createdAt: new Date().toISOString(),
      };
      setChatSessions((prev) =>
        prev.map((s) =>
          s.id === activeChatSession.id
            ? { ...s, updatedAt: new Date().toISOString(), messages: [...kept, updatedUserMsg] }
            : s
        )
      );
      const history = kept.map((m) => ({ role: m.role, text: m.content }));
      await executeChatTurn(
        activeChatSession.id,
        history,
        newText,
        original.attachments || []
      );
    },
    [activeChatSession, executeChatTurn]
  );

  // Regenerate assistant message from preceding user prompt
  const handleRegenerateMessage = useCallback(
    async (assistantMessageId: string) => {
      const idx = activeChatSession.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;
      let userIdx = idx - 1;
      while (userIdx >= 0 && activeChatSession.messages[userIdx].role !== 'user') {
        userIdx--;
      }
      if (userIdx < 0) return;
      const targetUser = activeChatSession.messages[userIdx];
      const kept = activeChatSession.messages.slice(0, userIdx + 1);
      setChatSessions((prev) =>
        prev.map((s) =>
          s.id === activeChatSession.id
            ? { ...s, updatedAt: new Date().toISOString(), messages: kept }
            : s
        )
      );
      const history = kept.slice(0, userIdx).map((m) => ({ role: m.role, text: m.content }));
      await executeChatTurn(
        activeChatSession.id,
        history,
        targetUser.content,
        targetUser.attachments || []
      );
    },
    [activeChatSession, executeChatTurn]
  );

  const handleMessageFeedback = useCallback(
    (messageId: string, feedback: 'up' | 'down' | null) => {
      setChatSessions((prev) =>
        prev.map((s) =>
          s.id === activeChatSession.id
            ? {
                ...s,
                messages: s.messages.map((m) => (m.id === messageId ? { ...m, feedback } : m)),
              }
            : s
        )
      );
    },
    [activeChatSession.id]
  );

  const voiceAssistant = useVoiceAssistant({
    voiceProvider: project.voiceProvider,
    defaultVoice: project.defaultVoice,
    elevenLabsVoiceId: project.elevenLabsVoiceId,
    onDictationResult: (spoken) => {
      setComposerText((prev) => (prev ? `${prev} ${spoken}` : spoken));
    },
    onLiveVoiceTurn: (spoken) => handleSendChatMessage(spoken, [], {}),
  });

  const handleNewChat = useCallback(() => {
    const fresh = createEmptyChatSession(isTemporaryChat ? 'محادثة مؤقتة' : 'محادثة جديدة');
    fresh.isTemporary = isTemporaryChat;
    setChatSessions((prev) => [fresh, ...prev]);
    setActiveChatId(fresh.id);
    setChatError(null);
    setMobileProductionTab(null);
    if (layoutMode === 'mobile') {
      setWorkspaceView('chat');
      setMobileTab('chat');
    } else {
      setWorkspaceView('chat');
    }
  }, [isTemporaryChat, layoutMode]);

  const handleDeleteChatSession = useCallback(
    (id: string) => {
      setChatSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (next.length === 0) {
          const fresh = createEmptyChatSession('محادثة جديدة');
          setActiveChatId(fresh.id);
          return [fresh];
        }
        if (activeChatId === id) {
          setActiveChatId(next[0].id);
        }
        return next;
      });
    },
    [activeChatId]
  );

  const handleTogglePinSession = useCallback((id: string) => {
    setChatSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isPinned: !s.isPinned } : s))
    );
  }, []);

  const handleRenameSession = useCallback((id: string, title: string) => {
    setChatSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title } : s))
    );
  }, []);

  const handleToggleTemporaryChat = useCallback(() => {
    setIsTemporaryChat((prev) => {
      const next = !prev;
      if (activeChatSession.messages.length === 0) {
        setChatSessions((list) =>
          list.map((s) =>
            s.id === activeChatSession.id
              ? {
                  ...s,
                  isTemporary: next,
                  title: next ? 'محادثة مؤقتة' : 'محادثة جديدة',
                }
              : s
          )
        );
      }
      return next;
    });
  }, [activeChatSession.id, activeChatSession.messages.length]);


  const handleClearTemporaryChats = useCallback(() => {
    setChatSessions((prev) => {
      const kept = prev.filter((s) => !s.isTemporary);
      if (kept.length === 0) {
        const fresh = createEmptyChatSession('محادثة جديدة');
        setActiveChatId(fresh.id);
        return [fresh];
      }
      if (!kept.some((s) => s.id === activeChatId)) {
        setActiveChatId(kept[0].id);
      }
      return kept;
    });
  }, [activeChatId]);

  const handleClearCachedAssets = useCallback(() => {
    setGeneratedImages([]);
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(LEGACY_CHAT_SESSIONS_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Use generated AI image directly as a video scene
  const handleUseGeneratedImageAsScene = useCallback(
    (img: GeneratedImageItem) => {
      const newScene: Scene = {
        ...createBlankScene(project.scenes.length),
        headline: img.prompt.slice(0, 46),
        subline: 'تم التوليد بالذكاء الاصطناعي عبر AFH AI',
        narration: img.prompt.slice(0, 140),
        customImageDataUrl: img.dataUrl,
        imageRevealMode: 'outline-then-color',
        layout: 'text-top-icon-bottom',
      };
      setProject((prev) => ({
        ...prev,
        scenes: [...prev.scenes, newScene],
      }));
      setActiveSceneId(newScene.id);
      setGeneratedImages((prev) =>
        prev.map((item) =>
          item.id === img.id ? { ...item, status: 'saved', projectId: activeCloudProjectId } : item
        )
      );
      openProductionView();
    },
    [activeCloudProjectId, openProductionView, project.scenes.length]
  );

  const handleSaveImageToProject = useCallback(
    (img: GeneratedImageItem) => {
      if (project.scenes.length === 0) {
        handleUseGeneratedImageAsScene(img);
        return;
      }
      const targetId = activeScene?.id || project.scenes[0].id;
      handleUpdateScene(targetId, {
        customImageDataUrl: img.dataUrl,
        imageRevealMode: 'outline-then-color',
      });
      setGeneratedImages((prev) =>
        prev.map((item) =>
          item.id === img.id ? { ...item, status: 'saved', projectId: activeCloudProjectId } : item
        )
      );
    },
    [
      activeCloudProjectId,
      activeScene?.id,
      handleUpdateScene,
      handleUseGeneratedImageAsScene,
      project.scenes,
    ]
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
        const data = await safeParseJsonResponse<{
          label?: string;
          strokes?: CustomStroke[];
          error?: string;
        }>(res);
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
      const data = await safeParseJsonResponse<{
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      }>(res);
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
    if (project.scenes.length === 0) {
      setAudioError('أضف مشهداً واحداً على الأقل قبل توليد التعليق الصوتي.');
      return;
    }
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

  const sceneListProps = {
    layoutMode,
    scenes: project.scenes,
    activeSceneId: activeScene?.id ?? '',
    brandTitle: project.brand.bottomTitle,
    subjectMode: project.subjectMode || 'general',
    onChangeSubjectMode: (subjectMode: SubjectMode) =>
      setProject((prev) => ({ ...prev, subjectMode })),
    onOpenStoryboard: () => setIsStoryboardOpen(true),
    onOpenTemplates: () => setIsTemplatesOpen(true),
    onOpenCloudProjects: () => setIsCloudProjectsOpen(true),
    onSelectScene: handleSelectScene,
    onAddScene: handleAddScene,
    onDuplicateScene: handleDuplicateScene,
    onDeleteScene: handleDeleteScene,
    onMoveScene: handleMoveScene,
    onReorderScenes: handleReorderScenes,
    onGenerateStoryboard: async (
      topic: string,
      sceneCount: number,
      language: 'ar' | 'en',
      mode: 'topic' | 'script',
      videoType: AIVideoCategory,
      subjectMode: SubjectMode
    ) => {
      await handleGenerateStoryboard(topic, sceneCount, language, mode, videoType, subjectMode);
    },
    isGeneratingScenes,
    aiError,
  };

  const canvasStageProps = {
    layoutMode,
    project,
    currentTimeSec,
    isPlaying,
    isMuted,
    onTimeChange: (t: number) => {
      setIsPlaying(false);
      setCurrentTimeSec(t);
    },
    onTogglePlay: handleTogglePlay,
    onRestart: handleRestart,
    onToggleMute: () => setIsMuted((m) => !m),
    onSelectSceneById: setActiveSceneId,
    activeSceneId: activeScene?.id ?? '',
    onAddScene: handleAddScene,
    onOpenTemplates: () => setIsTemplatesOpen(true),
  };

  const inspectorProps = {
    layoutMode,
    scene: activeScene,
    brand: project.brand,
    brandProfiles,
    voiceProvider: project.voiceProvider,
    defaultVoice: project.defaultVoice,
    elevenLabsVoiceId: project.elevenLabsVoiceId,
    elevenLabsVoices,
    elevenLabsConfigured,
    musicTrackId: project.musicTrackId || 'none',
    musicVolume: project.musicVolume ?? 0.22,
    customMusicDataUrl: project.customMusicDataUrl,
    customMusicName: project.customMusicName,
    onUpdateProject: (patch: Partial<ProjectState>) => setProject((p) => ({ ...p, ...patch })),
    onUpdateScene: handleUpdateScene,
    onUpdateBrand: handleUpdateBrand,
    onAddScene: handleAddScene,
    onSaveBrandProfile: handleSaveBrandProfile,
    onApplyBrandProfile: handleApplyBrandProfile,
    onDeleteBrandProfile: handleDeleteBrandProfile,
    onChangeVoiceProvider: (provider: VoiceProvider) =>
      setProject((p) => ({ ...p, voiceProvider: provider })),
    onChangeVoice: (voice: VoiceName) => setProject((p) => ({ ...p, defaultVoice: voice })),
    onChangeElevenLabsVoice: (voiceId: string) =>
      setProject((p) => ({ ...p, elevenLabsVoiceId: voiceId })),
    onRefreshElevenLabsVoices: refreshElevenLabsVoices,
    onGenerateSceneAudio: handleGenerateSceneAudio,
    onGenerateAllAudio: handleGenerateAllAudio,
    onGenerateSceneSketch: handleGenerateSceneSketch,
    generatingAudioSceneId,
    isBatchGeneratingAudio,
    isGeneratingSketch,
    sketchError,
    audioError,
  };

  const chatWorkspaceProps = {
    layoutMode,
    sessions: chatSessions,
    activeSession: activeChatSession,
    onSelectSession: setActiveChatId,
    onNewChat: handleNewChat,
    onDeleteSession: handleDeleteChatSession,
    onTogglePinSession: handleTogglePinSession,
    onRenameSession: handleRenameSession,
    onSendMessage: async (
      txt: string,
      atts: ChatAttachment[],
      opts?: { forceVideo?: boolean; webSearch?: boolean; codeAssist?: boolean }
    ) => {
      await handleSendChatMessage(txt, atts, opts);
    },
    onStopGeneration: handleStopGeneration,
    onEditAndResend: handleEditAndResend,
    onRegenerateMessage: handleRegenerateMessage,
    onMessageFeedback: handleMessageFeedback,
    isSending: isChatSending,
    chatError,
    sceneCount: project.scenes.length,
    webSearchEnabled,
    onToggleWebSearch: () => setWebSearchEnabled((v) => !v),
    codeAssistEnabled,
    onToggleCodeAssist: () => setCodeAssistEnabled((v) => !v),
    isTemporaryChat,
    onToggleTemporaryChat: handleToggleTemporaryChat,
    onOpenImagesWorkspace: openImagesWorkspace,
    onOpenProductionView: openProductionView,
    onOpenStoryboard: () => setIsStoryboardOpen(true),
    onOpenTemplates: () => setIsTemplatesOpen(true),
    onOpenCloudProjects: () => setIsCloudProjectsOpen(true),
    onOpenExport: () => {
      setIsPlaying(false);
      setIsExportOpen(true);
    },
    onOpenHelp: () => setIsHelpOpen(true),
    onResetProject: handleResetProject,
    composerText,
    onChangeComposerText: setComposerText,
    isDictating: voiceAssistant.isDictating,
    isTranscribing: voiceAssistant.isTranscribing,
    micLevel: voiceAssistant.micLevel,
    onToggleDictation: voiceAssistant.toggleDictation,
    liveState: voiceAssistant.liveState,
    isLiveMuted: voiceAssistant.isLiveMuted,
    liveTranscript: voiceAssistant.liveTranscript,
    voiceError: voiceAssistant.voiceError,
    speakingMessageId: voiceAssistant.speakingMessageId,
    onStartLiveVoice: voiceAssistant.startLiveVoice,
    onStopLiveVoice: voiceAssistant.stopLiveVoice,
    onInterruptLiveVoice: voiceAssistant.interruptAndReplyNow,
    onToggleLiveMute: voiceAssistant.toggleLiveMute,
    onSpeakMessage: voiceAssistant.speakMessage,
    brandLogoDataUrl: settings.brandLogoDataUrl,
    isMobileDrawerOpen,
    onCloseMobileDrawer: () => setIsMobileDrawerOpen(false),
  };

  const imageWorkspaceNode = (
    <ImageGeneratorWorkspace
      images={generatedImages}
      initialPrompt={imagesInitialPrompt}
      onAddImages={(items) => setGeneratedImages((prev) => [...items, ...prev])}
      onDeleteImage={(id) =>
        setGeneratedImages((prev) => prev.filter((item) => item.id !== id))
      }
      onUseAsVideoScene={handleUseGeneratedImageAsScene}
      onSaveToProject={handleSaveImageToProject}
    />
  );

  const topBarNode = (
    <TopBar
      layoutMode={layoutMode}
      workspaceView={workspaceView}
      onChangeWorkspaceView={setWorkspaceView}
      onNewChat={handleNewChat}
      models={models}
      selectedModel={selectedModel}
      onChangeModel={setSelectedModel}
      theme={settings.theme}
      onToggleTheme={handleToggleTheme}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }
      onClearNotifications={() => setNotifications([])}
      user={cloudAuth.user}
      onSignIn={cloudAuth.signInWithGoogle}
      onSignOut={cloudAuth.signOutUser}
      onOpenSettings={() => setIsSettingsOpen(true)}
      onOpenExport={() => {
        setIsPlaying(false);
        setIsExportOpen(true);
      }}
      onOpenCloudProjects={() => setIsCloudProjectsOpen(true)}
      onOpenMobileDrawer={() => setIsMobileDrawerOpen(true)}
      brandLogoDataUrl={settings.brandLogoDataUrl}
      sceneCount={project.scenes.length}
    />
  );

  return (
    <div
      data-layout-mode={layoutMode}
      data-density={settings.density}
      className={`${
        layoutMode === 'mobile' ? 'h-[100dvh]' : 'h-screen'
      } flex ${
        layoutMode === 'desktop' ? 'flex-row' : 'flex-col'
      } bg-[#E2E4F0] dark:bg-[#0B1120] text-[#2D3748] dark:text-slate-100 overflow-hidden`}
    >
      {layoutMode === 'desktop' && (
        <DesktopNavySidebar
          workspaceView={workspaceView}
          onChangeWorkspaceView={setWorkspaceView}
          sessions={chatSessions}
          activeSessionId={activeChatId}
          onSelectSession={(id) => {
            setActiveChatId(id);
            setWorkspaceView('chat');
          }}
          onNewChat={handleNewChat}
          onDeleteSession={handleDeleteChatSession}
          onTogglePinSession={handleTogglePinSession}
          onRenameSession={handleRenameSession}
          sceneCount={project.scenes.length}
          onOpenStoryboard={() => setIsStoryboardOpen(true)}
          onOpenCloudProjects={() => setIsCloudProjectsOpen(true)}
          onOpenExport={() => {
            setIsPlaying(false);
            setIsExportOpen(true);
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
          brandLogoDataUrl={settings.brandLogoDataUrl}
        />
      )}

      {layoutMode === 'desktop' ? (
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {topBarNode}
          <main className="flex-1 flex flex-row min-h-0 overflow-hidden">
            {workspaceView === 'chat' ? (
              <AIChatWorkspace {...chatWorkspaceProps} />
            ) : workspaceView === 'images' ? (
              imageWorkspaceNode
            ) : (
              <>
                <SceneListPanel {...sceneListProps} />
                <CanvasStage {...canvasStageProps} />
                <InspectorPanel {...inspectorProps} />
              </>
            )}
          </main>
        </div>
      ) : (
        topBarNode
      )}

      {layoutMode === 'mobile' && (
        <>
          <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {mobileProductionTab !== null ? (
              <>
                <div className="px-3 py-2 bg-white dark:bg-[#0F1B2E] border-b border-[#CBD5E1] dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileProductionTab(null)}
                    className="px-2.5 py-1 rounded-lg bg-[#EDF2F7] dark:bg-slate-800 text-[#2A3890] dark:text-[#00BFB2] text-xs font-bold cursor-pointer"
                  >
                    → عودة للمحادثة
                  </button>
                  <div className="flex items-center gap-1 p-0.5 bg-[#EDF2F7] dark:bg-slate-800 rounded-lg">
                    {(
                      [
                        { id: 'scenes', label: 'المشاهد' },
                        { id: 'brand', label: 'الهوية' },
                        { id: 'voice', label: 'الصوت' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setMobileProductionTab(t.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                          mobileProductionTab === t.id
                            ? 'bg-white dark:bg-slate-900 text-[#2A3890] dark:text-[#00BFB2] shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                <CanvasStage {...canvasStageProps} />
                <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-3 pb-24 space-y-3">
                  {mobileProductionTab === 'scenes' && (
                    <>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#E2E8F0] dark:bg-slate-800 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setMobileShowDesignEditor(false)}
                          className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                            !mobileShowDesignEditor
                              ? 'bg-white dark:bg-slate-900 text-[#2A3890] dark:text-[#00BFB2] shadow-xs'
                              : 'text-[#2D3748]/80 dark:text-slate-300'
                          }`}
                        >
                          المشاهد ({project.scenes.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setMobileShowDesignEditor(true)}
                          className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                            mobileShowDesignEditor
                              ? 'bg-white dark:bg-slate-900 text-[#2A3890] dark:text-[#00BFB2] shadow-xs'
                              : 'text-[#2D3748]/80 dark:text-slate-300'
                          }`}
                        >
                          تصميم المشهد
                        </button>
                      </div>
                      {mobileShowDesignEditor ? (
                        <InspectorPanel {...inspectorProps} activeTabOverride="scene" hideTabBar />
                      ) : (
                        <SceneListPanel {...sceneListProps} />
                      )}
                    </>
                  )}
                  {mobileProductionTab === 'brand' && (
                    <InspectorPanel {...inspectorProps} activeTabOverride="brand" hideTabBar />
                  )}
                  {mobileProductionTab === 'voice' && (
                    <InspectorPanel {...inspectorProps} activeTabOverride="voice" hideTabBar />
                  )}
                </div>
              </>
            ) : mobileTab === 'chat' ? (
              <AIChatWorkspace {...chatWorkspaceProps} />
            ) : mobileTab === 'images' ? (
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden pb-16">
                {imageWorkspaceNode}
              </div>
            ) : mobileTab === 'projects' ? (
              <CloudProjectsModal
                isOpen={true}
                inlineMode={true}
                onClose={() => setMobileTab('chat')}
                user={cloudAuth.user}
                isAuthLoading={cloudAuth.isAuthLoading}
                isSigningIn={cloudAuth.isSigningIn}
                authError={cloudAuth.authError}
                onSignIn={cloudAuth.signInWithGoogle}
                onSignOut={cloudAuth.signOutUser}
                getIdToken={cloudAuth.getIdToken}
                currentProject={project}
                activeCloudProjectId={activeCloudProjectId}
                onChangeProjectTitle={(title) =>
                  setProject((prev) => ({ ...prev, title }))
                }
                onLoadCloudProject={handleLoadCloudProject}
                onSetActiveCloudProjectId={setActiveCloudProjectId}
                onCreateNewProject={handleResetProject}
                onNotify={pushNotification}
              />
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 pb-24">
                <MobileMorePanel
                  sceneCount={project.scenes.length}
                  totalDurationSec={totalDurationSec}
                  aspectRatio={project.brand.aspectRatio}
                  customWidth={project.brand.customWidth}
                  customHeight={project.brand.customHeight}
                  onOpenProductionView={() => setMobileProductionTab('scenes')}
                  onOpenTemplates={() => setIsTemplatesOpen(true)}
                  onOpenStoryboard={() => setIsStoryboardOpen(true)}
                  onOpenExport={() => {
                    setIsPlaying(false);
                    setIsExportOpen(true);
                  }}
                  onOpenReference={() => setIsReferenceOpen(true)}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                  onOpenHelp={() => setIsHelpOpen(true)}
                  onResetProject={handleResetProject}
                />
              </div>
            )}
          </main>
          <MobileBottomNav
            activeTab={mobileTab}
            onChangeTab={(tab) => {
              setMobileProductionTab(null);
              setWorkspaceView('chat');
              setMobileTab(tab);
            }}
          />
        </>
      )}

      {layoutMode === 'tablet' && (
        <main className="flex-1 flex flex-row min-h-0 overflow-hidden">
          {workspaceView === 'chat' ? (
            <AIChatWorkspace {...chatWorkspaceProps} />
          ) : workspaceView === 'images' ? (
            imageWorkspaceNode
          ) : (
            <>
              <CanvasStage {...canvasStageProps} />
              <TabletWorkspaceDrawer
                activeTab={tabletTab}
                onChangeTab={setTabletTab}
                sceneCount={project.scenes.length}
                onOpenReference={() => setIsReferenceOpen(true)}
                onResetProject={handleResetProject}
              >
                {tabletTab === 'scenes' ? (
                  <SceneListPanel {...sceneListProps} />
                ) : (
                  <InspectorPanel {...inspectorProps} activeTabOverride={tabletTab} hideTabBar />
                )}
              </TabletWorkspaceDrawer>
            </>
          )}
        </main>
      )}

      <StoryboardModal
        isOpen={isStoryboardOpen}
        onClose={() => setIsStoryboardOpen(false)}
        project={project}
        activeSceneId={activeScene?.id ?? ''}
        onSelectScene={handleSelectScene}
        onUpdateScene={handleUpdateScene}
        onDuplicateScene={handleDuplicateScene}
        onDeleteScene={handleDeleteScene}
        onReorderScenes={handleReorderScenes}
      />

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
        defaultFps={settings.defaultFps}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        models={models}
        isCloudSignedIn={Boolean(cloudAuth.user)}
        onClearTemporaryChats={handleClearTemporaryChats}
        onClearCachedAssets={handleClearCachedAssets}
      />

      <HelpSupportModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />

      <CloudProjectsModal
        isOpen={isCloudProjectsOpen}
        onClose={() => setIsCloudProjectsOpen(false)}
        user={cloudAuth.user}
        isAuthLoading={cloudAuth.isAuthLoading}
        isSigningIn={cloudAuth.isSigningIn}
        authError={cloudAuth.authError}
        onSignIn={cloudAuth.signInWithGoogle}
        onSignOut={cloudAuth.signOutUser}
        getIdToken={cloudAuth.getIdToken}
        currentProject={project}
        activeCloudProjectId={activeCloudProjectId}
        onChangeProjectTitle={(title) =>
          setProject((prev) => ({ ...prev, title }))
        }
        onLoadCloudProject={handleLoadCloudProject}
        onSetActiveCloudProjectId={setActiveCloudProjectId}
        onCreateNewProject={handleResetProject}
        onNotify={pushNotification}
      />
    </div>
  );
}
