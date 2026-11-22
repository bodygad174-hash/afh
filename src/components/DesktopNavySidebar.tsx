import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Clapperboard,
  Clock,
  Download,
  Edit3,
  FolderKanban,
  History,
  Image as ImageIcon,
  Layers,
  MessageSquarePlus,
  Pin,
  PinOff,
  Search,
  Settings,
  Trash2,
  Video,
} from 'lucide-react';
import { FALLBACK_AFH_LOGO_PATH, OFFICIAL_AFH_LOGO_PATH } from '../data/presets';
import type { ChatSession, WorkspaceSection } from '../types/studio';

interface DesktopNavySidebarProps {
  workspaceView: WorkspaceSection;
  onChangeWorkspaceView: (view: WorkspaceSection) => void;
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onTogglePinSession: (id: string) => void;
  onRenameSession: (id: string, title: string) => void;
  sceneCount: number;
  onOpenStoryboard: () => void;
  onOpenCloudProjects: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  brandLogoDataUrl?: string;
}

export const DesktopNavySidebar: React.FC<DesktopNavySidebarProps> = ({
  workspaceView,
  onChangeWorkspaceView,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onTogglePinSession,
  onRenameSession,
  sceneCount,
  onOpenStoryboard,
  onOpenCloudProjects,
  onOpenExport,
  onOpenSettings,
  brandLogoDataUrl,
}) => {
  const [logoSrc, setLogoSrc] = useState(brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const effectiveLogo = brandLogoDataUrl || logoSrc;

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? sessions.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.messages.some((m) => m.content.toLowerCase().includes(q))
        )
      : sessions;
    return [...list].sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
  }, [sessions, searchQuery]);

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    badge?: string;
    onClick: () => void;
  }> = [
    {
      id: 'scenes',
      label: 'المشاهد',
      icon: Layers,
      active: false,
      badge: sceneCount > 0 ? String(sceneCount) : undefined,
      onClick: onOpenStoryboard,
    },
    {
      id: 'images',
      label: 'الصور',
      icon: ImageIcon,
      active: workspaceView === 'images',
      onClick: () => onChangeWorkspaceView('images'),
    },
    {
      id: 'video',
      label: 'الفيديو',
      icon: Video,
      active: workspaceView === 'production',
      badge: sceneCount > 0 ? String(sceneCount) : undefined,
      onClick: () => onChangeWorkspaceView('production'),
    },
    {
      id: 'projects',
      label: 'المشاريع',
      icon: FolderKanban,
      active: false,
      onClick: onOpenCloudProjects,
    },
    {
      id: 'export',
      label: 'التصدير',
      icon: Download,
      active: false,
      onClick: onOpenExport,
    },
  ];

  return (
    <aside
      data-testid="desktop-navy-sidebar"
      aria-label="الشريط الجانبي الرئيسي لـ AFH AI"
      style={{ backgroundColor: 'var(--afh-navy)' }}
      className="w-[264px] shrink-0 text-white flex flex-col min-h-0 border-e border-white/10 select-none"
    >
      {/* Preserved AFH AI Logo + Identity */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center gap-3 shrink-0">
        <div className="w-16 h-11 rounded-xl bg-white p-0.5 border border-white/20 overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
          <img
            src={effectiveLogo}
            alt="AFH AI"
            onError={() => setLogoSrc(FALLBACK_AFH_LOGO_PATH)}
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p dir="ltr" className="text-sm font-extrabold tracking-tight text-white text-right leading-tight">
            AFH AI
          </p>
          <p className="text-[11px] font-semibold text-[#00BFB2] leading-tight mt-0.5">
            منصة الذكاء الاصطناعي
          </p>
        </div>
      </div>

      {/* Primary Action: New Chat */}
      <div className="p-3 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={onNewChat}
          style={{
            background: 'linear-gradient(135deg, var(--afh-blue), var(--afh-royal))',
          }}
          className="w-full min-h-[42px] px-3 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 border border-white/15 hover:brightness-110 transition-all cursor-pointer shadow-xs"
        >
          <MessageSquarePlus className="w-4 h-4 text-[#00BFB2]" />
          <span>محادثة جديدة</span>
        </button>
      </div>

      {/* Workspace Navigation */}
      <nav aria-label="أقسام المنصة" className="px-2.5 py-2.5 space-y-1 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => onChangeWorkspaceView('chat')}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            workspaceView === 'chat'
              ? 'bg-white/15 text-white border border-white/15'
              : 'text-slate-200 hover:bg-white/8 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Clapperboard className="w-4 h-4 text-[#00BFB2]" />
            <span>المحادثة الذكية</span>
          </span>
        </button>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                item.active
                  ? 'bg-white/15 text-white border border-white/15'
                  : 'text-slate-200 hover:bg-white/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-[#00BFB2]' : 'text-[#13879A]'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && (
                <span className="font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/12 text-[#00BFB2]">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Collapsible Chat History Section */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <button
          type="button"
          onClick={() => setHistoryOpen((o) => !o)}
          aria-expanded={historyOpen}
          className="px-3.5 py-2.5 flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer shrink-0"
        >
          <span className="flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[#00BFB2]" />
            <span>سجل المحادثات ({sessions.length})</span>
          </span>
          {historyOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        {historyOpen && (
          <div className="flex-1 min-h-0 flex flex-col px-2.5 pb-2 gap-2 overflow-hidden">
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في السجل..."
                aria-label="بحث في سجل المحادثات"
                className="w-full rounded-lg border border-white/15 bg-white/8 ps-8 pe-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-[#00BFB2] focus:bg-white/12 focus:outline-none"
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pe-0.5">
              {filteredSessions.map((session) => {
                const isActive = session.id === activeSessionId && workspaceView === 'chat';
                const isRenaming = renamingId === session.id;
                const isConfirming = confirmDeleteId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      isActive
                        ? 'bg-[#13879A]/25 text-white font-bold border border-[#00BFB2]/40'
                        : 'text-slate-200 hover:bg-white/8'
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
                          aria-label="تعديل عنوان المحادثة"
                          className="flex-1 min-w-0 rounded border border-[#00BFB2] bg-[#0B2036] px-1.5 py-0.5 text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onRenameSession(session.id, renameDraft.trim() || session.title);
                            setRenamingId(null);
                          }}
                          aria-label="حفظ العنوان"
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
                            onChangeWorkspaceView('chat');
                            setConfirmDeleteId(null);
                          }}
                          className="flex-1 text-start truncate flex items-center gap-1.5 min-w-0 cursor-pointer"
                        >
                          {session.isTemporary && <Clock className="w-3 h-3 text-[#FF6F61] shrink-0" />}
                          <span className="truncate">{session.title || 'محادثة جديدة'}</span>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0 opacity-70 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => onTogglePinSession(session.id)}
                            aria-label={session.isPinned ? 'إلغاء التثبيت' : 'تثبيت'}
                            className={`p-1 rounded cursor-pointer ${
                              session.isPinned ? 'text-[#00BFB2]' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {session.isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(session.id);
                              setRenameDraft(session.title || '');
                            }}
                            aria-label="إعادة تسمية"
                            className="p-1 rounded text-slate-300 hover:text-white cursor-pointer"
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
                              حذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(session.id)}
                              aria-label="حذف المحادثة"
                              className="p-1 rounded text-slate-300 hover:text-[#FF6F61] cursor-pointer"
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

              {filteredSessions.length === 0 && (
                <p className="text-center text-[11px] text-slate-400 py-4">لا توجد محادثات مطابقة</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Pinned Settings */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full min-h-[40px] px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-bold text-white flex items-center gap-2.5 transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[#00BFB2]" />
          <span>الإعدادات والهوية</span>
        </button>
      </div>
    </aside>
  );
};
