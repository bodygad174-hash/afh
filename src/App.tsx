import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar, type WorkspaceView } from './components/TopBar';
import { DesktopNavySidebar } from './components/DesktopNavySidebar';
import { HomePage } from './components/HomePage';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { AIChatWorkspace } from './components/AIChatWorkspace';
import { ImageGeneratorWorkspace } from './components/ImageGeneratorWorkspace';
import { SceneListPanel } from './components/SceneListPanel';
import { CanvasStage } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { AutomatedLessonStudio } from './components/AutomatedLessonStudio';
import { ReferenceModal, TemplatesModal } from './components/StudioModals';
import { ExportModal } from './components/ExportModal';
import { CloudProjectsModal } from './components/CloudProjectsModal';
import { StoryboardModal } from './components/StoryboardModal';
import { SettingsModal } from './components/SettingsModal';
import { HelpSupportModal } from './components/HelpSupportModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { ProjectsMemoryModal } from './components/ProjectsMemoryModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileMorePanel } from './components/MobileMorePanel';
import { TabletWorkspaceDrawer } from './components/TabletWorkspaceDrawer';
import { useCloudAuth } from './hooks/useCloudAuth';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useViewportLayout } from './hooks/useViewportLayout';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import {
  createEmptyChatSession,
  detectVideoGenerationIntent,
  stripChatBinaryDataForStorage,
} from './utils/chatHelpers';
import { checkModelSwitchCompatibility } from './utils/modelRegistry';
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
  REFERENCE_INTRO_PROJECT,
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
  AIProjectRecord,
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
  SavedPromptRecord,
  Scene,
  SubjectMode,
  ToolConfigRecord,
  TransitionType,
  UserFileRecord,
  UserMemoryRecord,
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

  // AI Models, Tools, Prompts, Projects & Memory
  const [models, setModels] = useState<AIModelInfo[]>([]);
  const [tools, setTools] = useState<ToolConfigRecord[]>([]);
  const [prompts, setPrompts] = useState<SavedPromptRecord[]>([]);
  const [aiProjects, setAiProjects] = useState<AIProjectRecord[]>([]);
  const [activeAIProjectId, setActiveAIProjectId] = useState<string | null>(null);
  const [memories, setMemories] = useState<UserMemoryRecord[]>([]);
  const [userFiles, setUserFiles] = useState<UserFileRecord[]>([]);
  const [activeProjectFiles, setActiveProjectFiles] = useState<UserFileRecord[]>([]);
  const [imageCapability, setImageCapability] = useState<{
    available: boolean;
    reason: 'paid_key_required' | 'unconfigured' | null;
  }>({ available: true, reason: null });
  const [selectedModel, setSelectedModel] = useState<string>(settings.defaultModel);
  const [modelSwitchNotice, setModelSwitchNotice] = useState<string | null>(null);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageItem[]>([]);
  const [imagesInitialPrompt, setImagesInitialPrompt] = useState<string | undefined>(undefined);

  // Active workspace view ('home' | 'chat' | 'images' | 'production' | 'admin')
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>(settings.defaultWorkspace);
  const [productionMode, setProductionMode] = useState<'auto-lesson' | 'manual'>('auto-lesson');

  // Workspace notifications feed
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([
    {
      id: 'notif-welcome',
      title: 'مرحباً بك في منصة AFH AI',
      message: 'كل الذكاء الاصطناعي في مكان واحد: 7 نماذج متخصصة، إنشاء صور، وإنتاج فيديو.',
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
  const [loopPlayback, setLoopPlayback] = useState<boolean>(false);

  // ElevenLabs status & voices
  const [elevenLabsConfigured, setElevenLabsConfigured] = useState(false);
  const [elevenLabsVoices, setElevenLabsVoices] = useState<ElevenLabsVoiceOption[]>(
    CURATED_ELEVENLABS_VOICES
  );

  // Modals & Brand Profiles
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isCloudProjectsOpen, setIsCloudProjectsOpen] = useState(false);
  const [isProjectsMemoryOpen, setIsProjectsMemoryOpen] = useState(false);
  const [isStoryboardOpen, setIsStoryboardOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [shortcutsEnabled, setShortcutsEnabled] = useState(true);
  const [shortcutToast, setShortcutToast] = useState<{ label: string; keys: string[] } | null>(null);
  const shortcutToastTimerRef = useRef<number | null>(null);
  const [activeCloudProjectId, setActiveCloudProjectId] = useState<number | null>(null);
  const [brandProfiles, setBrandProfiles] = useState<BrandProfile[]>(() => loadBrandProfiles());

  const layoutMode = useViewportLayout();
  const [mobileTab, setMobileTab] = useState<MobileTab>('chat');
  const [mobileProductionTab, setMobileProductionTab] = useState<'auto-lesson' | 'scenes' | 'brand' | 'voice' | null>(null);
  const [mobileShowDesignEditor, setMobileShowDesignEditor] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [tabletTab, setTabletTab] = useState<TabletDrawerTab>('scenes');

  const cloudAuth = useCloudAuth();
  const isAdmin = Boolean(cloudAuth.accountSummary?.isAdmin);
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
    if (settings.theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleOsThemeChange = () => applyThemeToDocument(settings);
    mediaQuery.addEventListener('change', handleOsThemeChange);
    return () => mediaQuery.removeEventListener('change', handleOsThemeChange);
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

  const handleToggleLanguage = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      language: prev.language === 'ar' ? 'en' : 'ar',
    }));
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

  const refreshModels = useCallback(async () => {
    try {
      const res = await fetch('/api/models');
      if (!res.ok) return;
      const data = await safeParseJsonResponse<{
        models?: AIModelInfo[];
        defaultModel?: string;
        capabilitiesConfigured?: {
          image?: boolean;
          imageUnavailableReason?: 'paid_key_required' | 'unconfigured' | null;
        };
      }>(res);
      if (data?.capabilitiesConfigured) {
        setImageCapability({
          available: Boolean(data.capabilitiesConfigured.image),
          reason: data.capabilitiesConfigured.imageUnavailableReason ?? null,
        });
      }
      if (!data?.models) return;
      setModels(data.models);
      setSelectedModel((curr) => {
        if (data.models!.some((m) => m.id === curr)) return curr;
        return data.defaultModel || data.models!.find((m) => m.isDefault)?.id || data.models![0]?.id || 'afh-flash';
      });
    } catch {
      // ignore network errors on startup
    }
  }, []);

  const refreshToolsAndPrompts = useCallback(async () => {
    try {
      const token = cloudAuth.user ? await cloudAuth.getIdToken() : null;
      const [toolsRes, promptsRes] = await Promise.all([
        fetch('/api/tools'),
        fetch('/api/prompts', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }),
      ]);
      if (toolsRes.ok) {
        const toolsData = await safeParseJsonResponse<{ tools?: ToolConfigRecord[] }>(toolsRes);
        if (Array.isArray(toolsData.tools)) {
          setTools(toolsData.tools);
        }
      }
      if (promptsRes.ok) {
        const promptsData = await safeParseJsonResponse<{ prompts?: SavedPromptRecord[] }>(promptsRes);
        if (Array.isArray(promptsData.prompts)) {
          setPrompts(promptsData.prompts);
        }
      }
    } catch {
      // ignore transient network errors on startup
    }
  }, [cloudAuth.getIdToken, cloudAuth.user]);

  useEffect(() => {
    refreshModels();
  }, [refreshModels]);

  useEffect(() => {
    void refreshToolsAndPrompts();
  }, [refreshToolsAndPrompts]);

  // Hydrate per-user AI Projects, Persistent Memories & Knowledge Files when signed in
  useEffect(() => {
    const uid = cloudAuth.user?.uid;
    if (!uid) {
      setAiProjects([]);
      setMemories([]);
      setUserFiles([]);
      setActiveProjectFiles([]);
      setActiveAIProjectId(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = await cloudAuth.getIdToken();
        if (!token || cancelled) return;
        const [projRes, memRes, filesRes] = await Promise.all([
          fetch('/api/ai-projects', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/memories', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/files', { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        if (projRes.ok && !cancelled) {
          const data = await safeParseJsonResponse<{ projects?: AIProjectRecord[] }>(projRes);
          if (Array.isArray(data.projects)) setAiProjects(data.projects);
        }
        if (memRes.ok && !cancelled) {
          const data = await safeParseJsonResponse<{ memories?: UserMemoryRecord[] }>(memRes);
          if (Array.isArray(data.memories)) setMemories(data.memories);
        }
        if (filesRes.ok && !cancelled) {
          const data = await safeParseJsonResponse<{ files?: UserFileRecord[] }>(filesRes);
          if (Array.isArray(data.files)) setUserFiles(data.files);
        }
      } catch {
        // ignore transient errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cloudAuth.getIdToken, cloudAuth.user?.uid]);

  // Hydrate files attached to the currently active AI Project
  useEffect(() => {
    const uid = cloudAuth.user?.uid;
    if (!uid || !activeAIProjectId) {
      setActiveProjectFiles([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = await cloudAuth.getIdToken();
        if (!token || cancelled) return;
        const res = await fetch(`/api/ai-projects/${encodeURIComponent(activeAIProjectId)}/files`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && !cancelled) {
          const data = await safeParseJsonResponse<{ files?: UserFileRecord[] }>(res);
          if (Array.isArray(data.files)) setActiveProjectFiles(data.files);
        }
      } catch {
        // ignore transient errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeAIProjectId, cloudAuth.getIdToken, cloudAuth.user?.uid]);

  const activeAIProject = useMemo(
    () => aiProjects.find((p) => p.id === activeAIProjectId) ?? null,
    [aiProjects, activeAIProjectId]
  );

  const handleChangeModel = useCallback(
    (nextModelId: string) => {
      const fromModel = models.find((m) => m.id === selectedModel);
      const toModel = models.find((m) => m.id === nextModelId);
      const compat = checkModelSwitchCompatibility(fromModel, toModel, []);
      if (compat.hasWarning) {
        setModelSwitchNotice(settings.language === 'en' ? compat.warningEn : compat.warningAr);
      } else {
        setModelSwitchNotice(null);
      }
      setSelectedModel(nextModelId);
      setChatSessions((prev) =>
        prev.map((s) => (s.id === activeChatId ? { ...s, modelId: nextModelId } : s))
      );
    },
    [activeChatId, models, selectedModel, settings.language]
  );

  const handleStartFromHome = useCallback(
    (modelId?: string) => {
      if (modelId) {
        handleChangeModel(modelId);
      }
      setMobileProductionTab(null);
      setMobileTab('chat');
      setWorkspaceView('chat');
    },
    [handleChangeModel]
  );

  const syncConversationToCloud = useCallback(
    async (session: ChatSession) => {
      if (!cloudAuth.user || session.isTemporary || session.messages.length === 0) return;
      try {
        const token = await cloudAuth.getIdToken();
        if (!token) return;
        const cleanSession = stripChatBinaryDataForStorage([session])[0];
        if (!cleanSession) return;
        await fetch(`/api/conversations/${encodeURIComponent(session.id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ session: cleanSession }),
        });
      } catch {
        // ignore transient background cloud sync errors
      }
    },
    [cloudAuth]
  );

  // Hydrate user cloud conversations when authenticated
  useEffect(() => {
    if (!cloudAuth.user?.uid) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await cloudAuth.getIdToken();
        if (!token || cancelled) return;
        const res = await fetch('/api/conversations', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await safeParseJsonResponse<{ conversations?: ChatSession[] }>(res);
        if (!Array.isArray(data.conversations) || data.conversations.length === 0 || cancelled) {
          return;
        }
        setChatSessions((prev) => {
          const map = new Map<string, ChatSession>();
          for (const localSess of prev) {
            if (localSess.messages.length > 0 || localSess.isTemporary) {
              map.set(localSess.id, localSess);
            }
          }
          for (const cloudSess of data.conversations!) {
            const existing = map.get(cloudSess.id);
            if (
              !existing ||
              new Date(cloudSess.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()
            ) {
              map.set(cloudSess.id, cloudSess);
            }
          }
          const merged = Array.from(map.values()).sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
          return merged.length > 0 ? merged : prev;
        });
      } catch {
        // ignore background cloud sync fetch errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cloudAuth.getIdToken, cloudAuth.user?.uid]);

  const settingsHydratedUidRef = useRef<string | null>(null);
  const skipNextCloudSettingsSyncRef = useRef(false);

  // Hydrate persistent user_settings from PostgreSQL on sign-in
  useEffect(() => {
    const uid = cloudAuth.user?.uid;
    if (!uid) {
      settingsHydratedUidRef.current = null;
      return;
    }
    if (settingsHydratedUidRef.current === uid) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await cloudAuth.getIdToken();
        if (!token || cancelled) return;
        const res = await fetch('/api/user/settings', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await safeParseJsonResponse<{ settings?: Partial<AppSettings> | null }>(res);
        settingsHydratedUidRef.current = uid;
        if (data.settings && Object.keys(data.settings).length > 0 && !cancelled) {
          skipNextCloudSettingsSyncRef.current = true;
          setSettings((prev) => ({
            ...prev,
            ...data.settings,
          }));
        }
      } catch {
        // ignore transient fetch errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cloudAuth.getIdToken, cloudAuth.user?.uid]);

  // Debounce-persist user_settings to PostgreSQL when signed in
  useEffect(() => {
    const uid = cloudAuth.user?.uid;
    if (!uid || settingsHydratedUidRef.current !== uid) return;
    if (skipNextCloudSettingsSyncRef.current) {
      skipNextCloudSettingsSyncRef.current = false;
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const token = await cloudAuth.getIdToken();
        if (!token) return;
        await fetch('/api/user/settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            settings: {
              language: settings.language,
              theme: settings.theme,
              density: settings.density,
              defaultWorkspace: settings.defaultWorkspace,
              defaultModel: settings.defaultModel,
              accentColor: settings.accentColor,
              streamingEnabled: settings.streamingEnabled,
              enterToSend: settings.enterToSend,
              memoryEnabled: settings.memoryEnabled,
              temporaryChatDefault: settings.temporaryChatDefault,
              preferredVoiceProvider: settings.preferredVoiceProvider,
              preferredGeminiVoice: settings.preferredGeminiVoice,
              playbackSpeed: settings.playbackSpeed,
              showWatermark: settings.showWatermark,
              defaultMusicVolume: settings.defaultMusicVolume,
              sidebarCollapsedDefault: settings.sidebarCollapsedDefault,
              brandPrimaryColor: settings.brandPrimaryColor,
              brandStrongBlue: settings.brandStrongBlue,
              brandNavyColor: settings.brandNavyColor,
              brandTurquoiseColor: settings.brandTurquoiseColor,
              fontPreference: settings.fontPreference,
            },
          }),
        });
      } catch {
        // ignore transient network errors
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [cloudAuth.getIdToken, cloudAuth.user?.uid, settings]);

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
        if (loopPlayback && totalDurationSec > 0) {
          setCurrentTimeSec(0);
          if (entries[0]) setActiveSceneId(entries[0].scene.id);
          rafId = requestAnimationFrame(tick);
          return;
        }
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
  }, [isPlaying, loopPlayback, totalDurationSec, entries, activeSceneId]);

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

  const openProductionView = useCallback((mode: 'auto-lesson' | 'manual' = 'auto-lesson') => {
    if (layoutMode === 'mobile') {
      setWorkspaceView('chat');
      setMobileProductionTab(mode === 'auto-lesson' ? 'auto-lesson' : 'scenes');
    } else {
      setProductionMode(mode);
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
      openProductionView('manual');
    },
    [openProductionView]
  );

  const handleLoadDemoAndPlay = useCallback(() => {
    const demoTransitions: TransitionType[] = ['fade', 'slide-left', 'zoom-in', 'wipe'];
    const demoScenes = REFERENCE_INTRO_PROJECT.scenes.slice(0, 4).map((sc, idx) => ({
      ...sc,
      transition: demoTransitions[idx % demoTransitions.length],
      transitionDurationSec: 0.55,
      autoDuration: true,
      durationSec: Math.min(3.4, estimateAutoDurationSec(sc)),
    }));
    setProject((prev) => ({
      ...prev,
      title: 'محاكاة فيديو تفاعلية — AFH AI',
      brand: {
        ...prev.brand,
        aspectRatio: '16:9',
        customWidth: 1280,
        customHeight: 720,
        defaultTransition: 'slide-left',
      },
      scenes: demoScenes,
    }));
    if (demoScenes[0]) {
      setActiveSceneId(demoScenes[0].id);
    }
    setCurrentTimeSec(0);
    setIsPlaying(true);
  }, []);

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
      openProductionView('manual');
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

      const enabledMemories =
        settings.memoryEnabled !== false
          ? memories.filter((m) => m.isEnabled).map((m) => `- ${m.content}`)
          : [];
      const contextSections: string[] = [];
      if (activeAIProject?.systemPrompt?.trim()) {
        contextSections.push(
          `Active Project (${activeAIProject.name}):\n${activeAIProject.systemPrompt.trim()}`
        );
      }
      if (activeAIProject && activeProjectFiles.length > 0) {
        let budget = 1800;
        const excerpts: string[] = [];
        for (const f of activeProjectFiles) {
          if (budget <= 0) break;
          if (f.extractedText?.trim()) {
            const snippet = f.extractedText.trim().slice(0, budget);
            excerpts.push(`[File: ${f.name}]\n${snippet}`);
            budget -= snippet.length;
          }
        }
        if (excerpts.length > 0) {
          contextSections.push(`Active Project Knowledge Files:\n${excerpts.join('\n\n')}`);
        }
      }
      if (enabledMemories.length > 0) {
        contextSections.push(`User Preferences & Memory:\n${enabledMemories.slice(0, 12).join('\n')}`);
      }

      const requestPayload = {
        messages: [...priorHistory, { role: 'user', text: effectivePrompt }],
        attachments: attachments.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          dataBase64: a.dataBase64,
        })),
        model: selectedModel,
        webSearch: Boolean(options?.webSearch ?? webSearchEnabled),
        codeAssist: Boolean(options?.codeAssist ?? codeAssistEnabled),
        systemPrompt: contextSections.length > 0 ? contextSections.join('\n\n') : undefined,
        projectSummary: {
          sceneCount: project.scenes.length,
          aspectRatio: project.brand.aspectRatio,
          videoStyle: project.brand.videoStyle || 'whiteboard',
        },
        defaultVideoType: 'general' as AIVideoCategory,
        subjectMode: project.subjectMode || 'general',
      };

      const authToken = cloudAuth.user ? await cloudAuth.getIdToken() : null;
      const reqHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      };

      const finishAndSync = (replyContent: string, extra: Partial<ChatMessage>) => {
        const finalAssistant: ChatMessage = {
          id: assistantMsgId,
          role: 'assistant',
          content: replyContent,
          modelId: selectedModel,
          createdAt: new Date().toISOString(),
          ...extra,
        };
        setChatSessions((prev) =>
          prev.map((s) => {
            if (s.id !== sessionId) return s;
            const exists = s.messages.some((m) => m.id === assistantMsgId);
            const nextMsgs = exists
              ? s.messages.map((m) => (m.id === assistantMsgId ? { ...m, ...finalAssistant } : m))
              : [...s.messages, finalAssistant];
            const updatedSession: ChatSession = {
              ...s,
              modelId: selectedModel,
              updatedAt: new Date().toISOString(),
              messages: nextMsgs,
            };
            void syncConversationToCloud(updatedSession);
            return updatedSession;
          })
        );
        if (cloudAuth.user) {
          void cloudAuth.refreshAccountSummary();
        }
      };

      try {
        if (settings.streamingEnabled) {
          addOrUpdateAssistant({ content: '', modelId: selectedModel });
          const res = await fetch('/api/chat/stream', {
            method: 'POST',
            headers: reqHeaders,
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
                addOrUpdateAssistant({ content: fullText, modelId: selectedModel });
              }
              if (currentEvent === 'done' || evt.type === 'meta') {
                if (!fullText && evt.reply) {
                  fullText = evt.reply;
                  addOrUpdateAssistant({ content: fullText, modelId: selectedModel });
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

          if (!fullText.trim() && !mediaCard) {
            throw new Error(
              settings.language === 'en'
                ? 'No response text was returned by the model. Please retry or switch AFH models.'
                : 'لم يُرجع النموذج أي استجابة نصية. يرجى إعادة المحاولة أو تجربة نموذج AFH آخر.'
            );
          }

          finishAndSync(fullText, {
            factCheck: streamMeta.factCheck,
            groundingUrls: streamMeta.groundingUrls,
            mediaCard,
          });
          return fullText;
        }

        // Standard non-streaming request
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: reqHeaders,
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

        const replyText = (data.reply || '').trim();
        if (!replyText && !mediaCard) {
          throw new Error(
            settings.language === 'en'
              ? 'No response text was returned by the model. Please retry or switch AFH models.'
              : 'لم يُرجع النموذج أي استجابة نصية. يرجى إعادة المحاولة أو تجربة نموذج AFH آخر.'
          );
        }
        finishAndSync(replyText, {
          factCheck: data.factCheck,
          groundingUrls: data.groundingUrls,
          mediaCard,
        });
        return replyText;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          addOrUpdateAssistant({ error: 'تم إيقاف التوليد بناءً على طلبك.', modelId: selectedModel });
          return null;
        }
        const msg = err instanceof Error ? err.message : 'تعذر إرسال الرسالة.';
        setChatError(msg);
        addOrUpdateAssistant({ content: msg, error: msg, modelId: selectedModel });
        return null;
      } finally {
        abortControllerRef.current = null;
        setIsChatSending(false);
      }
    },
    [
      activeAIProject,
      activeProjectFiles,
      cloudAuth,
      codeAssistEnabled,
      handleGenerateStoryboard,
      memories,
      project.brand.aspectRatio,
      project.brand.videoStyle,
      project.scenes.length,
      project.subjectMode,
      selectedModel,
      settings.language,
      settings.memoryEnabled,
      settings.streamingEnabled,
      syncConversationToCloud,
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
        prev.map((s) => {
          if (s.id !== activeChatSession.id) return s;
          const updated: ChatSession = {
            ...s,
            updatedAt: new Date().toISOString(),
            messages: s.messages.map((m) => (m.id === messageId ? { ...m, feedback } : m)),
          };
          void syncConversationToCloud(updated);
          return updated;
        })
      );
    },
    [activeChatSession.id, syncConversationToCloud]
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
      if (cloudAuth.user) {
        void (async () => {
          try {
            const token = await cloudAuth.getIdToken();
            if (!token) return;
            await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
          } catch {
            // ignore cloud delete error
          }
        })();
      }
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
    [activeChatId, cloudAuth]
  );

  const handleTogglePinSession = useCallback(
    (id: string) => {
      setChatSessions((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const updated = { ...s, isPinned: !s.isPinned, updatedAt: new Date().toISOString() };
          void syncConversationToCloud(updated);
          return updated;
        })
      );
    },
    [syncConversationToCloud]
  );

  const handleRenameSession = useCallback(
    (id: string, title: string) => {
      setChatSessions((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const updated = { ...s, title, updatedAt: new Date().toISOString() };
          void syncConversationToCloud(updated);
          return updated;
        })
      );
    },
    [syncConversationToCloud]
  );

  const handleToggleArchiveSession = useCallback(
    (id: string) => {
      setChatSessions((prev) => {
        let nextActiveId = activeChatId;
        let archivingCurrent = false;
        const mapped = prev.map((s) => {
          if (s.id !== id) return s;
          const nextArchived = !s.isArchived;
          if (nextArchived && s.id === activeChatId) {
            archivingCurrent = true;
          }
          const updated = { ...s, isArchived: nextArchived, updatedAt: new Date().toISOString() };
          void syncConversationToCloud(updated);
          return updated;
        });

        if (archivingCurrent) {
          const firstActive = mapped.find((s) => !s.isArchived && s.id !== id);
          if (firstActive) {
            nextActiveId = firstActive.id;
            setActiveChatId(nextActiveId);
          } else {
            const fresh = createEmptyChatSession('محادثة جديدة');
            setActiveChatId(fresh.id);
            return [fresh, ...mapped];
          }
        }
        return mapped;
      });
    },
    [activeChatId, syncConversationToCloud]
  );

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

  const anyBlockingModalOpen =
    isShortcutsOpen ||
    isAuthModalOpen ||
    isReferenceOpen ||
    isTemplatesOpen ||
    isExportOpen ||
    isCloudProjectsOpen ||
    isProjectsMemoryOpen ||
    isStoryboardOpen ||
    isSettingsOpen ||
    isHelpOpen ||
    isMobileDrawerOpen;

  const handleCloseTopModal = useCallback(() => {
    if (isShortcutsOpen) return setIsShortcutsOpen(false);
    if (isAuthModalOpen) return setIsAuthModalOpen(false);
    if (isSettingsOpen) return setIsSettingsOpen(false);
    if (isHelpOpen) return setIsHelpOpen(false);
    if (isProjectsMemoryOpen) return setIsProjectsMemoryOpen(false);
    if (isExportOpen) return setIsExportOpen(false);
    if (isCloudProjectsOpen) return setIsCloudProjectsOpen(false);
    if (isStoryboardOpen) return setIsStoryboardOpen(false);
    if (isTemplatesOpen) return setIsTemplatesOpen(false);
    if (isReferenceOpen) return setIsReferenceOpen(false);
    if (isMobileDrawerOpen) return setIsMobileDrawerOpen(false);
  }, [
    isAuthModalOpen,
    isCloudProjectsOpen,
    isExportOpen,
    isHelpOpen,
    isMobileDrawerOpen,
    isProjectsMemoryOpen,
    isReferenceOpen,
    isSettingsOpen,
    isShortcutsOpen,
    isStoryboardOpen,
    isTemplatesOpen,
  ]);

  useEffect(() => {
    return () => {
      if (shortcutToastTimerRef.current !== null) {
        window.clearTimeout(shortcutToastTimerRef.current);
      }
    };
  }, []);

  useKeyboardShortcuts({
    enabled: shortcutsEnabled,
    isModalOpen: anyBlockingModalOpen,
    isShortcutsOpen,
    actions: {
      'close-modal': handleCloseTopModal,
      'toggle-shortcuts': () => setIsShortcutsOpen((o) => !o),
      'toggle-play': () => {
        if (project.scenes.length === 0) {
          handleLoadDemoAndPlay();
        } else {
          handleTogglePlay();
        }
      },
      'new-chat': handleNewChat,
      'add-scene': () => {
        handleAddScene();
        openProductionView();
      },
      'restart-playback': handleRestart,
      'toggle-mute': () => setIsMuted((m) => !m),
      'nav-home': () => {
        setMobileProductionTab(null);
        setWorkspaceView('home');
      },
      'nav-chat': () => {
        setMobileProductionTab(null);
        if (layoutMode === 'mobile') setMobileTab('chat');
        setWorkspaceView('chat');
      },
      'nav-images': () => openImagesWorkspace(),
      'nav-production': () => openProductionView(),
      'open-projects-memory': () => setIsProjectsMemoryOpen(true),
      'open-settings': () => setIsSettingsOpen(true),
    },
    isActionAvailable: (id) => {
      if (id === 'close-modal') return anyBlockingModalOpen;
      if (id === 'toggle-play') {
        return (
          workspaceView === 'production' ||
          mobileProductionTab !== null ||
          project.scenes.length > 0
        );
      }
      if (id === 'restart-playback' || id === 'toggle-mute') {
        return (
          project.scenes.length > 0 &&
          (workspaceView === 'production' || mobileProductionTab !== null)
        );
      }
      return true;
    },
    onShortcutTriggered: (def) => {
      if (def.id === 'close-modal' || def.id === 'toggle-shortcuts') return;
      const label = settings.language === 'en' ? def.labelEn : def.labelAr;
      setShortcutToast({ label, keys: def.keys });
      if (shortcutToastTimerRef.current !== null) {
        window.clearTimeout(shortcutToastTimerRef.current);
      }
      shortcutToastTimerRef.current = window.setTimeout(() => {
        setShortcutToast(null);
      }, 1700);
    },
  });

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
    language: settings.language,
    project,
    currentTimeSec,
    isPlaying,
    isMuted,
    loopPlayback,
    onTimeChange: (t: number) => {
      setIsPlaying(false);
      setCurrentTimeSec(t);
    },
    onTogglePlay: handleTogglePlay,
    onRestart: handleRestart,
    onToggleMute: () => setIsMuted((m) => !m),
    onToggleLoop: () => setLoopPlayback((v) => !v),
    onUpdateBrand: handleUpdateBrand,
    onChangeTransition: (transition: TransitionType) =>
      setProject((prev) => ({
        ...prev,
        brand: { ...prev.brand, defaultTransition: transition },
        scenes: prev.scenes.map((sc) => ({
          ...sc,
          transition,
          transitionDurationSec: sc.transitionDurationSec ?? 0.5,
        })),
      })),
    onSelectSceneById: setActiveSceneId,
    activeSceneId: activeScene?.id ?? '',
    onAddScene: handleAddScene,
    onOpenTemplates: () => setIsTemplatesOpen(true),
    onLoadDemoAndPlay: handleLoadDemoAndPlay,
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
    language: settings.language,
    models,
    selectedModelId: selectedModel,
    onSelectModel: handleChangeModel,
    modelSwitchNotice,
    onDismissModelSwitchNotice: () => setModelSwitchNotice(null),
    sessions: chatSessions,
    activeSession: activeChatSession,
    onSelectSession: setActiveChatId,
    onNewChat: handleNewChat,
    onDeleteSession: handleDeleteChatSession,
    onTogglePinSession: handleTogglePinSession,
    onToggleArchiveSession: handleToggleArchiveSession,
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
    isMobileDrawerOpen,
    onCloseMobileDrawer: () => setIsMobileDrawerOpen(false),
    enterToSend: settings.enterToSend,
    tools,
    prompts,
    activeAIProject,
    memoryCount: memories.filter((m) => m.isEnabled).length,
    memoryEnabled: settings.memoryEnabled,
    isCloudSignedIn: Boolean(cloudAuth.user),
    onOpenProjectsMemory: () => setIsProjectsMemoryOpen(true),
    onSavePrompt: async (title: string, content: string, category?: string) => {
      const token = await cloudAuth.getIdToken();
      if (!token) return;
      const res = await fetch('/api/prompts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title, content, category, language: settings.language }),
      });
      if (res.ok) {
        const data = await safeParseJsonResponse<{ prompt?: SavedPromptRecord }>(res);
        if (data.prompt) {
          setPrompts((prev) => [data.prompt!, ...prev]);
        }
      }
    },
    onDeletePrompt: async (id: string) => {
      const token = await cloudAuth.getIdToken();
      if (!token) return;
      const res = await fetch(`/api/prompts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPrompts((prev) => prev.filter((p) => p.id !== id));
      }
    },
  };

  const imageWorkspaceNode = (
    <ImageGeneratorWorkspace
      language={settings.language}
      images={generatedImages}
      initialPrompt={imagesInitialPrompt}
      imageAvailable={imageCapability.available}
      imageUnavailableReason={imageCapability.reason}
      onRefreshCapabilities={refreshModels}
      onAddImages={(items) => setGeneratedImages((prev) => [...items, ...prev])}
      onDeleteImage={(id) =>
        setGeneratedImages((prev) => prev.filter((item) => item.id !== id))
      }
      onUseAsVideoScene={handleUseGeneratedImageAsScene}
      onSaveToProject={handleSaveImageToProject}
    />
  );

  const homePageNode = (
    <HomePage
      language={settings.language}
      models={models}
      onStartChatting={handleStartFromHome}
      onNavigateSection={(section) => {
        if (section === 'chat') {
          handleStartFromHome();
        } else if (section === 'images') {
          openImagesWorkspace();
        } else if (section === 'production') {
          openProductionView();
        } else {
          setWorkspaceView(section);
        }
      }}
    />
  );

  const adminDashboardNode = (
    <AdminDashboard
      language={settings.language}
      accountSummary={cloudAuth.accountSummary}
      getIdToken={cloudAuth.getIdToken}
      onOpenAuthModal={() => setIsAuthModalOpen(true)}
      onRefreshPublicModels={refreshModels}
      onRefreshToolsAndPrompts={refreshToolsAndPrompts}
    />
  );

  const automatedLessonNode = (
    <AutomatedLessonStudio
      brandLogoDataUrl={settings.brandLogoDataUrl || project.brand.logoDataUrl}
      onUpdateBrandLogo={(logoDataUrl) => {
        handleUpdateSettings({ brandLogoDataUrl: logoDataUrl });
        if (logoDataUrl) {
          handleUpdateBrand({ logoDataUrl });
        }
      }}
      onOpenInManualEditor={(generatedProject) => {
        setIsPlaying(false);
        setProject(generatedProject);
        if (generatedProject.scenes[0]) {
          setActiveSceneId(generatedProject.scenes[0].id);
          setCurrentTimeSec(1.2);
        }
        setProductionMode('manual');
        if (layoutMode === 'mobile') {
          setMobileProductionTab('scenes');
        }
      }}
      onNotify={pushNotification}
    />
  );

  const productionModeSwitchBar = (
    <div className="px-4 py-2 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#080D19]" role="tablist" aria-label="وضع استوديو الفيديو">
        <button
          type="button"
          role="tab"
          aria-selected={productionMode === 'auto-lesson'}
          onClick={() => setProductionMode('auto-lesson')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
            productionMode === 'auto-lesson'
              ? 'bg-[#1677FF] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-[#080D19] dark:hover:text-white'
          }`}
        >
          استوديو الدروس التلقائي (MP4)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={productionMode === 'manual'}
          onClick={() => setProductionMode('manual')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
            productionMode === 'manual'
              ? 'bg-[#1677FF] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-[#080D19] dark:hover:text-white'
          }`}
        >
          المحرر اليدوي للمشاهد ({project.scenes.length})
        </button>
      </div>
      <span className="text-[11px] font-bold text-[#1677FF] dark:text-[#00E6C7] hidden sm:inline">
        AFH AI · التعلُّم بطريقة مختلفة!
      </span>
    </div>
  );

  const topBarNode = (
    <TopBar
      layoutMode={layoutMode}
      language={settings.language}
      onToggleLanguage={handleToggleLanguage}
      workspaceView={workspaceView}
      onChangeWorkspaceView={(view) => {
        setMobileProductionTab(null);
        setWorkspaceView(view);
      }}
      onNewChat={handleNewChat}
      models={models}
      selectedModel={selectedModel}
      onChangeModel={handleChangeModel}
      theme={settings.theme}
      onToggleTheme={handleToggleTheme}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }
      onClearNotifications={() => setNotifications([])}
      user={cloudAuth.user}
      accountSummary={cloudAuth.accountSummary}
      onOpenAuthModal={() => setIsAuthModalOpen(true)}
      onSignOut={cloudAuth.signOutUser}
      onOpenSettings={() => setIsSettingsOpen(true)}
      onOpenShortcuts={() => setIsShortcutsOpen(true)}
      onOpenExport={() => {
        setIsPlaying(false);
        setIsExportOpen(true);
      }}
      onOpenCloudProjects={() => setIsCloudProjectsOpen(true)}
      onOpenMobileDrawer={() => setIsMobileDrawerOpen(true)}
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
      } bg-[#F5F8FF] dark:bg-[#080D19] text-[#080D19] dark:text-[#F5F8FF] overflow-hidden`}
    >
      {layoutMode === 'desktop' && workspaceView !== 'home' && (
        <DesktopNavySidebar
          language={settings.language}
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
          onToggleArchiveSession={handleToggleArchiveSession}
          onRenameSession={handleRenameSession}
          sceneCount={project.scenes.length}
          isAdmin={isAdmin}
          onOpenStoryboard={() => setIsStoryboardOpen(true)}
          onOpenCloudProjects={() => setIsCloudProjectsOpen(true)}
          onOpenProjectsMemory={() => setIsProjectsMemoryOpen(true)}
          onOpenExport={() => {
            setIsPlaying(false);
            setIsExportOpen(true);
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      )}

      {layoutMode === 'desktop' ? (
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {topBarNode}
          <main className="flex-1 flex flex-row min-h-0 overflow-hidden">
            {workspaceView === 'home' ? (
              homePageNode
            ) : workspaceView === 'admin' ? (
              adminDashboardNode
            ) : workspaceView === 'chat' ? (
              <AIChatWorkspace {...chatWorkspaceProps} />
            ) : workspaceView === 'images' ? (
              imageWorkspaceNode
            ) : (
              <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                {productionModeSwitchBar}
                <div className="flex-1 flex flex-row min-h-0 overflow-hidden">
                  {productionMode === 'auto-lesson' ? (
                    automatedLessonNode
                  ) : (
                    <>
                      <SceneListPanel {...sceneListProps} />
                      <CanvasStage {...canvasStageProps} />
                      <InspectorPanel {...inspectorProps} />
                    </>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      ) : (
        topBarNode
      )}

      {layoutMode === 'mobile' && (
        <>
          <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {workspaceView === 'home' ? (
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden pb-16">
                {homePageNode}
              </div>
            ) : workspaceView === 'admin' ? (
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden pb-16">
                {adminDashboardNode}
              </div>
            ) : mobileProductionTab !== null || workspaceView === 'production' ? (
              (() => {
                const activeMobProdTab = mobileProductionTab ?? 'auto-lesson';
                return (
              <>
                <div className="px-3 py-2 bg-white dark:bg-[#080D19] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileProductionTab(null);
                      setWorkspaceView('chat');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#101A30] text-[#1677FF] dark:text-[#00D5FF] text-xs font-bold cursor-pointer"
                  >
                    {settings.language === 'en' ? '← Back to Chat' : '→ عودة للمحادثة'}
                  </button>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#101A30] rounded-lg">
                    {(
                      [
                        { id: 'auto-lesson', label: 'الدرس التلقائي' },
                        { id: 'scenes', label: settings.language === 'en' ? 'Scenes' : 'المشاهد' },
                        { id: 'brand', label: settings.language === 'en' ? 'Brand' : 'الهوية' },
                        { id: 'voice', label: settings.language === 'en' ? 'Voice' : 'الصوت' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setMobileProductionTab(t.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                          activeMobProdTab === t.id
                            ? 'bg-white dark:bg-[#080D19] text-[#1677FF] dark:text-[#00D5FF] shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                {activeMobProdTab === 'auto-lesson' ? (
                  <div className="flex-1 flex flex-col min-h-0 overflow-hidden pb-20">
                    {automatedLessonNode}
                  </div>
                ) : (
                  <>
                    <CanvasStage {...canvasStageProps} />
                    <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-3 pb-24 space-y-3">
                      {activeMobProdTab === 'scenes' && (
                        <>
                          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200 dark:bg-[#101A30] rounded-xl">
                            <button
                              type="button"
                              onClick={() => setMobileShowDesignEditor(false)}
                              className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                                !mobileShowDesignEditor
                                  ? 'bg-white dark:bg-[#080D19] text-[#1677FF] dark:text-[#00D5FF] shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {settings.language === 'en'
                                ? `Scenes (${project.scenes.length})`
                                : `المشاهد (${project.scenes.length})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => setMobileShowDesignEditor(true)}
                              className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                                mobileShowDesignEditor
                                  ? 'bg-white dark:bg-[#080D19] text-[#1677FF] dark:text-[#00D5FF] shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {settings.language === 'en' ? 'Scene Design' : 'تصميم المشهد'}
                            </button>
                          </div>
                          {mobileShowDesignEditor ? (
                            <InspectorPanel {...inspectorProps} activeTabOverride="scene" hideTabBar />
                          ) : (
                            <SceneListPanel {...sceneListProps} />
                          )}
                        </>
                      )}
                      {activeMobProdTab === 'brand' && (
                        <InspectorPanel {...inspectorProps} activeTabOverride="brand" hideTabBar />
                      )}
                      {activeMobProdTab === 'voice' && (
                        <InspectorPanel {...inspectorProps} activeTabOverride="voice" hideTabBar />
                      )}
                    </div>
                  </>
                )}
              </>
                );
              })()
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
                  language={settings.language}
                  isAdmin={isAdmin}
                  sceneCount={project.scenes.length}
                  totalDurationSec={totalDurationSec}
                  aspectRatio={project.brand.aspectRatio}
                  customWidth={project.brand.customWidth}
                  customHeight={project.brand.customHeight}
                  onOpenHome={() => setWorkspaceView('home')}
                  onOpenAdmin={() => setWorkspaceView('admin')}
                  onOpenAuthModal={() => setIsAuthModalOpen(true)}
                  onOpenProjectsMemory={() => setIsProjectsMemoryOpen(true)}
                  onOpenProductionView={() => setMobileProductionTab('auto-lesson')}
                  onOpenTemplates={() => setIsTemplatesOpen(true)}
                  onOpenStoryboard={() => setIsStoryboardOpen(true)}
                  onOpenExport={() => {
                    setIsPlaying(false);
                    setIsExportOpen(true);
                  }}
                  onOpenReference={() => setIsReferenceOpen(true)}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                  onOpenShortcuts={() => setIsShortcutsOpen(true)}
                  onOpenHelp={() => setIsHelpOpen(true)}
                  onResetProject={handleResetProject}
                />
              </div>
            )}
          </main>
          <MobileBottomNav
            language={settings.language}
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
          {workspaceView === 'home' ? (
            homePageNode
          ) : workspaceView === 'admin' ? (
            adminDashboardNode
          ) : workspaceView === 'chat' ? (
            <AIChatWorkspace {...chatWorkspaceProps} />
          ) : workspaceView === 'images' ? (
            imageWorkspaceNode
          ) : (
            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              {productionModeSwitchBar}
              <div className="flex-1 flex flex-row min-h-0 overflow-hidden">
                {productionMode === 'auto-lesson' ? (
                  automatedLessonNode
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
              </div>
            </div>
          )}
        </main>
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        language={settings.language}
        user={cloudAuth.user}
        accountSummary={cloudAuth.accountSummary}
        isSigningIn={cloudAuth.isSigningIn}
        authError={cloudAuth.authError}
        onClearAuthError={cloudAuth.clearAuthError}
        onSignInWithGoogle={cloudAuth.signInWithGoogle}
        onSignInWithEmail={cloudAuth.signInWithEmail}
        onRegisterWithEmail={cloudAuth.registerWithEmail}
        onSendPasswordReset={cloudAuth.sendPasswordReset}
        onUpdateDisplayName={cloudAuth.updateUserDisplayName}
        onSignOut={cloudAuth.signOutUser}
        onDeleteAccount={cloudAuth.deleteUserAccount}
        onOpenAdminDashboard={() => setWorkspaceView('admin')}
      />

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
        isAdmin={isAdmin}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onClearTemporaryChats={handleClearTemporaryChats}
        onClearCachedAssets={handleClearCachedAssets}
      />

      <HelpSupportModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        language={settings.language}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
        language={settings.language}
        shortcutsEnabled={shortcutsEnabled}
        onToggleShortcutsEnabled={setShortcutsEnabled}
      />

      {shortcutToast && (
        <div
          data-testid="shortcut-feedback-toast"
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#101A30]/95 shadow-lg flex items-center gap-2.5 text-xs font-bold text-[#080D19] dark:text-[#F5F8FF]"
        >
          <span>{shortcutToast.label}</span>
          <span dir="ltr" className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#080D19] border border-slate-300 dark:border-slate-600 text-[11px] font-mono-tabular text-[#1677FF] dark:text-[#00D5FF]">
            {shortcutToast.keys.join(' + ')}
          </span>
        </div>
      )}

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

      <ProjectsMemoryModal
        isOpen={isProjectsMemoryOpen}
        onClose={() => setIsProjectsMemoryOpen(false)}
        language={settings.language}
        user={cloudAuth.user}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        models={models}
        aiProjects={aiProjects}
        activeAIProjectId={activeAIProjectId}
        onSelectAIProject={(id) => {
          setActiveAIProjectId(id);
          const selected = aiProjects.find((p) => p.id === id);
          if (selected?.defaultModelId) {
            handleChangeModel(selected.defaultModelId);
          }
        }}
        onCreateAIProject={async (input) => {
          const token = await cloudAuth.getIdToken();
          if (!token) throw new Error('يرجى تسجيل الدخول أولاً.');
          const res = await fetch('/api/ai-projects', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(input),
          });
          const data = await safeParseJsonResponse<{ project?: AIProjectRecord; error?: string }>(res);
          if (!res.ok || !data.project) throw new Error(data.error || 'تعذر إنشاء المشروع.');
          setAiProjects((prev) => [data.project!, ...prev]);
          setActiveAIProjectId(data.project.id);
        }}
        onUpdateAIProject={async (id, patch) => {
          const token = await cloudAuth.getIdToken();
          if (!token) return;
          const res = await fetch(`/api/ai-projects/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(patch),
          });
          const data = await safeParseJsonResponse<{ project?: AIProjectRecord; error?: string }>(res);
          if (!res.ok || !data.project) throw new Error(data.error || 'تعذر تحديث المشروع.');
          setAiProjects((prev) => prev.map((p) => (p.id === id ? data.project! : p)));
        }}
        onDeleteAIProject={async (id) => {
          const token = await cloudAuth.getIdToken();
          if (!token) return;
          const res = await fetch(`/api/ai-projects/${encodeURIComponent(id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            setAiProjects((prev) => prev.filter((p) => p.id !== id));
            if (activeAIProjectId === id) setActiveAIProjectId(null);
          }
        }}
        memories={memories}
        memoryEnabled={settings.memoryEnabled}
        onToggleGlobalMemory={(enabled) => handleUpdateSettings({ memoryEnabled: enabled })}
        onCreateMemory={async (content, category) => {
          const token = await cloudAuth.getIdToken();
          if (!token) throw new Error('يرجى تسجيل الدخول أولاً.');
          const res = await fetch('/api/memories', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ content, category }),
          });
          const data = await safeParseJsonResponse<{ memory?: UserMemoryRecord; error?: string }>(res);
          if (!res.ok || !data.memory) throw new Error(data.error || 'تعذر حفظ الذاكرة.');
          setMemories((prev) => [data.memory!, ...prev]);
        }}
        onToggleMemoryItem={async (id, isEnabled) => {
          const token = await cloudAuth.getIdToken();
          if (!token) return;
          const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ isEnabled }),
          });
          const data = await safeParseJsonResponse<{ memory?: UserMemoryRecord }>(res);
          if (res.ok && data.memory) {
            setMemories((prev) => prev.map((m) => (m.id === id ? data.memory! : m)));
          }
        }}
        onDeleteMemoryItem={async (id) => {
          const token = await cloudAuth.getIdToken();
          if (!token) return;
          const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            setMemories((prev) => prev.filter((m) => m.id !== id));
          }
        }}
        userFiles={userFiles}
        activeProjectFiles={activeProjectFiles}
        onUploadKnowledgeFile={async (input) => {
          const token = await cloudAuth.getIdToken();
          if (!token) throw new Error('يرجى تسجيل الدخول أولاً.');
          const res = await fetch('/api/files', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(input),
          });
          const data = await safeParseJsonResponse<{ file?: UserFileRecord; error?: string }>(res);
          if (!res.ok || !data.file) throw new Error(data.error || 'تعذر رفع الملف.');
          setUserFiles((prev) => [data.file!, ...prev]);
          if (activeAIProjectId) {
            const attachRes = await fetch(
              `/api/ai-projects/${encodeURIComponent(activeAIProjectId)}/files`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ fileId: data.file.id }),
              }
            );
            if (attachRes.ok) {
              const attachData = await safeParseJsonResponse<{ files?: UserFileRecord[] }>(attachRes);
              if (Array.isArray(attachData.files)) setActiveProjectFiles(attachData.files);
            }
          }
        }}
        onDeleteKnowledgeFile={async (fileId) => {
          const token = await cloudAuth.getIdToken();
          if (!token) return;
          const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            setUserFiles((prev) => prev.filter((f) => f.id !== fileId));
            setActiveProjectFiles((prev) => prev.filter((f) => f.id !== fileId));
          }
        }}
        onAttachFileToProject={async (projectId, fileId) => {
          const token = await cloudAuth.getIdToken();
          if (!token) throw new Error('يرجى تسجيل الدخول أولاً.');
          const res = await fetch(`/api/ai-projects/${encodeURIComponent(projectId)}/files`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ fileId }),
          });
          const data = await safeParseJsonResponse<{ files?: UserFileRecord[]; error?: string }>(res);
          if (!res.ok || !data.files) throw new Error(data.error || 'تعذر ربط الملف.');
          if (projectId === activeAIProjectId) {
            setActiveProjectFiles(data.files);
          }
        }}
        onDetachFileFromProject={async (projectId, fileId) => {
          const token = await cloudAuth.getIdToken();
          if (!token) return;
          const res = await fetch(
            `/api/ai-projects/${encodeURIComponent(projectId)}/files/${encodeURIComponent(fileId)}`,
            {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          if (res.ok && projectId === activeAIProjectId) {
            setActiveProjectFiles((prev) => prev.filter((f) => f.id !== fileId));
          }
        }}
      />
    </div>
  );
}
