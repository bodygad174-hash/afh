import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  Check,
  Clapperboard,
  Clock,
  Code2,
  Copy,
  Edit3,
  FileSearch,
  FileText,
  Film,
  FolderOpen,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  Lightbulb,
  Loader2,
  Menu,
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
  Settings,
  Share2,
  Smartphone,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { FALLBACK_AFH_LOGO_PATH, OFFICIAL_AFH_LOGO_PATH } from '../data/presets';
import type { LiveVoiceState } from '../hooks/useVoiceAssistant';
import type { ChatAttachment, ChatSession } from '../types/studio';
import type { LayoutMode } from '../utils/layoutMode';
import { MarkdownMessage } from './MarkdownMessage';

interface AIChatWorkspaceProps {
  layoutMode: LayoutMode;
  sessions: ChatSession[];
  activeSession: ChatSession;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onTogglePinSession: (id: string) => void;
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
  onOpenPromptExport: () => void;
  onOpenReference: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenInstallApp: () => void;
  onResetProject: () => void;
  composerText: string;
  onChangeComposerText: (val: string) => void;
  isDictating: boolean;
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
  sidebarCollapsedDefault?: boolean;
}

interface StarterCard {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  prompt: string;
  action: 'chat' | 'video' | 'images' | 'search' | 'code';
}

const STARTER_PROMPTS: StarterCard[] = [
  {
    icon: ImageIcon,
    title: 'إنشاء صورة إبداعية',
    prompt: 'تصميم واجهة مستقبلية ذكية لإدارة البيانات بألوان النيلي والمرجاني بدقة عالية',
    action: 'images',
  },
  {
    icon: Film,
    title: 'إنتاج فيديو بالذكاء الاصطناعي',
    prompt: 'أنشئ فيديو احترافي من 5 مشاهد يعرّف بمنصة ذكاء اصطناعي سريعة لتحليل البيانات وإنتاج المحتوى.',
    action: 'video',
  },
  {
    icon: Code2,
    title: 'كتابة ومراجعة الأكواد',
    prompt: 'اكتب دالة TypeScript متكاملة للتحقق من صحة البيانات وتنظيمها مع شرح مختصر وأمثلة.',
    action: 'code',
  },
  {
    icon: Globe,
    title: 'بحث موثق بالمصادر',
    prompt: 'ما أحدث التطورات في نماذج الذكاء الاصطناعي متعددة الوسائط وتطبيقاتها التجارية؟',
    action: 'search',
  },
  {
    icon: FileSearch,
    title: 'تلخيص وتحليل النصوص',
    prompt: 'لخّص لي أهم استراتيجيات إطلاق منتج تقني ناجح بالذكاء الاصطناعي في جدول مقارنة عملي.',
    action: 'chat',
  },
  {
    icon: AudioLines,
    title: 'توليد سيناريو وتعليق صوتي',
    prompt: 'اكتب نص تعليق صوتي احترافي لمنتج تقني جديد مدته 30 ثانية بنبرة واثقة ومقنعة.',
    action: 'chat',
  },
  {
    icon: Sparkles,
    title: 'تصميم موقع وهوية رقمية',
    prompt: 'اقترح بنية كاملة لتطبيق ويب متجاوب مع تجربة مستخدم حديثة وتدفق واضح للمستخدمين.',
    action: 'code',
  },
  {
    icon: Lightbulb,
    title: 'عصف ذهني وتدقيق حقائق',
    prompt: 'اقترح 5 أفكار مشاريع ذكاء اصطناعي عملية مع تحليل المزايا والمخاطر في نقاط منظمة.',
    action: 'chat',
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getDateGroupLabel(iso: string, isPinned?: boolean): 'مثبتة' | 'اليوم' | 'أمس' | 'سابقاً' {
  if (isPinned) return 'مثبتة';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'سابقاً';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const target = date.getTime();
  if (target >= startOfToday) return 'اليوم';
  if (target >= startOfYesterday) return 'أمس';
  return 'سابقاً';
}

export const AIChatWorkspace: React.FC<AIChatWorkspaceProps> = ({
  layoutMode,
  sessions,
  activeSession,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onTogglePinSession,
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
  onOpenPromptExport,
  onOpenReference,
  onOpenSettings,
  onOpenHelp,
  onOpenInstallApp,
  onResetProject,
  composerText,
  onChangeComposerText,
  isDictating,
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
  sidebarCollapsedDefault = false,
}) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    layoutMode === 'desktop' && !sidebarCollapsedDefault
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [fileAlert, setFileAlert] = useState<string | null>(null);
  const [forceVideoMode, setForceVideoMode] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [logoSrc, setLogoSrc] = useState(OFFICIAL_AFH_LOGO_PATH);

  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsSidebarOpen(layoutMode === 'desktop' && !sidebarCollapsedDefault);
  }, [layoutMode, sidebarCollapsedDefault]);

  useEffect(() => {
    if (activeSession.messages.length === 0 && !isSending) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.messages.length, isSending]);

  const groupedSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? sessions.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.messages.some((m) => m.content.toLowerCase().includes(q))
        )
      : sessions;

    const buckets: Record<'مثبتة' | 'اليوم' | 'أمس' | 'سابقاً', ChatSession[]> = {
      مثبتة: [],
      اليوم: [],
      أمس: [],
      سابقاً: [],
    };
    for (const sess of filtered) {
      const group = getDateGroupLabel(sess.updatedAt || sess.createdAt, sess.isPinned);
      buckets[group].push(sess);
    }
    return buckets;
  }, [sessions, searchQuery]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setFileAlert(null);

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
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataBase64: base64 || undefined,
        status: base64 ? 'ready' : 'error',
      });
    }

    if (skippedBig > 0) {
      setFileAlert(`تم استبعاد ${skippedBig} ملف لأن الحجم الأقصى المسموح هو 10 ميجابايت.`);
    }

    setAttachments((prev) => [...prev, ...loaded].slice(0, 5));
    e.target.value = '';
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!composerText.trim() && attachments.length === 0) || isSending) return;
    const textToSend = composerText.trim();
    const filesToSend = [...attachments];
    const videoFlag = forceVideoMode;
    onChangeComposerText('');
    setAttachments([]);
    setForceVideoMode(false);
    setShowToolsMenu(false);
    setFileAlert(null);
    await onSendMessage(textToSend, filesToSend, {
      forceVideo: videoFlag,
      webSearch: webSearchEnabled,
      codeAssist: codeAssistEnabled,
    });
  };

  const handleStarterClick = async (card: StarterCard) => {
    if (card.action === 'images') {
      onOpenImagesWorkspace(card.prompt);
      return;
    }
    await onSendMessage(card.prompt, [], {
      forceVideo: card.action === 'video',
      webSearch: card.action === 'search' || webSearchEnabled,
      codeAssist: card.action === 'code' || codeAssistEnabled,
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

  const quickTools = [
    { label: 'إنشاء الصور', icon: ImageIcon, onClick: () => onOpenImagesWorkspace() },
    { label: `الفيديو والمشاهد (${sceneCount})`, icon: Clapperboard, onClick: onOpenProductionView },
    { label: 'مخطط المشاهد', icon: LayoutList, onClick: onOpenStoryboard },
    { label: 'القوالب الجاهزة', icon: LayoutGrid, onClick: onOpenTemplates },
    { label: 'مشاريعي السحابية', icon: FolderOpen, onClick: onOpenCloudProjects },
    { label: 'تصدير الفيديو', icon: Film, onClick: onOpenExport },
    { label: 'برومبت المشروع', icon: FileText, onClick: onOpenPromptExport },
    { label: 'المرجع البصري', icon: Sparkles, onClick: onOpenReference },
    { label: 'الإعدادات', icon: Settings, onClick: onOpenSettings },
    { label: 'المساعدة والدعم', icon: HelpCircle, onClick: onOpenHelp },
    { label: 'تثبيت التطبيق / APK', icon: Smartphone, onClick: onOpenInstallApp },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white">
      <div className="p-3.5 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={logoSrc}
            alt="AFH Nexus"
            onError={() => setLogoSrc(FALLBACK_AFH_LOGO_PATH)}
            className="w-8 h-8 object-contain shrink-0 rounded-md"
          />
          <div className="min-w-0">
            <p dir="ltr" className="text-sm font-extrabold text-[#2A3890] leading-tight text-right">
              AFH Nexus
            </p>
            <p className="text-[11px] font-semibold text-[#FF6F61]">ذكاء اصطناعي</p>
          </div>
        </div>
        {layoutMode !== 'desktop' && (
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="إغلاق القائمة"
            className="p-1.5 rounded-lg text-[#2D3748] hover:bg-[#EDF2F7] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-3 border-b border-[#E2E8F0] space-y-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (layoutMode !== 'desktop') setIsSidebarOpen(false);
          }}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2A3890] hover:bg-[#1F2B73] text-white text-xs font-bold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>محادثة جديدة</span>
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في المحادثات..."
            aria-label="بحث في المحادثات"
            className="w-full rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] ps-8 pe-2.5 py-1.5 text-xs text-[#2D3748] placeholder:text-slate-400 focus:border-[#2A3890] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Grouped Chat Sessions */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
        {(['مثبتة', 'اليوم', 'أمس', 'سابقاً'] as const).map((groupLabel) => {
          const items = groupedSessions[groupLabel];
          if (items.length === 0) return null;
          return (
            <div key={groupLabel} className="space-y-1">
              <p className="px-2 py-0.5 text-[11px] font-bold text-slate-400">{groupLabel}</p>
              {items.map((session) => {
                const isActive = session.id === activeSession.id;
                const isRenaming = renamingSessionId === session.id;
                const isConfirmingDel = confirmDeleteId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                      isActive
                        ? 'bg-[#2A3890]/8 text-[#2A3890] font-bold border border-[#2A3890]/25'
                        : 'text-[#2D3748] hover:bg-[#F6F8FA]'
                    }`}
                  >
                    {isRenaming ? (
                      <div className="flex-1 flex items-center gap-1 min-w-0">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onRenameSession(session.id, renameDraft.trim() || session.title);
                              setRenamingSessionId(null);
                            } else if (e.key === 'Escape') {
                              setRenamingSessionId(null);
                            }
                          }}
                          aria-label="إعادة تسمية المحادثة"
                          autoFocus
                          className="flex-1 min-w-0 rounded border border-[#2A3890] bg-white px-1.5 py-0.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onRenameSession(session.id, renameDraft.trim() || session.title);
                            setRenamingSessionId(null);
                          }}
                          aria-label="حفظ الاسم"
                          className="p-1 text-[#10B981] cursor-pointer"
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
                            setConfirmDeleteId(null);
                            if (layoutMode !== 'desktop') setIsSidebarOpen(false);
                          }}
                          className="flex-1 text-start truncate cursor-pointer flex items-center gap-1 min-w-0"
                        >
                          {session.isTemporary && (
                            <Clock className="w-3 h-3 text-[#FF6F61] shrink-0" />
                          )}
                          <span className="truncate">{session.title || 'محادثة جديدة'}</span>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePinSession(session.id)}
                            aria-label={session.isPinned ? `إلغاء تثبيت ${session.title}` : `تثبيت ${session.title}`}
                            className={`p-1 rounded cursor-pointer ${
                              session.isPinned
                                ? 'text-[#FF6F61]'
                                : 'text-slate-400 hover:text-[#2A3890] opacity-75 group-hover:opacity-100'
                            }`}
                          >
                            {session.isPinned ? (
                              <PinOff className="w-3 h-3" />
                            ) : (
                              <Pin className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingSessionId(session.id);
                              setRenameDraft(session.title || '');
                            }}
                            aria-label={`تعديل اسم ${session.title}`}
                            className="p-1 rounded text-slate-400 hover:text-[#2A3890] opacity-75 group-hover:opacity-100 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          {isConfirmingDel ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSession(session.id);
                                setConfirmDeleteId(null);
                              }}
                              aria-label={`تأكيد حذف ${session.title}`}
                              className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              تأكيد
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(session.id)}
                              aria-label={`حذف ${session.title}`}
                              className="p-1 rounded text-slate-400 hover:text-red-600 opacity-75 group-hover:opacity-100 cursor-pointer"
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
          );
        })}

        {sessions.length === 0 && (
          <p className="text-center text-xs text-slate-400 py-4">لا توجد محادثات بعد</p>
        )}
      </div>

      {/* Quick Media & Workspace Shortcuts */}
      <div className="p-2 border-t border-[#E2E8F0] bg-[#F6F8FA] space-y-0.5 max-h-[285px] overflow-y-auto">
        <p className="px-2 pb-0.5 text-[11px] font-bold text-slate-500">الأدوات والوصول السريع</p>
        {quickTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.label}
              type="button"
              onClick={() => {
                tool.onClick();
                if (layoutMode !== 'desktop') setIsSidebarOpen(false);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-medium text-[#2D3748] hover:bg-white hover:text-[#2A3890] hover:shadow-2xs transition-colors cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 text-[#FF6F61] shrink-0" />
              <span className="truncate">{tool.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            onResetProject();
            if (layoutMode !== 'desktop') setIsSidebarOpen(false);
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>إعادة تعيين (0 مشاهد)</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-testid="afh-nexus-chat-workspace"
      className="flex-1 flex min-h-0 overflow-hidden bg-[#E2E4F0] relative"
    >
      {/* Collapsible Sidebar on Desktop */}
      {layoutMode === 'desktop' && isSidebarOpen && (
        <aside
          aria-label="الشريط الجانبي للمحادثات والأدوات"
          className="w-[272px] shrink-0 border-e border-[#CBD5E1] overflow-hidden flex flex-col bg-white"
        >
          {renderSidebarContent()}
        </aside>
      )}

      {/* Slide-over Sidebar on Mobile/Tablet */}
      {layoutMode !== 'desktop' && isSidebarOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-2xs flex">
          <div className="w-[285px] max-w-[85vw] h-full shadow-2xl border-e border-[#CBD5E1] bg-white">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="إغلاق القائمة الجانبية"
            onClick={() => setIsSidebarOpen(false)}
            className="flex-1"
          />
        </div>
      )}

      {/* Central Conversation Stream */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#F6F8FA]">
        {/* Sub-header inside Chat Workspace */}
        <div className="px-3 sm:px-5 py-2.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen((s) => !s)}
              aria-label="فتح أو إغلاق قائمة المحادثات"
              className="p-2 rounded-lg border border-[#CBD5E1] text-[#2D3748] hover:border-[#FF6F61] hover:bg-[#EDF2F7] cursor-pointer shrink-0 transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex items-center gap-2">
              <h1 className="text-xs sm:text-sm font-extrabold text-[#2A3890] truncate">
                <span dir="ltr">AFH Nexus</span> — ذكاء اصطناعي
              </h1>
              {(isTemporaryChat || activeSession.isTemporary) && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF6F61]/12 text-[#2A3890] text-[10px] font-bold">
                  <Clock className="w-3 h-3 text-[#FF6F61]" />
                  <span>محادثة مؤقتة</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenImagesWorkspace()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-xs font-bold text-[#2A3890] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#FF6F61]" />
              <span className="hidden sm:inline">الصور</span>
            </button>
            <button
              type="button"
              onClick={onOpenProductionView}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#EDF2F7] hover:border-[#FF6F61] hover:bg-white text-xs font-bold text-[#2A3890] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Clapperboard className="w-3.5 h-3.5 text-[#FF6F61]" />
              <span>المشاهد ({sceneCount})</span>
            </button>
          </div>
        </div>

        {/* Live Voice Status Banner */}
        {liveState !== 'idle' && (
          <div
            role="status"
            className="mx-3 sm:mx-6 mt-3 rounded-xl border border-[#2A3890] bg-[#2A3890] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm shrink-0"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-3 h-3 rounded-full shrink-0 ${
                  liveState === 'listening'
                    ? 'bg-[#10B981] animate-pulse'
                    : liveState === 'thinking'
                      ? 'bg-[#FF6F61] animate-bounce'
                      : 'bg-[#10B981] animate-pulse'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold">
                  {liveState === 'listening'
                    ? 'تحدث لايف: أستمع إليك الآن...'
                    : liveState === 'thinking'
                      ? 'AFH Nexus يفكر في الرد...'
                      : 'AFH Nexus يتحدث الآن...'}
                </p>
                {liveTranscript && (
                  <p className="text-[11px] text-slate-200 truncate">{liveTranscript}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onInterruptLiveVoice}
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
              >
                {liveState === 'speaking' ? 'مقاطعة والرد' : 'إرسال الصوت الآن'}
              </button>
              <button
                type="button"
                onClick={onToggleLiveMute}
                aria-label={isLiveMuted ? 'إلغاء كتم الصوت' : 'كتم الرد الصوتي'}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                {isLiveMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onStopLiveVoice}
                aria-label="إنهاء التحدث المباشر"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FF6F61] hover:bg-[#e85d50] text-white text-xs font-bold cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>إنهاء</span>
              </button>
            </div>
          </div>
        )}

        {/* Messages Scroll Container */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 bg-[#EDF2F7]/55">
          <div className="max-w-3xl mx-auto space-y-4">
            {activeSession.messages.length === 0 ? (
              <div className="py-5 sm:py-8 text-center space-y-6">
                <div className="flex flex-col items-center space-y-3">
                  <img
                    src={logoSrc}
                    alt="AFH Nexus Logo"
                    onError={() => setLogoSrc(FALLBACK_AFH_LOGO_PATH)}
                    className="w-20 h-20 object-contain rounded-2xl bg-white p-2 border border-[#CBD5E1] shadow-xs"
                  />
                  <div className="space-y-1">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#2A3890]">
                      مرحباً بك في <span dir="ltr">AFH Nexus</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-[#2D3748] max-w-xl mx-auto leading-relaxed">
                      منصة ذكاء اصطناعي شاملة: محادثة ذكية متدفقة، كتابة ومراجعة الأكواد، تحليل الملفات،
                      توليد الصور بالذكاء الاصطناعي، التحدث الصوتي المباشر، وإنتاج الفيديو والمشاهد.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-start">
                  {STARTER_PROMPTS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => handleStarterClick(item)}
                        className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#FF6F61] hover:shadow-xs transition-all text-start space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs font-bold text-[#2A3890]">
                          <Icon className="w-4 h-4 text-[#FF6F61] shrink-0" />
                          <span>{item.title}</span>
                        </div>
                        <p className="text-[11px] text-[#2D3748]/80 line-clamp-2">{item.prompt}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              activeSession.messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isEditingThis = editingMessageId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[94%] sm:max-w-[86%] rounded-2xl px-4 py-3 space-y-2 ${
                        isUser
                          ? 'bg-[#2A3890] text-white'
                          : 'bg-white border border-[#CBD5E1] text-[#2D3748] shadow-2xs'
                      }`}
                    >
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {msg.attachments.map((att) => (
                            <span
                              key={att.id}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${
                                isUser
                                  ? 'bg-white/15 text-white'
                                  : 'bg-[#F6F8FA] text-[#2D3748] border border-[#E2E8F0]'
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
                              aria-label="تعديل الرسالة"
                              className="w-full rounded-lg bg-white text-[#2D3748] p-2 text-sm focus:outline-none resize-none"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMessageId(null)}
                                className="px-2.5 py-1 rounded-lg bg-white/15 text-white text-xs cursor-pointer"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const trimmed = editingDraft.trim();
                                  if (!trimmed) return;
                                  setEditingMessageId(null);
                                  await onEditAndResend(msg.id, trimmed);
                                }}
                                className="px-3 py-1 rounded-lg bg-[#FF6F61] text-white text-xs font-bold cursor-pointer"
                              >
                                إرسال التعديل
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                            <div className="pt-1 flex items-center justify-end gap-2 opacity-80">
                              <button
                                type="button"
                                onClick={() => handleCopyText(msg.id, msg.content)}
                                aria-label="نسخ رسالتي"
                                className="inline-flex items-center gap-1 text-[11px] text-white/85 hover:text-white cursor-pointer"
                              >
                                {copiedMsgId === msg.id ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{copiedMsgId === msg.id ? 'تم النسخ' : 'نسخ'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isSending}
                                onClick={() => {
                                  setEditingMessageId(msg.id);
                                  setEditingDraft(msg.content);
                                }}
                                aria-label="تعديل وإعادة إرسال"
                                className="inline-flex items-center gap-1 text-[11px] text-white/85 hover:text-white disabled:opacity-40 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>تعديل</span>
                              </button>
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
                            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A3890]">
                              <Loader2 className="w-4 h-4 animate-spin text-[#FF6F61]" />
                              <span>AFH Nexus يكتب الإجابة...</span>
                            </div>
                          ) : null}

                          {msg.error && (
                            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                              {msg.error}
                            </p>
                          )}

                          <div className="pt-1.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyText(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#2A3890] cursor-pointer"
                              >
                                {copiedMsgId === msg.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#10B981]" />
                                    <span className="text-[#10B981]">تم النسخ</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>نسخ</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={isSending}
                                onClick={() => onRegenerateMessage(msg.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#2A3890] disabled:opacity-40 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>إعادة التوليد</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCopyText(`share-${msg.id}`, msg.content)}
                                aria-label="مشاركة الرد"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#2A3890] cursor-pointer"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>{copiedMsgId === `share-${msg.id}` ? 'نُسخ للمشاركة' : 'مشاركة'}</span>
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onMessageFeedback(msg.id, msg.feedback === 'up' ? null : 'up')
                                }
                                aria-pressed={msg.feedback === 'up'}
                                aria-label="إجابة مفيدة"
                                className={`p-1 rounded cursor-pointer ${
                                  msg.feedback === 'up'
                                    ? 'text-[#10B981] bg-[#10B981]/10'
                                    : 'text-slate-400 hover:text-[#2A3890]'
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
                                aria-label="إجابة غير دقيقة"
                                className={`p-1 rounded cursor-pointer ${
                                  msg.feedback === 'down'
                                    ? 'text-[#FF6F61] bg-[#FF6F61]/10'
                                    : 'text-slate-400 hover:text-[#2A3890]'
                                }`}
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>

                              {msg.content && (
                                <button
                                  type="button"
                                  onClick={() => onSpeakMessage(msg.id, msg.content)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#2A3890] cursor-pointer"
                                >
                                  {speakingMessageId === msg.id ? (
                                    <>
                                      <Square className="w-3 h-3 fill-current text-[#FF6F61]" />
                                      <span className="text-[#FF6F61]">إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3.5 h-3.5 text-[#FF6F61]" />
                                      <span>استماع</span>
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
                  <div className="rounded-2xl bg-white border border-[#CBD5E1] px-4 py-3 inline-flex items-center gap-2 text-xs font-semibold text-[#2A3890]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF6F61]" />
                    <span>AFH Nexus يجهز الإجابة...</span>
                  </div>
                </div>
              )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Multimodal Composer */}
        <div
          className={`px-3 sm:px-6 pt-2 bg-white border-t border-[#CBD5E1] shrink-0 ${
            layoutMode === 'mobile' ? 'pb-20' : 'pb-3'
          }`}
        >
          <div className="max-w-3xl mx-auto space-y-2 relative">
            {(chatError || voiceError || fileAlert) && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-xs text-red-700 flex items-center gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{chatError || voiceError || fileAlert}</span>
              </p>
            )}

            {(webSearchEnabled || forceVideoMode || codeAssistEnabled) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {webSearchEnabled && (
                  <button
                    type="button"
                    onClick={onToggleWebSearch}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2A3890]/10 border border-[#2A3890]/25 text-[11px] font-bold text-[#2A3890] cursor-pointer"
                  >
                    <Globe className="w-3 h-3 text-[#FF6F61]" />
                    <span>بحث الويب مفعّل</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {codeAssistEnabled && (
                  <button
                    type="button"
                    onClick={onToggleCodeAssist}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2A3890]/10 border border-[#2A3890]/25 text-[11px] font-bold text-[#2A3890] cursor-pointer"
                  >
                    <Code2 className="w-3 h-3 text-[#FF6F61]" />
                    <span>مساعد برمجي مفعّل</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {forceVideoMode && (
                  <button
                    type="button"
                    onClick={() => setForceVideoMode(false)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF6F61]/15 border border-[#FF6F61]/40 text-[11px] font-bold text-[#2A3890] cursor-pointer"
                  >
                    <Film className="w-3 h-3 text-[#FF6F61]" />
                    <span>توليد مشاهد فيديو تلقائي</span>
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] px-2.5 py-1 text-[11px] text-[#2D3748]"
                  >
                    <Paperclip className="w-3 h-3 text-[#FF6F61]" />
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
                      aria-label={`إزالة ${att.name}`}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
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
                aria-label="قائمة أدوات الذكاء الاصطناعي"
                className="rounded-xl border border-[#CBD5E1] bg-white shadow-lg p-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowToolsMenu(false);
                    onOpenImagesWorkspace(composerText.trim() || undefined);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>إنشاء صورة</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setForceVideoMode((v) => !v);
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>إنشاء فيديو</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleWebSearch();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>بحث الويب</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleCodeAssist();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>مساعد برمجي</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleTemporaryChat();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>{isTemporaryChat ? 'إلغاء المؤقتة' : 'محادثة مؤقتة'}</span>
                </button>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#CBD5E1] bg-[#F6F8FA] focus-within:border-[#2A3890] focus-within:bg-white transition-colors p-2 space-y-2"
            >
              <textarea
                rows={2}
                value={composerText}
                onChange={(e) => onChangeComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="اسأل AFH Nexus أي سؤال، اطلب كوداً، أرفق ملف PDF/صورة/صوت، أو اطلب إنشاء فيديو..."
                aria-label="رسالة المحادثة مع AFH Nexus"
                className="w-full bg-transparent px-2 py-1 text-sm text-[#2D3748] placeholder:text-slate-400 focus:outline-none resize-none"
              />

              <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#E2E8F0]">
                <div className="flex items-center gap-1 min-w-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,application/pdf,audio/*,video/*,.txt,.md,.csv,.json,.doc,.docx"
                    onChange={handleFilesSelected}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="إرفاق ملفات (بحد أقصى 10 ميجابايت)"
                    aria-label="إرفاق ملفات"
                    className="inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-xs font-semibold text-[#2D3748] cursor-pointer shrink-0 transition-colors"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-[#2A3890]" />
                    <span className="hidden sm:inline">ملفات</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowToolsMenu((s) => !s)}
                    aria-expanded={showToolsMenu}
                    aria-label="أدوات الذكاء الاصطناعي"
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      showToolsMenu
                        ? 'border-[#FF6F61] bg-[#FF6F61]/12 text-[#2A3890]'
                        : 'border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-[#2D3748]'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span className="hidden sm:inline">الأدوات</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleDictation}
                    aria-pressed={isDictating}
                    aria-label="إملاء صوتي بالمايك"
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      isDictating
                        ? 'border-[#FF6F61] bg-[#FF6F61]/15 text-[#2A3890] animate-pulse'
                        : 'border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-[#2D3748]'
                    }`}
                  >
                    {isDictating ? (
                      <MicOff className="w-3.5 h-3.5 text-[#FF6F61]" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#2A3890]" />
                    )}
                    <span className="hidden sm:inline">{isDictating ? 'إيقاف المايك' : 'المايك'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={liveState === 'idle' ? onStartLiveVoice : onStopLiveVoice}
                    aria-pressed={liveState !== 'idle'}
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      liveState !== 'idle'
                        ? 'border-[#2A3890] bg-[#2A3890] text-white'
                        : 'border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-[#2D3748]'
                    }`}
                  >
                    <AudioLines
                      className={`w-3.5 h-3.5 ${
                        liveState !== 'idle' ? 'text-[#10B981]' : 'text-[#FF6F61]'
                      }`}
                    />
                    <span className="sm:hidden">{liveState === 'idle' ? 'لايف' : 'إيقاف'}</span>
                    <span className="hidden sm:inline">
                      {liveState === 'idle' ? 'تحدث لايف' : 'إيقاف لايف'}
                    </span>
                  </button>
                </div>

                {isSending ? (
                  <button
                    type="button"
                    onClick={onStopGeneration}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-4 rounded-xl bg-[#FF6F61] hover:bg-[#e85d50] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>إيقاف</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!composerText.trim() && attachments.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-4 rounded-xl bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>إرسال</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
