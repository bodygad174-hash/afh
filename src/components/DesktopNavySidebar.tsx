import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Brain,
  Check,
  ChevronDown,
  ChevronLeft,
  Clock,
  Download,
  Edit3,
  FolderKanban,
  History,
  Home,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  MessageSquarePlus,
  Pin,
  PinOff,
  Search,
  Settings,
  Shield,
  Trash2,
  Video,
} from 'lucide-react';
import { TRANSLATIONS, type UILanguage } from '../i18n/translations';
import type { ChatSession, WorkspaceSection } from '../types/studio';
import { groupChatSessionsByDate, type ChatHistoryFilter } from '../utils/chatHelpers';
import { AFHLogo } from './AFHLogo';

interface DesktopNavySidebarProps {
  language: UILanguage;
  workspaceView: WorkspaceSection;
  onChangeWorkspaceView: (view: WorkspaceSection) => void;
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onTogglePinSession: (id: string) => void;
  onToggleArchiveSession?: (id: string) => void;
  onRenameSession: (id: string, title: string) => void;
  sceneCount: number;
  isAdmin: boolean;
  onOpenStoryboard: () => void;
  onOpenCloudProjects: () => void;
  onOpenProjectsMemory?: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
}

export const DesktopNavySidebar: React.FC<DesktopNavySidebarProps> = ({
  language,
  workspaceView,
  onChangeWorkspaceView,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onTogglePinSession,
  onToggleArchiveSession,
  onRenameSession,
  sceneCount,
  isAdmin,
  onOpenStoryboard,
  onOpenCloudProjects,
  onOpenProjectsMemory,
  onOpenExport,
  onOpenSettings,
}) => {
  const [historyOpen, setHistoryOpen] = useState(true);
  const [historyFilter, setHistoryFilter] = useState<ChatHistoryFilter>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isAr = language === 'ar';
  const copy = TRANSLATIONS[language];

  const groupedSessions = useMemo(
    () =>
      groupChatSessionsByDate(sessions, {
        filter: historyFilter,
        searchQuery,
        language,
      }),
    [sessions, historyFilter, searchQuery, language]
  );

  const archivedCount = useMemo(
    () => sessions.filter((s) => Boolean(s.isArchived)).length,
    [sessions]
  );

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    badge?: string;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: copy.nav.home,
      icon: Home,
      active: workspaceView === 'home',
      onClick: () => onChangeWorkspaceView('home'),
    },
    {
      id: 'chat',
      label: copy.nav.chat,
      icon: MessageSquare,
      active: workspaceView === 'chat',
      onClick: () => onChangeWorkspaceView('chat'),
    },
    {
      id: 'images',
      label: copy.nav.images,
      icon: ImageIcon,
      active: workspaceView === 'images',
      onClick: () => onChangeWorkspaceView('images'),
    },
    {
      id: 'video',
      label: copy.nav.video,
      icon: Video,
      active: workspaceView === 'production',
      badge: sceneCount > 0 ? String(sceneCount) : undefined,
      onClick: () => onChangeWorkspaceView('production'),
    },
    {
      id: 'scenes',
      label: isAr ? 'مخطط المشاهد' : 'Storyboard',
      icon: Layers,
      active: false,
      onClick: onOpenStoryboard,
    },
    {
      id: 'projects',
      label: isAr ? 'المشاريع' : 'Projects',
      icon: FolderKanban,
      active: false,
      onClick: onOpenCloudProjects,
    },
    ...(onOpenProjectsMemory
      ? [
          {
            id: 'memory',
            label: isAr ? 'المشاريع الذكية والذاكرة' : 'AI Projects & Memory',
            icon: Brain,
            active: false,
            onClick: onOpenProjectsMemory,
          },
        ]
      : []),
    {
      id: 'export',
      label: isAr ? 'تصدير الفيديو' : 'Export',
      icon: Download,
      active: false,
      onClick: onOpenExport,
    },
    ...(isAdmin
      ? [
          {
            id: 'admin',
            label: copy.nav.admin,
            icon: Shield,
            active: workspaceView === 'admin',
            onClick: () => onChangeWorkspaceView('admin'),
          },
        ]
      : []),
  ];

  return (
    <aside
      data-testid="desktop-navy-sidebar"
      aria-label={isAr ? 'الشريط الجانبي الرئيسي لـ AFH AI' : 'AFH AI Navigation Sidebar'}
      className="w-[264px] shrink-0 bg-[#080D19] text-[#F5F8FF] flex flex-col min-h-0 border-e border-slate-800/90 select-none"
    >
      {/* Official AFH AI SVG Logo */}
      <div className="px-4 py-3.5 border-b border-slate-800/80 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => onChangeWorkspaceView('home')}
          className="cursor-pointer text-start"
        >
          <AFHLogo variant="horizontal" size="md" tone="dark" subtitle={copy.slogan} />
        </button>
      </div>

      {/* Primary Action: New Chat */}
      <div className="p-3 border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={onNewChat}
          className="w-full min-h-[42px] px-3 rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
        >
          <MessageSquarePlus className="w-4 h-4 text-[#00D5FF]" />
          <span>{copy.chat.newChat}</span>
        </button>
      </div>

      {/* Workspace Navigation */}
      <nav
        aria-label={isAr ? 'أقسام المنصة' : 'Platform Sections'}
        className="px-2.5 py-2.5 space-y-0.5 border-b border-slate-800/80 shrink-0"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`desktop-nav-${item.id}`}
              onClick={item.onClick}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                item.active
                  ? 'bg-[#101A30] text-[#00D5FF] border border-[#00D5FF]/30'
                  : 'text-slate-300 hover:bg-[#101A30]/70 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    item.active ? 'text-[#00E6C7]' : 'text-[#1677FF]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && (
                <span className="font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#1677FF]/25 text-[#00D5FF]">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Collapsible Chat History + Date Grouping + Archive Filter */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="px-3.5 py-2 flex items-center justify-between text-[11px] font-bold text-slate-300 shrink-0">
          <button
            type="button"
            onClick={() => setHistoryOpen((o) => !o)}
            aria-expanded={historyOpen}
            className="flex items-center gap-1.5 hover:text-white cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#00D5FF]" />
            <span>
              {isAr
                ? `السجل (${sessions.length - archivedCount})`
                : `History (${sessions.length - archivedCount})`}
            </span>
            {historyOpen ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {historyOpen && (
          <div className="flex-1 min-h-0 flex flex-col px-2.5 pb-2 gap-2 overflow-hidden">
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#101A30] border border-slate-800 shrink-0">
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
                  data-testid={`sidebar-history-filter-${tab.id}`}
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`py-1 px-1.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer truncate ${
                    historyFilter === tab.id
                      ? 'bg-[#1677FF] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative shrink-0">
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

            <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-0.5">
              {groupedSessions.map((group) => (
                <div key={group.key} className="space-y-1">
                  <p className="px-2 text-[10px] font-bold text-slate-400 tracking-wide">
                    {group.label}
                  </p>
                  {group.sessions.map((session) => {
                    const isActive = session.id === activeSessionId && workspaceView === 'chat';
                    const isRenaming = renamingId === session.id;
                    const isConfirming = confirmDeleteId === session.id;
                    return (
                      <div
                        key={session.id}
                        data-testid={`sidebar-session-${session.id}`}
                        className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                          isActive
                            ? 'bg-[#1677FF]/20 text-white font-bold border border-[#00D5FF]/40'
                            : 'text-slate-300 hover:bg-[#101A30]'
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
                                  setRenamingId(null);
                                } else if (e.key === 'Escape') {
                                  setRenamingId(null);
                                }
                              }}
                              autoFocus
                              aria-label={isAr ? 'تعديل العنوان' : 'Rename conversation'}
                              className="flex-1 min-w-0 rounded border border-[#00D5FF] bg-[#080D19] px-1.5 py-0.5 text-xs text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onRenameSession(session.id, renameDraft.trim() || session.title);
                                setRenamingId(null);
                              }}
                              aria-label={isAr ? 'حفظ' : 'Save'}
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
                                onChangeWorkspaceView('chat');
                                setConfirmDeleteId(null);
                              }}
                              className="flex-1 text-start truncate flex items-center gap-1.5 min-w-0 cursor-pointer"
                            >
                              {session.isTemporary && (
                                <Clock className="w-3 h-3 text-[#875BFF] shrink-0" />
                              )}
                              <span className="truncate">{session.title || copy.chat.newChat}</span>
                            </button>

                            <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => onTogglePinSession(session.id)}
                                aria-label={session.isPinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin') : (isAr ? 'تثبيت' : 'Pin')}
                                className={`p-1 rounded cursor-pointer ${
                                  session.isPinned ? 'text-[#00E6C7]' : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {session.isPinned ? (
                                  <PinOff className="w-3 h-3" />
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
                                        ? 'استعادة من الأرشيف'
                                        : 'Unarchive'
                                      : isAr
                                        ? 'أرشفة المحادثة'
                                        : 'Archive'
                                  }
                                  title={
                                    session.isArchived
                                      ? isAr
                                        ? 'استعادة من الأرشيف'
                                        : 'Unarchive'
                                      : isAr
                                        ? 'أرشفة المحادثة'
                                        : 'Archive'
                                  }
                                  className="p-1 rounded text-slate-400 hover:text-[#00D5FF] cursor-pointer"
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
                                  setRenamingId(session.id);
                                  setRenameDraft(session.title || '');
                                }}
                                aria-label={isAr ? 'إعادة تسمية' : 'Rename'}
                                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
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
                                  className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  {isAr ? 'حذف' : 'Delete'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(session.id)}
                                  aria-label={isAr ? 'حذف' : 'Delete'}
                                  className="p-1 rounded text-slate-400 hover:text-red-400 cursor-pointer"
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

              {groupedSessions.length === 0 && (
                <p className="text-center text-[11px] text-slate-400 py-4">
                  {copy.chat.noHistoryMatch}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Pinned Settings */}
      <div className="p-3 border-t border-slate-800/80 shrink-0">
        <button
          type="button"
          data-testid="desktop-nav-settings"
          onClick={onOpenSettings}
          className="w-full min-h-[40px] px-3 rounded-xl bg-[#101A30] hover:bg-[#101A30]/80 border border-slate-800 text-xs font-bold text-[#F5F8FF] flex items-center gap-2.5 transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[#00D5FF]" />
          <span>{isAr ? 'الإعدادات والتخصيص' : 'Settings & Identity'}</span>
        </button>
      </div>
    </aside>
  );
};
