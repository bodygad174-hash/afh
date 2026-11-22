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
import {
  FALLBACK_AFH_LOGO_PATH,
  OFFICIAL_AFH_LOGO_PATH,
} from '../data/presets';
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
  brandLogoDataUrl?: string;
  isMobileDrawerOpen?: boolean;
  onCloseMobileDrawer?: () => void;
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
  brandLogoDataUrl,
  isMobileDrawerOpen = false,
  onCloseMobileDrawer,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [fileAlert, setFileAlert] = useState<string | null>(null);
  const [forceVideoMode, setForceVideoMode] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [logoSrc, setLogoSrc] = useState(brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH);

  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const effectiveLogo = brandLogoDataUrl || logoSrc;

  useEffect(() => {
    if (activeSession.messages.length === 0 && !isSending) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.messages.length, isSending]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q
      ? sessions.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.messages.some((m) => m.content.toLowerCase().includes(q))
        )
      : sessions;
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

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const heroShortcuts: QuickShortcut[] = [
    {
      icon: ImageIcon,
      title: 'إنشاء صورة',
      subtitle: 'تصميم صور بالذكاء الاصطناعي بأبعاد متعددة',
      accentColor: '#13879A',
      onSelect: () => onOpenImagesWorkspace(),
    },
    {
      icon: Film,
      title: 'إنشاء فيديو',
      subtitle: 'توليد مشاهد متصلة وتعليق صوتي متزامن',
      accentColor: '#FF6F61',
      onSelect: () => {
        setForceVideoMode(true);
        onSendMessage(
          'أنشئ فيديو احترافي من 5 مشاهد يعرّف بمنصة ذكاء اصطناعي متكاملة لإنتاج المحتوى وتحليل البيانات.',
          [],
          { forceVideo: true }
        );
      },
    },
    {
      icon: FileText,
      title: 'كتابة مقال',
      subtitle: 'صياغة مقالات منظمة ومحاور واضحة بالعربية',
      accentColor: '#1746D1',
      onSelect: () =>
        onSendMessage(
          'اكتب مقالاً احترافياً منظماً بعناوين فرعية واضحة حول مستقبل أدوات الذكاء الاصطناعي في صناعة المحتوى.',
          [],
          {}
        ),
    },
    {
      icon: LayoutList,
      title: 'إعداد مخطط مشاهد',
      subtitle: 'تنظيم اللقطات والجمل المتزامنة قبل التصدير',
      accentColor: '#2A3890',
      onSelect: () => onOpenStoryboard(),
    },
  ];

  const desktopQuickTools = [
    {
      label: 'إنشاء صورة',
      hint: 'توليد صور احترافية',
      icon: ImageIcon,
      color: '#13879A',
      onClick: () => onOpenImagesWorkspace(),
    },
    {
      label: 'إنشاء فيديو',
      hint: `${sceneCount} مشاهد حالياً`,
      icon: Clapperboard,
      color: '#FF6F61',
      onClick: onOpenProductionView,
    },
    {
      label: 'مخطط مشاهد',
      hint: 'ترتيب ومزامنة اللقطات',
      icon: LayoutList,
      color: '#1746D1',
      onClick: onOpenStoryboard,
    },
    {
      label: 'تحليل ملف',
      hint: 'PDF أو صورة أو صوت',
      icon: FileSearch,
      color: '#00BFB2',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      label: 'المشاريع السحابية',
      hint: 'حفظ واستعادة المشاريع',
      icon: FolderKanban,
      color: '#2A3890',
      onClick: onOpenCloudProjects,
    },
  ];

  return (
    <div
      data-testid="afh-ai-chat-workspace"
      className="flex-1 flex min-h-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1120] relative"
    >
      {/* Mobile/Tablet Slide-over Sessions Drawer */}
      {layoutMode !== 'desktop' && isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex">
          <div
            style={{ backgroundColor: 'var(--afh-navy)' }}
            className="w-[285px] max-w-[85vw] h-full shadow-2xl border-e border-white/10 text-white flex flex-col"
          >
            <div className="p-3.5 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={effectiveLogo}
                  alt="AFH AI"
                  onError={() => setLogoSrc(FALLBACK_AFH_LOGO_PATH)}
                  className="w-12 h-8 object-contain rounded-lg bg-white p-0.5 shrink-0"
                />
                <div className="min-w-0">
                  <p dir="ltr" className="text-sm font-extrabold text-white text-right">
                    AFH AI
                  </p>
                  <p className="text-[11px] text-[#00BFB2] font-semibold">سجل المحادثات</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label="إغلاق القائمة"
                className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-white/10 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onNewChat();
                  onCloseMobileDrawer?.();
                }}
                style={{ backgroundColor: 'var(--afh-blue)' }}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#00BFB2]" />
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
                  className="w-full rounded-lg border border-white/15 bg-white/10 ps-8 pe-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-[#00BFB2] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1">
              {filteredSessions.map((session) => {
                const isActive = session.id === activeSession.id;
                const isRenaming = renamingSessionId === session.id;
                const isConfirming = confirmDeleteId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs ${
                      isActive ? 'bg-[#13879A]/30 text-white font-bold' : 'text-slate-200 hover:bg-white/8'
                    }`}
                  >
                    {isRenaming ? (
                      <div className="flex-1 flex items-center gap-1 min-w-0">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          autoFocus
                          className="flex-1 min-w-0 rounded bg-[#0B2036] border border-[#00BFB2] px-1.5 py-0.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onRenameSession(session.id, renameDraft.trim() || session.title);
                            setRenamingSessionId(null);
                          }}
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
                            onCloseMobileDrawer?.();
                          }}
                          className="flex-1 text-start truncate cursor-pointer"
                        >
                          {session.title || 'محادثة جديدة'}
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePinSession(session.id)}
                            aria-label="تثبيت"
                            className="p-1 text-slate-300 cursor-pointer"
                          >
                            {session.isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingSessionId(session.id);
                              setRenameDraft(session.title || '');
                            }}
                            aria-label="إعادة تسمية"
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
                              حذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(session.id)}
                              aria-label="حذف"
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
          </div>
          <button
            type="button"
            aria-label="إغلاق القائمة الجانبية"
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
            style={{ backgroundColor: 'var(--afh-royal)' }}
            className="mx-3 sm:mx-6 mt-3 rounded-xl border border-white/15 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm shrink-0"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  liveState === 'thinking' ? 'bg-[#FF6F61]' : 'bg-[#10B981]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold flex items-center gap-2">
                  <span>
                    {liveState === 'listening'
                      ? 'تحدث لايف: أستمع إليك الآن...'
                      : liveState === 'thinking'
                        ? 'AFH AI يفكر في الرد...'
                        : 'AFH AI يتحدث الآن...'}
                  </span>
                  {liveState === 'listening' && (
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-0.5 h-3"
                    >
                      {[0.2, 0.45, 0.7, 0.45].map((threshold, idx) => (
                        <span
                          key={idx}
                          className="w-1 rounded-full bg-[#00BFB2] transition-all duration-100"
                          style={{
                            height: `${Math.max(25, Math.min(100, Math.round((micLevel > threshold ? micLevel : 0.25) * 100)))}%`,
                          }}
                        />
                      ))}
                    </span>
                  )}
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

        {/* Messages or Welcome Hero */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-5">
          <div className="max-w-3xl mx-auto space-y-4">
            {activeSession.messages.length === 0 ? (
              <div className="space-y-5 py-2 sm:py-5">
                {/* Prominent AFH AI Brand Hero Card */}
                <section
                  data-testid="afh-hero-card"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--afh-navy) 0%, var(--afh-royal) 55%, var(--afh-turquoise) 100%)',
                  }}
                  className="rounded-2xl p-5 sm:p-7 text-white shadow-lg border border-white/15 relative overflow-hidden"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    <div className="w-36 sm:w-44 aspect-[3/2] rounded-2xl bg-white p-1 border border-white/25 overflow-hidden flex items-center justify-center shrink-0 shadow-md">
                      <img
                        src={effectiveLogo}
                        alt="شعار AFH AI الرسمي"
                        onError={() => setLogoSrc(FALLBACK_AFH_LOGO_PATH)}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 text-center sm:text-start space-y-2">
                      <div className="inline-flex items-center gap-2">
                        <span
                          dir="ltr"
                          className="text-xl sm:text-2xl font-extrabold tracking-tight text-white"
                        >
                          AFH AI
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#00BFB2]/20 border border-[#00BFB2]/50 text-[#00BFB2] text-[11px] font-bold">
                          ذكاء اصطناعي
                        </span>
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                        منصة متكاملة للمحادثة، توليد الصور، وإنتاج الفيديو بالذكاء الاصطناعي
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-100/90 leading-relaxed max-w-xl">
                        ابدأ بطلب نصي أو ملف مرفق أو اختر أحد الاختصارات التالية لبناء المحتوى والمشاهد والصور بجودة عالية.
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
                        className="group p-4 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-[#162033] hover:border-[#13879A] dark:hover:border-[#00BFB2] hover:shadow-sm transition-all text-start flex items-start gap-3 cursor-pointer"
                      >
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-2xs"
                          style={{ backgroundColor: card.accentColor }}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs sm:text-sm font-extrabold text-[#2A3890] dark:text-white group-hover:text-[#1746D1] dark:group-hover:text-[#00BFB2]">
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
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      style={isUser ? { backgroundColor: 'var(--afh-royal)' } : undefined}
                      className={`max-w-[94%] sm:max-w-[86%] rounded-2xl px-4 py-3 space-y-2 ${
                        isUser
                          ? 'text-white shadow-xs'
                          : 'bg-white dark:bg-[#162033] border border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-100 shadow-2xs'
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
                                  : 'bg-[#F6F8FA] dark:bg-slate-800 text-[#2D3748] dark:text-slate-200 border border-[#E2E8F0] dark:border-slate-700'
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
                            <div className="pt-1 flex items-center justify-end gap-2 opacity-85">
                              <button
                                type="button"
                                onClick={() => handleCopyText(msg.id, msg.content)}
                                aria-label="نسخ رسالتي"
                                className="inline-flex items-center gap-1 text-[11px] text-white/85 hover:text-white cursor-pointer"
                              >
                                {copiedMsgId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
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
                            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A3890] dark:text-[#00BFB2]">
                              <Loader2 className="w-4 h-4 animate-spin text-[#13879A]" />
                              <span>AFH AI يكتب الإجابة...</span>
                            </div>
                          ) : null}

                          {msg.error && (
                            <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-2.5 py-1.5">
                              {msg.error}
                            </p>
                          )}

                          <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyText(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#2A3890] dark:hover:text-[#00BFB2] cursor-pointer"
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
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#2A3890] dark:hover:text-[#00BFB2] disabled:opacity-40 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>إعادة التوليد</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCopyText(`share-${msg.id}`, msg.content)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#2A3890] dark:hover:text-[#00BFB2] cursor-pointer"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>{copiedMsgId === `share-${msg.id}` ? 'نُسخ' : 'مشاركة'}</span>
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
                                    : 'text-slate-400 hover:text-[#2A3890] dark:hover:text-[#00BFB2]'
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
                                    : 'text-slate-400 hover:text-[#2A3890] dark:hover:text-[#FF6F61]'
                                }`}
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>

                              {msg.content && (
                                <button
                                  type="button"
                                  onClick={() => onSpeakMessage(msg.id, msg.content)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#2A3890] dark:hover:text-[#00BFB2] cursor-pointer"
                                >
                                  {speakingMessageId === msg.id ? (
                                    <>
                                      <Square className="w-3 h-3 fill-current text-[#FF6F61]" />
                                      <span className="text-[#FF6F61]">إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3.5 h-3.5 text-[#13879A]" />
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
                  <div className="rounded-2xl bg-white dark:bg-[#162033] border border-[#CBD5E1] dark:border-slate-700 px-4 py-3 inline-flex items-center gap-2 text-xs font-semibold text-[#2A3890] dark:text-[#00BFB2]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#13879A]" />
                    <span>AFH AI يجهز الإجابة...</span>
                  </div>
                </div>
              )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Multimodal Composer */}
        <div
          className={`px-3 sm:px-6 pt-2.5 bg-white dark:bg-[#0F1B2E] border-t border-[#CBD5E1] dark:border-slate-800 shrink-0 ${
            layoutMode === 'mobile' ? 'pb-20' : 'pb-3'
          }`}
        >
          <div className="max-w-3xl mx-auto space-y-2 relative">
            {(isDictating || isTranscribing) && liveState === 'idle' && (
              <div
                role="status"
                className="rounded-lg bg-[#2A3890]/8 dark:bg-[#13879A]/15 border border-[#13879A]/35 px-3 py-1.5 text-xs text-[#2A3890] dark:text-[#00BFB2] flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  {isTranscribing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#13879A]" />
                      <span>جاري تحويل الصوت إلى نص...</span>
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-[#FF6F61] animate-pulse" />
                      <span>{liveTranscript || 'الميكروفون يستمع الآن... تحدّث ثم اضغط إيقاف'}</span>
                    </>
                  )}
                </span>
                {isDictating && !isTranscribing && (
                  <button
                    type="button"
                    onClick={onToggleDictation}
                    className="px-2 py-0.5 rounded bg-[#FF6F61] text-white text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    إيقاف وتحويل
                  </button>
                )}
              </div>
            )}

            {(chatError || voiceError || fileAlert) && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs text-red-700 dark:text-red-300 flex items-center gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="border-[#626060]">{chatError || voiceError || fileAlert}</span>
              </p>
            )}

            {(webSearchEnabled || forceVideoMode || codeAssistEnabled || isTemporaryChat) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {webSearchEnabled && (
                  <button
                    type="button"
                    onClick={onToggleWebSearch}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#13879A]/12 border border-[#13879A]/30 text-[11px] font-bold text-[#13879A] dark:text-[#00BFB2] cursor-pointer"
                  >
                    <Globe className="w-3 h-3" />
                    <span>بحث الويب مفعّل</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {codeAssistEnabled && (
                  <button
                    type="button"
                    onClick={onToggleCodeAssist}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2A3890]/12 border border-[#2A3890]/30 text-[11px] font-bold text-[#2A3890] dark:text-sky-300 cursor-pointer"
                  >
                    <Code2 className="w-3 h-3" />
                    <span>مساعد برمجي مفعّل</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {forceVideoMode && (
                  <button
                    type="button"
                    onClick={() => setForceVideoMode(false)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF6F61]/15 border border-[#FF6F61]/40 text-[11px] font-bold text-[#2A3890] dark:text-[#FF6F61] cursor-pointer"
                  >
                    <Film className="w-3 h-3 text-[#FF6F61]" />
                    <span>توليد مشاهد فيديو تلقائي</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {isTemporaryChat && (
                  <button
                    type="button"
                    onClick={onToggleTemporaryChat}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[11px] font-bold text-[#2D3748] dark:text-slate-300 cursor-pointer"
                  >
                    <Clock className="w-3 h-3 text-[#FF6F61]" />
                    <span>محادثة مؤقتة</span>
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 px-2.5 py-1 text-[11px] text-[#2D3748] dark:text-slate-200"
                  >
                    <Paperclip className="w-3 h-3 text-[#13879A]" />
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
                aria-label="قائمة أدوات الذكاء الاصطناعي"
                className="rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-[#162033] shadow-lg p-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowToolsMenu(false);
                    onOpenImagesWorkspace(composerText.trim() || undefined);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] dark:text-slate-100 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#13879A]" />
                  <span>إنشاء صورة</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setForceVideoMode((v) => !v);
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] dark:text-slate-100 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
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
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] dark:text-slate-100 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-[#1746D1]" />
                  <span>بحث الويب</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleCodeAssist();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] dark:text-slate-100 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#00BFB2]" />
                  <span>مساعد برمجي</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleTemporaryChat();
                    setShowToolsMenu(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#2A3890] dark:text-slate-100 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>{isTemporaryChat ? 'إلغاء المؤقتة' : 'محادثة مؤقتة'}</span>
                </button>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-[#162033] focus-within:border-[#13879A] focus-within:bg-white dark:focus-within:bg-[#1A263D] transition-colors p-2.5 space-y-2"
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
                placeholder="اسأل AFH AI أي سؤال، اطلب كوداً، أرفق ملف PDF/صورة/صوت، أو اطلب إنشاء فيديو..."
                aria-label="رسالة المحادثة مع AFH AI"
                className="w-full bg-transparent px-2 py-1 text-sm text-[#2D3748] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none"
              />

              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-[#E2E8F0] dark:border-slate-700">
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
                    className="inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#13879A] text-xs font-semibold text-[#2D3748] dark:text-slate-200 cursor-pointer shrink-0 transition-colors"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-[#13879A]" />
                    <span className="hidden sm:inline">ملفات</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowToolsMenu((s) => !s)}
                    aria-expanded={showToolsMenu}
                    aria-label="أدوات الذكاء الاصطناعي"
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      showToolsMenu
                        ? 'border-[#13879A] bg-[#13879A]/12 text-[#2A3890] dark:text-[#00BFB2]'
                        : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#13879A] text-[#2D3748] dark:text-slate-200'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span className="hidden sm:inline">الأدوات</span>
                  </button>

                  <button
                    type="button"
                    disabled={isTranscribing}
                    onClick={onToggleDictation}
                    aria-pressed={isDictating}
                    aria-label="إملاء صوتي بالمايك"
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                      isDictating
                        ? 'border-[#FF6F61] bg-[#FF6F61] text-white'
                        : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#13879A] text-[#2D3748] dark:text-slate-200'
                    }`}
                  >
                    {isTranscribing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#13879A]" />
                    ) : isDictating ? (
                      <MicOff className="w-3.5 h-3.5 text-white" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#2A3890] dark:text-sky-300" />
                    )}
                    <span className={isDictating || isTranscribing ? 'inline' : 'hidden sm:inline'}>
                      {isTranscribing ? 'جاري التحويل...' : isDictating ? 'إيقاف المايك' : 'المايك'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={liveState === 'idle' ? onStartLiveVoice : onStopLiveVoice}
                    aria-pressed={liveState !== 'idle'}
                    className={`inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      liveState !== 'idle'
                        ? 'border-[#10B981] bg-[#10B981] text-white'
                        : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#13879A] text-[#2D3748] dark:text-slate-200'
                    }`}
                  >
                    <AudioLines
                      className={`w-3.5 h-3.5 ${
                        liveState !== 'idle' ? 'text-white' : 'text-[#00BFB2]'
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
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 sm:px-4 rounded-xl bg-[#FF6F61] hover:bg-[#e85d50] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>إيقاف</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!composerText.trim() && attachments.length === 0}
                    style={{ backgroundColor: 'var(--afh-royal)' }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 sm:px-4 rounded-xl hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition-all cursor-pointer shrink-0"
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

      {/* Desktop Secondary Right/End Quick Tools Side Panel */}
      {layoutMode === 'desktop' && (
        <aside
          data-testid="desktop-quick-tools-panel"
          aria-label="لوحة الأدوات الجانبية"
          className="hidden xl:flex w-[268px] shrink-0 border-s border-[#CBD5E1] dark:border-slate-800 bg-white dark:bg-[#0F1B2E] flex-col overflow-y-auto p-4 gap-4"
        >
          <div className="space-y-1 pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
            <h3 className="text-xs font-extrabold text-[#2A3890] dark:text-[#00BFB2]">
              لوحة الأدوات الجانبية
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              وصول مباشر لأدوات الإنتاج والتحليل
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
                  className="w-full p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F6F8FA] dark:bg-[#162033] hover:border-[#13879A] dark:hover:border-[#00BFB2] text-start flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <span
                    className="w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: tool.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#2A3890] dark:text-white truncate">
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

          <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2 mt-auto">
            <button
              type="button"
              onClick={onOpenTemplates}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#13879A] text-xs font-semibold text-[#2D3748] dark:text-slate-200 cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#13879A]" />
              <span>القوالب الجاهزة</span>
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#13879A] text-xs font-semibold text-[#2D3748] dark:text-slate-200 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#1746D1]" />
              <span>المساعدة والدعم</span>
            </button>

            <button
              type="button"
              onClick={onResetProject}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold text-red-600 dark:text-red-400 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة تعيين (0 مشاهد)</span>
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};
