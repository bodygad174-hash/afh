import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  AudioLines,
  Bookmark,
  Brain,
  Check,
  Clapperboard,
  Clock,
  Code2,
  Copy,
  Download,
  Edit3,
  FileSearch,
  Film,
  FolderKanban,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  PhoneOff,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import type { LiveVoiceState } from '../hooks/useVoiceAssistant';
import { TRANSLATIONS, type UILanguage } from '../i18n/translations';
import type {
  AIModelInfo,
  AIProjectRecord,
  ChatAttachment,
  ChatSession,
  SavedPromptRecord,
  ToolConfigRecord,
} from '../types/studio';
import { groupChatSessionsByDate, type ChatHistoryFilter } from '../utils/chatHelpers';
import type { LayoutMode } from '../utils/layoutMode';
import {
  checkAttachmentCompatibility,
  DEFAULT_PUBLIC_MODELS,
  findCompatibleModelForAttachments,
  inferAttachmentMimeType,
} from '../utils/modelRegistry';
import { AFHLogo, AFHModelBadgeIcon } from './AFHLogo';
import { MarkdownMessage } from './MarkdownMessage';

interface AIChatWorkspaceProps {
  layoutMode: LayoutMode;
  language: UILanguage;
  models: AIModelInfo[];
  selectedModelId: string;
  onSelectModel?: (modelId: string) => void;
  modelSwitchNotice?: string | null;
  onDismissModelSwitchNotice?: () => void;
  sessions: ChatSession[];
  activeSession: ChatSession;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onTogglePinSession: (id: string) => void;
  onToggleArchiveSession?: (id: string) => void;
  onRenameSession: (id: string, title: string) => void;
  onSendMessage: (
    text: string,
    attachments: ChatAttachment[],
    options?: { forceVideo?: boolean; webSearch?: boolean; codeAssist?: boolean }
  ) => Promise<void>;
  onStopGeneration: () => void;
  onEditAndResend: (messageId: string, newText: string) => Promise<void>;
  onRegenerateMessage: (assistantMessageId: string) => Promise<void>;
  onMessageFeedback: (messageId: string, feedback: 'up' | 'down' | null) => void;
  isSending: boolean;
  chatError: string | null;
  sceneCount: number;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  codeAssistEnabled: boolean;
  onToggleCodeAssist: () => void;
  isTemporaryChat: boolean;
  onToggleTemporaryChat: () => void;
  onOpenImagesWorkspace: (prefillPrompt?: string) => void;
  onOpenProductionView: () => void;
  onOpenStoryboard: () => void;
  onOpenTemplates: () => void;
  onOpenCloudProjects: () => void;
  onOpenExport: () => void;
  onOpenHelp: () => void;
  onResetProject: () => void;
  composerText: string;
  onChangeComposerText: (val: string) => void;
  isDictating: boolean;
  isTranscribing?: boolean;
  micLevel?: number;
  onToggleDictation: () => void;
  liveState: LiveVoiceState;
  isLiveMuted: boolean;
  liveTranscript: string;
  voiceError: string | null;
  speakingMessageId: string | null;
  onStartLiveVoice: () => void;
  onStopLiveVoice: () => void;
  onInterruptLiveVoice: () => void;
  onToggleLiveMute: () => void;
  onSpeakMessage: (messageId: string, text: string) => void;
  isMobileDrawerOpen?: boolean;
  onCloseMobileDrawer?: () => void;
  enterToSend?: boolean;
  tools?: ToolConfigRecord[];
  prompts?: SavedPromptRecord[];
  activeAIProject?: AIProjectRecord | null;
  memoryCount?: number;
  memoryEnabled?: boolean;
  isCloudSignedIn?: boolean;
  onOpenProjectsMemory?: () => void;
  onSavePrompt?: (title: string, content: string, category?: string) => Promise<void>;
  onDeletePrompt?: (id: string) => Promise<void>;
}

interface QuickShortcut {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  accentColor: string;
  onSelect: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatMessageTime(iso: string, language: UILanguage): string {
  try {
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export const AIChatWorkspace: React.FC<AIChatWorkspaceProps> = ({
  layoutMode,
  language,
  models,
  selectedModelId,
  onSelectModel,
  modelSwitchNotice,
  onDismissModelSwitchNotice,
  sessions,
  activeSession,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onTogglePinSession,
  onToggleArchiveSession,
  onRenameSession,
  onSendMessage,
  onStopGeneration,
  onEditAndResend,
  onRegenerateMessage,
  onMessageFeedback,
  isSending,
  chatError,
  sceneCount,
  webSearchEnabled,
  onToggleWebSearch,
  codeAssistEnabled,
  onToggleCodeAssist,
  isTemporaryChat,
  onToggleTemporaryChat,
  onOpenImagesWorkspace,
  onOpenProductionView,
  onOpenStoryboard,
  onOpenTemplates,
  onOpenCloudProjects,
  onOpenExport,
  onOpenHelp,
  onResetProject,
  composerText,
  onChangeComposerText,
  isDictating,
  isTranscribing = false,
  micLevel = 0,
  onToggleDictation,
  liveState,
  isLiveMuted,
  liveTranscript,
  voiceError,
  speakingMessageId,
  onStartLiveVoice,
  onStopLiveVoice,
  onInterruptLiveVoice,
  onToggleLiveMute,
  onSpeakMessage,
  isMobileDrawerOpen = false,
  onCloseMobileDrawer,
  enterToSend = true,
  tools = [],
  prompts = [],
  activeAIProject = null,
  memoryCount = 0,
  memoryEnabled = true,
  isCloudSignedIn = false,
  onOpenProjectsMemory,
  onSavePrompt,
  onDeletePrompt,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerFilter, setDrawerFilter] = useState<ChatHistoryFilter>('active');
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [fileAlert, setFileAlert] = useState<string | null>(null);
  const [suggestedModelId, setSuggestedModelId] = useState<string | null>(null);
  const [autoSwitchNotice, setAutoSwitchNotice] = useState<string | null>(null);
  const [forceVideoMode, setForceVideoMode] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showPromptsMenu, setShowPromptsMenu] = useState(false);
  const [promptTitleDraft, setPromptTitleDraft] = useState('');
  const [isSavingPrompt, setIsSavingPrompt] = useState(false);

  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const isAr = language === 'ar';
  const copy = TRANSLATIONS[language];
  const catalog = models.length > 0 ? models : DEFAULT_PUBLIC_MODELS;
  const activeModel = catalog.find((m) => m.id === selectedModelId) || catalog[0];
  const imageToolConfig = tools.find((t) => t.id === 'image-studio');
  const imageToolUnavailable = imageToolConfig?.status === 'unavailable';
  const liveVoiceToolConfig = tools.find((t) => t.id === 'live-voice-realtime');

  useEffect(() => {
    if (activeSession.messages.length === 0 && !isSending) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.messages.length, isSending]);

  const groupedDrawerSessions = useMemo(
    () =>
      groupChatSessionsByDate(sessions, {
        filter: drawerFilter,
        searchQuery,
        language,
      }),
    [sessions, drawerFilter, searchQuery, language]
  );

  const archivedCount = useMemo(
    () => sessions.filter((s) => Boolean(s.isArchived)).length,
    [sessions]
  );

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setFileAlert(null);
    setSuggestedModelId(null);
    setAutoSwitchNotice(null);

    const loaded: ChatAttachment[] = [];
    let skippedBig = 0;

    for (const file of files.slice(0, 5)) {
      if (file.size > 10 * 1024 * 1024) {
        skippedBig++;
        continue;
      }
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = typeof reader.result === 'string' ? reader.result : '';
          const idx = raw.indexOf(',');
          resolve(idx >= 0 ? raw.slice(idx + 1) : '');
        };
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      loaded.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: inferAttachmentMimeType(file.name, file.type),
        sizeBytes: file.size,
        dataBase64: base64 || undefined,
        status: base64 ? 'ready' : 'error',
      });
    }

    if (skippedBig > 0) {
      setFileAlert(
        isAr
          ? `تم استبعاد ${skippedBig} ملف لأن الحجم الأقصى المسموح هو 10 ميجابايت.`
          : `Skipped ${skippedBig} file(s) exceeding the 10 MB size limit.`
      );
    }

    if (loaded.length === 0) {
      e.target.value = '';
      return;
    }

    const nextAttachments = [...attachments, ...loaded].slice(0, 5);
    const compatibility = checkAttachmentCompatibility(activeModel, nextAttachments);

    if (!compatibility.compatible) {
      const compatibleModel = findCompatibleModelForAttachments(catalog, nextAttachments);
      if (compatibleModel && onSelectModel) {
        setAttachments(nextAttachments);
        onSelectModel(compatibleModel.id);
        setAutoSwitchNotice(
          isAr
            ? `تم التبديل تلقائياً إلى ${compatibleModel.name} لدعم الملفات المرفقة.`
            : `Switched automatically to ${compatibleModel.name} to support your attached file(s).`
        );
        e.target.value = '';
        return;
      }
      setFileAlert(isAr ? compatibility.reasonAr : compatibility.reasonEn);
      setSuggestedModelId(compatibleModel?.id ?? null);
      e.target.value = '';
      return;
    }

    setAttachments(nextAttachments);
    e.target.value = '';
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!composerText.trim() && attachments.length === 0) || isSending) return;

    const compatibility = checkAttachmentCompatibility(activeModel, attachments);
    if (!compatibility.compatible) {
      const compatibleModel = findCompatibleModelForAttachments(catalog, attachments);
      setSuggestedModelId(compatibleModel?.id ?? null);
      setFileAlert(isAr ? compatibility.reasonAr : compatibility.reasonEn);
      return;
    }

    const textToSend = composerText.trim();
    const filesToSend = [...attachments];
    const videoFlag = forceVideoMode;
    onChangeComposerText('');
    setAttachments([]);
    setForceVideoMode(false);
    setShowToolsMenu(false);
    setFileAlert(null);
    setSuggestedModelId(null);
    setAutoSwitchNotice(null);
    await onSendMessage(textToSend, filesToSend, {
      forceVideo: videoFlag,
      webSearch: webSearchEnabled,
      codeAssist: codeAssistEnabled,
    });
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportMarkdown = () => {
    if (activeSession.messages.length === 0) return;
    const title = (activeSession.title || 'AFH AI Chat').trim();
    const lines: string[] = [
      `# ${title}`,
      '',
      `- Exported from **AFH AI**`,
      `- Date: ${new Date().toISOString()}`,
      activeAIProject ? `- Active Project: ${activeAIProject.name}` : '',
      '',
      '---',
      '',
    ].filter((line) => line !== '');

    for (const msg of activeSession.messages) {
      const speaker = msg.role === 'user' ? 'User' : `AFH AI (${msg.modelId || activeModel.name})`;
      lines.push(`## ${speaker}`);
      lines.push('');
      if (msg.attachments && msg.attachments.length > 0) {
        lines.push(`*Attachments: ${msg.attachments.map((a) => a.name).join(', ')}*`);
        lines.push('');
      }
      lines.push(msg.content || '');
      lines.push('');
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSlug = title.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'afh-chat';
    a.href = url;
    a.download = `${safeSlug}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const heroShortcuts: QuickShortcut[] = [
    {
      icon: ImageIcon,
      title: isAr ? 'إنشاء صورة' : 'Generate Image',
      subtitle: isAr
        ? 'تصميم صور احترافية بأبعاد وأنماط متعددة'
        : 'Create high-resolution images with custom aspect ratios',
      accentColor: '#00D5FF',
      onSelect: () => onOpenImagesWorkspace(),
    },
    {
      icon: Film,
      title: isAr ? 'إنشاء فيديو' : 'Produce Video',
      subtitle: isAr
        ? 'توليد مشاهد متصلة وتعليق صوتي متزامن'
        : 'Build multi-scene video storyboards with synced voiceover',
      accentColor: '#875BFF',
      onSelect: () => {
        setForceVideoMode(true);
        onSendMessage(
          isAr
            ? 'أنشئ فيديو احترافي من 5 مشاهد يعرّف بمنصة ذكاء اصطناعي متكاملة لإنتاج المحتوى وتحليل البيانات.'
            : 'Create a 5-scene professional explainer video introducing an all-in-one AI workspace.',
          [],
          { forceVideo: true }
        );
      },
    },
    {
      icon: Code2,
      title: isAr ? 'هندسة برمجيات' : 'Code Architecture',
      subtitle: isAr
        ? 'كتابة أكواد نظيفة وحل المشكلات البرمجية'
        : 'Write production code, debug issues, and review architecture',
      accentColor: '#00E6C7',
      onSelect: () =>
        onSendMessage(
          isAr
            ? 'اكتب مثالاً عملياً منظماً لبناء REST API آمن باستخدام TypeScript مع معالجة الأخطاء.'
            : 'Write a clean, production-grade TypeScript REST endpoint with input validation and error handling.',
          [],
          { codeAssist: true }
        ),
    },
    {
      icon: LayoutList,
      title: isAr ? 'مخطط المشاهد' : 'Scene Storyboard',
      subtitle: isAr
        ? 'تنظيم اللقطات والجمل المتزامنة قبل التصدير'
        : 'Arrange storyboard frames and narration timing before export',
      accentColor: '#1677FF',
      onSelect: () => onOpenStoryboard(),
    },
  ];

  const desktopQuickTools = [
    {
      label: isAr ? 'إنشاء صورة' : 'Image Studio',
      hint: imageToolUnavailable
        ? isAr
          ? 'غير متاح حالياً (حصة مجانية 0)'
          : 'Unavailable on Free Tier (0 quota)'
        : isAr
          ? 'توليد صور احترافية'
          : 'Custom AI artwork',
      icon: ImageIcon,
      color: imageToolUnavailable ? '#94A3B8' : '#00D5FF',
      onClick: () => onOpenImagesWorkspace(),
    },
    {
      label: isAr ? 'إنتاج فيديو' : 'Video Studio',
      hint: isAr ? `${sceneCount} مشاهد حالياً` : `${sceneCount} active scenes`,
      icon: Clapperboard,
      color: '#875BFF',
      onClick: onOpenProductionView,
    },
    {
      label: isAr ? 'مخطط مشاهد' : 'Storyboard',
      hint: isAr ? 'ترتيب ومزامنة اللقطات' : 'Sync timing & frames',
      icon: LayoutList,
      color: '#1677FF',
      onClick: onOpenStoryboard,
    },
    {
      label: isAr ? 'تحليل ملف' : 'Inspect File',
      hint: isAr ? 'PDF أو صورة أو كود' : 'PDF, image, or source code',
      icon: FileSearch,
      color: '#00E6C7',
      onClick: () => fileInputRef.current?.click(),
    },
    ...(onOpenProjectsMemory
      ? [
          {
            label: isAr ? 'المشاريع الذكية والذاكرة' : 'AI Projects & Memory',
            hint: activeAIProject
              ? activeAIProject.name
              : isAr
                ? `${memoryCount} عناصر محفوظة`
                : `${memoryCount} saved memories`,
            icon: Brain,
            color: '#00E6C7',
            onClick: onOpenProjectsMemory,
          },
        ]
      : []),
    {
      label: isAr ? 'مشاريع الفيديو السحابية' : 'Video Cloud Saves',
      hint: isAr ? 'حفظ واستعادة الفيديوهات' : 'Sync & manage saves',
      icon: FolderKanban,
      color: '#1677FF',
      onClick: onOpenCloudProjects,
    },
  ];

  return (
    <div
      data-testid="afh-ai-chat-workspace"
      className="flex-1 flex min-h-0 overflow-hidden bg-[#F5F8FF] dark:bg-[#080D19] relative"
    >
      {/* Mobile/Tablet Slide-over Sessions Drawer */}
      {layoutMode !== 'desktop' && isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-[#080D19]/65 backdrop-blur-xs flex">
          <div className="w-[285px] max-w-[85vw] h-full shadow-2xl border-e border-slate-800 bg-[#080D19] text-[#F5F8FF] flex flex-col">
            <div className="p-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <AFHLogo
                variant="horizontal"
                size="sm"
                tone="dark"
                subtitle={isAr ? 'سجل المحادثات' : 'Chat History'}
              />
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label={isAr ? 'إغلاق القائمة' : 'Close Drawer'}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-[#101A30] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-800 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onCloseMobileDrawer?.();
                }}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1677FF] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#00D5FF]" />
                <span>{copy.chat.newChat}</span>
              </button>
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#101A30] border border-slate-800">
                {(
                  [
                    { id: 'active', label: isAr ? 'الكل' : 'All' },
                    { id: 'pinned', label: isAr ? 'المثبتة' : 'Pinned' },
                    {
                      id: 'archived',
                      label: isAr
                        ? archivedCount > 0
                          ? `الأرشيف (${archivedCount})`
                          : 'الأرشيف'
                        : archivedCount > 0
                          ? `Archive (${archivedCount})`
                          : 'Archive',
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDrawerFilter(tab.id)}
                    className={`py-1 px-1.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer truncate ${
                      drawerFilter === tab.id
                        ? 'bg-[#1677FF] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.chat.searchPlaceholder}
                  aria-label={copy.chat.searchPlaceholder}
                  className="w-full rounded-lg border border-slate-800 bg-[#101A30] ps-8 pe-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-[#00D5FF] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
              {groupedDrawerSessions.map((group) => (
                <div key={group.key} className="space-y-1">
                  <p className="px-2 text-[10px] font-bold text-slate-400">{group.label}</p>
                  {group.sessions.map((session) => {
                    const isActive = session.id === activeSession.id;
                    const isRenaming = renamingSessionId === session.id;
                    const isConfirming = confirmDeleteId === session.id;
                    return (
                      <div
                        key={session.id}
                        className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs ${
                          isActive
                            ? 'bg-[#1677FF]/25 text-white font-bold border border-[#00D5FF]/40'
                            : 'text-slate-200 hover:bg-[#101A30]'
                        }`}
                      >
                        {isRenaming ? (
                          <div className="flex-1 flex items-center gap-1 min-w-0">
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              autoFocus
                              className="flex-1 min-w-0 rounded bg-[#080D19] border border-[#00D5FF] px-1.5 py-0.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onRenameSession(session.id, renameDraft.trim() || session.title);
                                setRenamingSessionId(null);
                              }}
                              className="p-1 text-[#00E6C7] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectSession(session.id);
                                onCloseMobileDrawer?.();
                              }}
                              className="flex-1 text-start truncate cursor-pointer"
                            >
                              {session.title || copy.chat.newChat}
                            </button>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onTogglePinSession(session.id)}
                                aria-label={isAr ? 'تثبيت' : 'Pin'}
                                className="p-1 text-slate-300 cursor-pointer"
                              >
                                {session.isPinned ? (
                                  <PinOff className="w-3 h-3 text-[#00E6C7]" />
                                ) : (
                                  <Pin className="w-3 h-3" />
                                )}
                              </button>
                              {onToggleArchiveSession && (
                                <button
                                  type="button"
                                  onClick={() => onToggleArchiveSession(session.id)}
                                  aria-label={
                                    session.isArchived
                                      ? isAr
                                        ? 'استعادة'
                                        : 'Unarchive'
                                      : isAr
                                        ? 'أرشفة'
                                        : 'Archive'
                                  }
                                  className="p-1 text-slate-300 cursor-pointer"
                                >
                                  {session.isArchived ? (
                                    <ArchiveRestore className="w-3 h-3 text-[#00E6C7]" />
                                  ) : (
                                    <Archive className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingSessionId(session.id);
                                  setRenameDraft(session.title || '');
                                }}
                                aria-label={isAr ? 'إعادة تسمية' : 'Rename'}
                                className="p-1 text-slate-300 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                              {isConfirming ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSession(session.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[10px]"
                                >
                                  {isAr ? 'حذف' : 'Delete'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(session.id)}
                                  aria-label={isAr ? 'حذف' : 'Delete'}
                                  className="p-1 text-slate-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
              {groupedDrawerSessions.length === 0 && (
                <p className="text-center text-[11px] text-slate-400 py-4">
                  {copy.chat.noHistoryMatch}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label={isAr ? 'إغلاق القائمة الجانبية' : 'Close Sidebar'}
            onClick={onCloseMobileDrawer}
            className="flex-1"
          />
        </div>
      )}

      {/* Central Conversation Stream */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Live Voice Status Banner */}
        {liveState !== 'idle' && (
          <div
            role="status"
            className="mx-3 sm:mx-6 mt-3 rounded-xl border border-[#00D5FF]/30 bg-[#101A30] text-[#F5F8FF] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm shrink-0"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  liveState === 'thinking' ? 'bg-[#875BFF]' : 'bg-[#00E6C7]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold flex items-center gap-2">
                  <span>
                    {liveState === 'listening'
                      ? isAr
                        ? 'تحدث لايف: أستمع إليك الآن...'
                        : 'Live Voice: Listening...'
                      : liveState === 'thinking'
                        ? isAr
                          ? 'AFH AI يفكر في الرد...'
                          : 'AFH AI is thinking...'
                        : isAr
                          ? 'AFH AI يتحدث الآن...'
                          : 'AFH AI is speaking...'}
                  </span>
                  {liveState === 'listening' && (
                    <span aria-hidden="true" className="inline-flex items-center gap-0.5 h-3">
                      {[0.2, 0.45, 0.7, 0.45].map((threshold, idx) => (
                        <span
                          key={idx}
                          className="w-1 rounded-full bg-[#00D5FF] transition-all duration-100"
                          style={{
                            height: `${Math.max(
                              25,
                              Math.min(100, Math.round((micLevel > threshold ? micLevel : 0.25) * 100))
                            )}%`,
                          }}
                        />
                      ))}
                    </span>
                  )}
                </p>
                {liveTranscript && (
                  <p className="text-[11px] text-slate-300 truncate">{liveTranscript}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onInterruptLiveVoice}
                className="px-2.5 py-1.5 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 text-xs font-semibold cursor-pointer"
              >
                {liveState === 'speaking'
                  ? isAr
                    ? 'مقاطعة والرد'
                    : 'Interrupt'
                  : isAr
                    ? 'إرسال الصوت الآن'
                    : 'Send Audio'}
              </button>
              <button
                type="button"
                onClick={onToggleLiveMute}
                aria-label={isLiveMuted ? 'Unmute' : 'Mute'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                {isLiveMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onStopLiveVoice}
                aria-label={isAr ? 'إنهاء التحدث المباشر' : 'End Live Voice'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>{isAr ? 'إنهاء' : 'End'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Messages or Welcome Hero */}
        {activeSession.messages.length > 0 && (
          <div className="px-3 sm:px-6 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#080D19]/90 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] truncate">
                {activeSession.title || copy.chat.newChat}
              </span>
              {activeAIProject && (
                <span className="hidden sm:inline text-[11px] font-semibold text-[#00E6C7] truncate">
                  · {activeAIProject.name}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onToggleArchiveSession && (
                <button
                  type="button"
                  data-testid="archive-active-chat-btn"
                  onClick={() => onToggleArchiveSession(activeSession.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] hover:border-[#00D5FF] text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {activeSession.isArchived ? (
                    <>
                      <ArchiveRestore className="w-3.5 h-3.5 text-[#00E6C7]" />
                      <span>{isAr ? 'استعادة' : 'Unarchive'}</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5 text-[#1677FF] dark:text-[#00D5FF]" />
                      <span>{isAr ? 'أرشفة' : 'Archive'}</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                data-testid="export-chat-markdown-btn"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] hover:border-[#00D5FF] text-[11px] font-bold text-[#1677FF] dark:text-[#00D5FF] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تصدير (.md)' : 'Export .md'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-5">
          <div className="max-w-3xl mx-auto space-y-4">
            {activeSession.messages.length === 0 ? (
              <div className="space-y-5 py-2 sm:py-5">
                {/* Prominent AFH AI Brand Hero Card */}
                <section
                  data-testid="afh-hero-card"
                  className="rounded-2xl p-6 sm:p-7 bg-[#080D19] text-[#F5F8FF] shadow-lg border border-slate-800 relative overflow-hidden"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    <div className="p-3 rounded-2xl bg-[#101A30] border border-[#00D5FF]/25 flex items-center justify-center shrink-0">
                      <AFHLogo variant="animated" size="lg" tone="dark" />
                    </div>
                    <div className="flex-1 text-center sm:text-start space-y-2">
                      <div className="inline-flex items-center gap-2 text-xs font-bold text-[#00D5FF]">
                        <AFHModelBadgeIcon modelId={activeModel.id} className="w-4 h-4" />
                        <span dir="ltr">{activeModel.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#00E6C7]">
                          {isAr ? activeModel.badgeAr : activeModel.badgeEn}
                        </span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-extrabold text-white leading-snug">
                        {copy.chat.heroTitle}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
                        {copy.chat.heroSubtitle}
                      </p>
                    </div>
                  </div>
                </section>

                {/* 4 Clean Quick Shortcuts */}
                <div
                  data-testid="afh-quick-shortcuts"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {heroShortcuts.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.title}
                        type="button"
                        onClick={card.onSelect}
                        className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] hover:border-[#00D5FF] hover:shadow-sm transition-all text-start flex items-start gap-3 cursor-pointer"
                      >
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-[#080D19]"
                          style={{ backgroundColor: card.accentColor }}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs sm:text-sm font-extrabold text-[#080D19] dark:text-[#F5F8FF] group-hover:text-[#1677FF] dark:group-hover:text-[#00D5FF]">
                            {card.title}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                            {card.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              activeSession.messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isEditingThis = editingMessageId === msg.id;
                const msgModel = msg.modelId
                  ? catalog.find((m) => m.id === msg.modelId)
                  : undefined;
                const timeLabel = formatMessageTime(msg.createdAt, language);

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[94%] sm:max-w-[86%] rounded-2xl px-4 py-3 space-y-2 ${
                        isUser
                          ? 'bg-[#1677FF] text-white shadow-xs'
                          : 'bg-white dark:bg-[#101A30] border border-slate-200 dark:border-slate-800 text-[#080D19] dark:text-[#F5F8FF] shadow-2xs'
                      }`}
                    >
                      {!isUser && (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#1677FF] dark:text-[#00D5FF]">
                            <AFHModelBadgeIcon
                              modelId={msgModel?.id || activeModel.id}
                              className="w-3.5 h-3.5"
                            />
                            <span dir="ltr">{msgModel?.name || activeModel.name}</span>
                          </span>
                          {timeLabel && (
                            <span className="font-mono-tabular text-[10px]">{timeLabel}</span>
                          )}
                        </div>
                      )}

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {msg.attachments.map((att) => (
                            <span
                              key={att.id}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${
                                isUser
                                  ? 'bg-white/15 text-white'
                                  : 'bg-slate-100 dark:bg-[#080D19] text-[#080D19] dark:text-slate-200 border border-slate-200 dark:border-slate-800'
                              }`}
                            >
                              <Paperclip className="w-3 h-3" />
                              <span dir="ltr" className="truncate max-w-[160px]">
                                {att.name}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      {isUser ? (
                        isEditingThis ? (
                          <div className="space-y-2">
                            <textarea
                              rows={3}
                              value={editingDraft}
                              onChange={(e) => setEditingDraft(e.target.value)}
                              aria-label={isAr ? 'تعديل الرسالة' : 'Edit message'}
                              className="w-full rounded-lg bg-white text-[#080D19] p-2 text-sm focus:outline-none resize-none"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMessageId(null)}
                                className="px-2.5 py-1 rounded-lg bg-white/15 text-white text-xs cursor-pointer"
                              >
                                {isAr ? 'إلغاء' : 'Cancel'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const trimmed = editingDraft.trim();
                                  if (!trimmed) return;
                                  setEditingMessageId(null);
                                  await onEditAndResend(msg.id, trimmed);
                                }}
                                className="px-3 py-1 rounded-lg bg-[#00E6C7] text-[#080D19] text-xs font-bold cursor-pointer"
                              >
                                {isAr ? 'إرسال التعديل' : 'Resend'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">
                              {msg.content}
                            </p>
                            <div className="pt-1 flex items-center justify-between gap-2 opacity-85">
                              {timeLabel ? (
                                <span className="font-mono-tabular text-[10px] text-white/75">
                                  {timeLabel}
                                </span>
                              ) : (
                                <span />
                              )}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(msg.id, msg.content)}
                                  aria-label={isAr ? 'نسخ رسالتي' : 'Copy prompt'}
                                  className="inline-flex items-center gap-1 text-[11px] text-white/85 hover:text-white cursor-pointer"
                                >
                                  {copiedMsgId === msg.id ? (
                                    <Check className="w-3 h-3" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>
                                    {copiedMsgId === msg.id
                                      ? isAr
                                        ? 'تم النسخ'
                                        : 'Copied'
                                      : isAr
                                        ? 'نسخ'
                                        : 'Copy'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isSending}
                                  onClick={() => {
                                    setEditingMessageId(msg.id);
                                    setEditingDraft(msg.content);
                                  }}
                                  aria-label={isAr ? 'تعديل وإعادة إرسال' : 'Edit & resend'}
                                  className="inline-flex items-center gap-1 text-[11px] text-white/85 hover:text-white disabled:opacity-40 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>{isAr ? 'تعديل' : 'Edit'}</span>
                                </button>
                              </div>
                            </div>
                          </>
                        )
                      ) : (
                        <>
                          {msg.content ? (
                            <MarkdownMessage
                              content={msg.content}
                              factCheck={msg.factCheck}
                              mediaCard={msg.mediaCard}
                              groundingUrls={msg.groundingUrls}
                              onOpenCanvasStage={onOpenProductionView}
                              onOpenExport={onOpenExport}
                            />
                          ) : isSending ? (
                            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1677FF] dark:text-[#00D5FF]">
                              <Loader2 className="w-4 h-4 animate-spin text-[#00D5FF]" />
                              <span>
                                {isAr ? 'AFH AI يكتب الإجابة...' : 'AFH AI is responding...'}
                              </span>
                            </div>
                          ) : null}

                          {msg.error && (
                            <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-2.5 py-1.5">
                              {msg.error}
                            </p>
                          )}

                          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleCopyText(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#1677FF] dark:hover:text-[#00D5FF] cursor-pointer"
                              >
                                {copiedMsgId === msg.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#00E6C7]" />
                                    <span className="text-[#00E6C7]">
                                      {isAr ? 'تم النسخ' : 'Copied'}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>{isAr ? 'نسخ' : 'Copy'}</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={isSending}
                                onClick={() => onRegenerateMessage(msg.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#1677FF] dark:hover:text-[#00D5FF] disabled:opacity-40 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>{isAr ? 'إعادة التوليد' : 'Regenerate'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCopyText(`share-${msg.id}`, msg.content)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#1677FF] dark:hover:text-[#00D5FF] cursor-pointer"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>
                                  {copiedMsgId === `share-${msg.id}`
                                    ? isAr
                                      ? 'نُسخ'
                                      : 'Copied'
                                    : isAr
                                      ? 'مشاركة'
                                      : 'Share'}
                                </span>
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onMessageFeedback(msg.id, msg.feedback === 'up' ? null : 'up')
                                }
                                aria-pressed={msg.feedback === 'up'}
                                aria-label={isAr ? 'إجابة مفيدة' : 'Helpful'}
                                className={`p-1 rounded cursor-pointer ${
                                  msg.feedback === 'up'
                                    ? 'text-[#00E6C7] bg-[#00E6C7]/10'
                                    : 'text-slate-400 hover:text-[#1677FF] dark:hover:text-[#00D5FF]'
                                }`}
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onMessageFeedback(msg.id, msg.feedback === 'down' ? null : 'down')
                                }
                                aria-pressed={msg.feedback === 'down'}
                                aria-label={isAr ? 'إجابة غير دقيقة' : 'Needs improvement'}
                                className={`p-1 rounded cursor-pointer ${
                                  msg.feedback === 'down'
                                    ? 'text-red-500 bg-red-500/10'
                                    : 'text-slate-400 hover:text-red-500'
                                }`}
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>

                              {msg.content && (
                                <button
                                  type="button"
                                  onClick={() => onSpeakMessage(msg.id, msg.content)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#1677FF] dark:hover:text-[#00D5FF] cursor-pointer"
                                >
                                  {speakingMessageId === msg.id ? (
                                    <>
                                      <Square className="w-3 h-3 fill-current text-red-500" />
                                      <span className="text-red-500">
                                        {isAr ? 'إيقاف' : 'Stop'}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3.5 h-3.5 text-[#00D5FF]" />
                                      <span>{isAr ? 'استماع' : 'Listen'}</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {isSending &&
              activeSession.messages[activeSession.messages.length - 1]?.role !== 'assistant' && (
                <div className="flex justify-end">
                  <div className="rounded-2xl bg-white dark:bg-[#101A30] border border-slate-200 dark:border-slate-800 px-4 py-3 inline-flex items-center gap-2 text-xs font-semibold text-[#1677FF] dark:text-[#00D5FF]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#00D5FF]" />
                    <span>{isAr ? 'AFH AI يجهز الإجابة...' : 'AFH AI is preparing reply...'}</span>
                  </div>
                </div>
              )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Multimodal Composer */}
        <div
          className={`px-3 sm:px-6 pt-2.5 bg-white dark:bg-[#080D19] border-t border-slate-200 dark:border-slate-800 shrink-0 ${
            layoutMode === 'mobile' ? 'pb-20' : 'pb-3'
          }`}
        >
          <div className="max-w-3xl mx-auto space-y-2 relative">
            {(modelSwitchNotice || autoSwitchNotice) && (
              <div
                role="status"
                data-testid="model-switch-notice"
                className="rounded-lg bg-[#875BFF]/10 border border-[#875BFF]/30 px-3 py-1.5 text-xs text-[#875BFF] dark:text-purple-300 flex items-center justify-between gap-2"
              >
                <span>{autoSwitchNotice || modelSwitchNotice}</span>
                {(onDismissModelSwitchNotice || autoSwitchNotice) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAutoSwitchNotice(null);
                      onDismissModelSwitchNotice?.();
                    }}
                    aria-label={isAr ? 'إخفاء التنبيه' : 'Dismiss'}
                    className="p-0.5 hover:opacity-75 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {(isDictating || isTranscribing) && liveState === 'idle' && (
              <div
                role="status"
                className="rounded-lg bg-[#1677FF]/10 border border-[#00D5FF]/35 px-3 py-1.5 text-xs text-[#1677FF] dark:text-[#00D5FF] flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  {isTranscribing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00D5FF]" />
                      <span>
                        {isAr ? 'جاري تحويل الصوت إلى نص...' : 'Transcribing audio...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-[#00E6C7]" />
                      <span>
                        {liveTranscript ||
                          (isAr
                            ? 'الميكروفون يستمع الآن... تحدّث ثم اضغط إيقاف'
                            : 'Microphone active... speak then click Stop')}
                      </span>
                    </>
                  )}
                </span>
                {isDictating && !isTranscribing && (
                  <button
                    type="button"
                    onClick={onToggleDictation}
                    className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    {isAr ? 'إيقاف وتحويل' : 'Stop & Transcribe'}
                  </button>
                )}
              </div>
            )}

            {(chatError || voiceError || fileAlert) && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{chatError || voiceError || fileAlert}</span>
                </div>
                {fileAlert && suggestedModelId && onSelectModel && (
                  <button
                    type="button"
                    data-testid="switch-compatible-model-btn"
                    onClick={() => {
                      const targetModel = catalog.find((m) => m.id === suggestedModelId);
                      onSelectModel(suggestedModelId);
                      setFileAlert(null);
                      setSuggestedModelId(null);
                      if (targetModel) {
                        setAutoSwitchNotice(
                          isAr
                            ? `تم التبديل إلى ${targetModel.name} لدعم الملفات المرفقة.`
                            : `Switched to ${targetModel.name} for your attachment.`
                        );
                      }
                    }}
                    className="px-2.5 py-1 rounded-md bg-[#1677FF] text-white text-[11px] font-bold hover:bg-[#1677FF]/90 cursor-pointer shrink-0"
                  >
                    {isAr
                      ? `التبديل إلى ${catalog.find((m) => m.id === suggestedModelId)?.name || 'AFH Vision'}`
                      : `Switch to ${catalog.find((m) => m.id === suggestedModelId)?.name || 'AFH Vision'}`}
                  </button>
                )}
              </div>
            )}

            {(webSearchEnabled || forceVideoMode || codeAssistEnabled || isTemporaryChat) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {webSearchEnabled && (
                  <button
                    type="button"
                    onClick={onToggleWebSearch}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00D5FF]/12 border border-[#00D5FF]/35 text-[11px] font-bold text-[#1677FF] dark:text-[#00D5FF] cursor-pointer"
                  >
                    <Globe className="w-3 h-3" />
                    <span>{copy.chat.webSearch}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {codeAssistEnabled && (
                  <button
                    type="button"
                    onClick={onToggleCodeAssist}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00E6C7]/12 border border-[#00E6C7]/35 text-[11px] font-bold text-emerald-700 dark:text-[#00E6C7] cursor-pointer"
                  >
                    <Code2 className="w-3 h-3" />
                    <span>{copy.chat.codeAssist}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {forceVideoMode && (
                  <button
                    type="button"
                    onClick={() => setForceVideoMode(false)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#875BFF]/15 border border-[#875BFF]/40 text-[11px] font-bold text-[#875BFF] dark:text-purple-300 cursor-pointer"
                  >
                    <Film className="w-3 h-3" />
                    <span>{isAr ? 'توليد مشاهد فيديو' : 'Video Scene Plan'}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {isTemporaryChat && (
                  <button
                    type="button"
                    onClick={onToggleTemporaryChat}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#101A30] border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <Clock className="w-3 h-3 text-[#875BFF]" />
                    <span>{copy.chat.temporaryChat}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101A30] px-2.5 py-1 text-[11px] text-[#080D19] dark:text-slate-200"
                  >
                    <Paperclip className="w-3 h-3 text-[#00D5FF]" />
                    <span dir="ltr" className="truncate max-w-[140px] font-medium">
                      {att.name}
                    </span>
                    <span dir="ltr" className="text-slate-400 font-mono-tabular">
                      ({formatFileSize(att.sizeBytes)})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      aria-label={`Remove ${att.name}`}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showToolsMenu && (
              <div
                role="menu"
                data-testid="chat-tools-menu"
                aria-label={isAr ? 'أدوات AFH AI' : 'AFH AI Tools'}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] shadow-lg p-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid="tool-menu-image-studio"
                  onClick={() => {
                    setShowToolsMenu(false);
                    onOpenImagesWorkspace(composerText.trim() || undefined);
                  }}
                  className="flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-lg text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#080D19] cursor-pointer text-start"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ImageIcon className={`w-3.5 h-3.5 ${imageToolUnavailable ? 'text-slate-400' : 'text-[#00D5FF]'}`} />
                    <span>{isAr ? 'إنشاء صورة' : 'Images'}</span>
                  </span>
                  {imageToolUnavailable && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400">
                      {isAr ? 'غير متاح مجانياً' : 'Unavailable (Free)'}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setForceVideoMode((v) => !v);
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#080D19] cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 text-[#875BFF]" />
                  <span>{isAr ? 'إنشاء فيديو' : 'Video'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleWebSearch();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#080D19] cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-[#1677FF]" />
                  <span>{copy.chat.webSearch}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleCodeAssist();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#080D19] cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#00E6C7]" />
                  <span>{copy.chat.codeAssist}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleTemporaryChat();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#080D19] cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-[#875BFF]" />
                  <span>{copy.chat.temporaryChat}</span>
                </button>
              </div>
            )}

            {showPromptsMenu && (
              <div
                data-testid="prompts-library-popover"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] shadow-lg p-3 space-y-2.5 max-h-72 overflow-y-auto"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#1677FF] dark:text-[#00D5FF] inline-flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{isAr ? 'مكتبة الأوامر الجاهزة والمحفوظة' : 'Saved Prompts Library'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPromptsMenu(false)}
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isCloudSignedIn && onSavePrompt && composerText.trim().length > 0 && (
                  <div className="flex items-center gap-1.5 p-2 rounded-lg bg-[#F5F8FF] dark:bg-[#080D19] border border-slate-200 dark:border-slate-800">
                    <input
                      type="text"
                      value={promptTitleDraft}
                      onChange={(e) => setPromptTitleDraft(e.target.value)}
                      placeholder={isAr ? 'عنوان لحفظ النص الحالي كقالب...' : 'Title to save draft as prompt...'}
                      className="flex-1 min-w-0 bg-transparent text-xs px-2 py-1 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isSavingPrompt || !promptTitleDraft.trim()}
                      onClick={async () => {
                        if (!promptTitleDraft.trim()) return;
                        setIsSavingPrompt(true);
                        try {
                          await onSavePrompt(promptTitleDraft.trim(), composerText.trim(), 'custom');
                          setPromptTitleDraft('');
                        } finally {
                          setIsSavingPrompt(false);
                        }
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#1677FF] text-white text-[11px] font-bold disabled:opacity-45 cursor-pointer shrink-0"
                    >
                      {isAr ? 'حفظ' : 'Save'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {prompts.map((pr) => (
                    <div
                      key={pr.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#080D19] px-2.5 py-2 hover:border-[#00D5FF] transition-colors"
                    >
                      <button
                        type="button"
                        data-testid={`prompt-item-${pr.id}`}
                        onClick={() => {
                          onChangeComposerText(
                            composerText.trim() ? `${composerText.trim()}\n${pr.content}` : pr.content
                          );
                          setShowPromptsMenu(false);
                        }}
                        className="flex-1 min-w-0 text-start cursor-pointer"
                      >
                        <p className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] truncate">
                          {pr.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {pr.content}
                        </p>
                      </button>
                      {!pr.isGlobal && onDeletePrompt && (
                        <button
                          type="button"
                          onClick={() => void onDeletePrompt(pr.id)}
                          aria-label={isAr ? 'حذف القالب' : 'Delete prompt'}
                          className="p-1 text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                  {prompts.length === 0 && (
                    <p className="col-span-full text-center text-xs text-slate-500 py-2">
                      {isAr ? 'لا توجد أوامر محفوظة بعد.' : 'No prompts available yet.'}
                    </p>
                  )}
                </div>
              </div>
            )}

            {(activeAIProject || (memoryEnabled && memoryCount > 0)) && onOpenProjectsMemory && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#101A30]/5 dark:bg-[#101A30] border border-slate-200 dark:border-slate-800 text-[11px]">
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 font-semibold truncate">
                  <Brain className="w-3.5 h-3.5 text-[#00E6C7] shrink-0" />
                  <span className="truncate">
                    {activeAIProject
                      ? isAr
                        ? `المشروع النشط: ${activeAIProject.name}`
                        : `Active Project: ${activeAIProject.name}`
                      : isAr
                        ? `الذاكرة الدائمة مفعّلة (${memoryCount})`
                        : `Memory Active (${memoryCount})`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onOpenProjectsMemory}
                  className="text-[#1677FF] dark:text-[#00D5FF] font-bold hover:underline cursor-pointer shrink-0"
                >
                  {isAr ? 'إدارة' : 'Manage'}
                </button>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F8FF] dark:bg-[#101A30] focus-within:border-[#00D5FF] focus-within:bg-white dark:focus-within:bg-[#101A30] transition-colors p-2.5 space-y-2"
            >
              <textarea
                rows={2}
                value={composerText}
                onChange={(e) => onChangeComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (enterToSend && !e.shiftKey))) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={
                  enterToSend
                    ? copy.chat.composerPlaceholder
                    : isAr
                      ? 'اكتب رسالتك... (اضغط Ctrl+Enter للإرسال، أو Enter لسطر جديد)'
                      : 'Write your message... (Ctrl+Enter to send, Enter for newline)'
                }
                aria-label={copy.chat.composerPlaceholder}
                className="w-full bg-transparent px-2 py-1 text-sm text-[#080D19] dark:text-[#F5F8FF] placeholder:text-slate-400 focus:outline-none resize-none"
              />

              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1 min-w-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="*/*"
                    onChange={handleFilesSelected}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title={isAr ? 'إرفاق أي نوع ملف (حتى 10 ميجابايت)' : 'Attach any file type (max 10MB)'}
                    aria-label={copy.chat.files}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00D5FF] text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-[#00D5FF]" />
                    <span className="hidden sm:inline">{copy.chat.files}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="chat-tools-btn"
                    onClick={() => {
                      setShowPromptsMenu(false);
                      setShowToolsMenu((s) => !s);
                    }}
                    aria-expanded={showToolsMenu}
                    aria-label={copy.chat.tools}
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      showToolsMenu
                        ? 'border-[#00D5FF] bg-[#1677FF]/12 text-[#1677FF] dark:text-[#00D5FF]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00D5FF]'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 text-[#875BFF]" />
                    <span className="hidden sm:inline">{copy.chat.tools}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="prompts-library-btn"
                    onClick={() => {
                      setShowToolsMenu(false);
                      setShowPromptsMenu((s) => !s);
                    }}
                    aria-expanded={showPromptsMenu}
                    aria-label={isAr ? 'الأوامر الجاهزة' : 'Prompts Library'}
                    title={isAr ? 'مكتبة الأوامر الجاهزة' : 'Saved Prompts Library'}
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      showPromptsMenu
                        ? 'border-[#00D5FF] bg-[#1677FF]/12 text-[#1677FF] dark:text-[#00D5FF]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00D5FF]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5 text-[#00D5FF]" />
                    <span className="hidden md:inline">{isAr ? 'الأوامر' : 'Prompts'}</span>
                  </button>

                  {onOpenProjectsMemory && (
                    <button
                      type="button"
                      data-testid="open-ai-projects-memory-btn"
                      onClick={onOpenProjectsMemory}
                      aria-label={isAr ? 'المشاريع الذكية والذاكرة' : 'AI Projects & Memory'}
                      title={isAr ? 'المشاريع الذكية والذاكرة' : 'AI Projects & Memory'}
                      className={`inline-flex items-center gap-1 min-h-[36px] px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        activeAIProject
                          ? 'border-[#00E6C7] bg-[#00E6C7]/15 text-[#080D19] dark:text-[#00E6C7]'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00D5FF]'
                      }`}
                    >
                      <Brain className="w-3.5 h-3.5 text-[#00E6C7]" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isTranscribing}
                    onClick={onToggleDictation}
                    aria-pressed={isDictating}
                    aria-label={copy.chat.mic}
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                      isDictating
                        ? 'border-red-500 bg-red-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00D5FF]'
                    }`}
                  >
                    {isTranscribing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00D5FF]" />
                    ) : isDictating ? (
                      <MicOff className="w-3.5 h-3.5 text-white" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#1677FF] dark:text-[#00D5FF]" />
                    )}
                    <span className={isDictating || isTranscribing ? 'inline' : 'hidden sm:inline'}>
                      {isTranscribing
                        ? isAr
                          ? 'جاري التحويل...'
                          : 'Transcribing...'
                        : isDictating
                          ? isAr
                            ? 'إيقاف المايك'
                            : 'Stop Mic'
                          : copy.chat.mic}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={liveState === 'idle' ? onStartLiveVoice : onStopLiveVoice}
                    aria-pressed={liveState !== 'idle'}
                    title={
                      liveVoiceToolConfig?.status === 'coming_soon'
                        ? isAr
                          ? `${liveVoiceToolConfig.descriptionAr} (تجربة صوتية عبر المتصفح حالياً)`
                          : `${liveVoiceToolConfig.descriptionEn}`
                        : undefined
                    }
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      liveState !== 'idle'
                        ? 'border-[#00E6C7] bg-[#00E6C7] text-[#080D19]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00E6C7]'
                    }`}
                  >
                    <AudioLines
                      className={`w-3.5 h-3.5 ${
                        liveState !== 'idle' ? 'text-[#080D19]' : 'text-[#00E6C7]'
                      }`}
                    />
                    <span className="sm:hidden">
                      {liveState === 'idle' ? (isAr ? 'لايف' : 'Live') : isAr ? 'إيقاف' : 'Stop'}
                    </span>
                    <span className="hidden sm:inline">
                      {liveState === 'idle' ? copy.chat.liveVoice : copy.chat.stop}
                    </span>
                  </button>
                </div>

                {isSending ? (
                  <button
                    type="button"
                    onClick={onStopGeneration}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 sm:px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>{copy.chat.stop}</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!composerText.trim() && attachments.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 sm:px-4 rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition-all cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{copy.chat.send}</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Desktop Secondary Right/End Quick Tools Side Panel */}
      {layoutMode === 'desktop' && (
        <aside
          data-testid="desktop-quick-tools-panel"
          aria-label={isAr ? 'لوحة الأدوات الجانبية' : 'Quick Tools'}
          className="hidden xl:flex w-[264px] shrink-0 border-s border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080D19] flex-col overflow-y-auto p-4 gap-4"
        >
          <div className="space-y-1 pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-extrabold text-[#1677FF] dark:text-[#00D5FF]">
              {isAr ? 'لوحة الأدوات السريعة' : 'Studio Quick Tools'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr ? 'وصول مباشر لأدوات الإنتاج والتحليل' : 'Direct access to production tools'}
            </p>
          </div>

          <div className="space-y-2">
            {desktopQuickTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.label}
                  type="button"
                  onClick={tool.onClick}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#101A30] hover:border-[#00D5FF] text-start flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <span
                    className="w-8 h-8 rounded-lg text-[#080D19] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: tool.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] truncate">
                      {tool.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {tool.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 mt-auto">
            <button
              type="button"
              onClick={onOpenTemplates}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] hover:border-[#00D5FF] text-xs font-semibold cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#00D5FF]" />
              <span>{isAr ? 'القوالب الجاهزة' : 'Video Templates'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] hover:border-[#00D5FF] text-xs font-semibold cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#1677FF]" />
              <span>{isAr ? 'المساعدة والدعم' : 'Help & Support'}</span>
            </button>

            <button
              type="button"
              onClick={onResetProject}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#080D19] hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold text-red-600 dark:text-red-400 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة تعيين (0 مشاهد)' : 'Reset Project (0 scenes)'}</span>
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};
