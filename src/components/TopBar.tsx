import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  CheckCheck,
  Cloud,
  Download,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Palette,
  Plus,
  Settings,
  Sun,
  Trash2,
  User as UserIcon,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { FALLBACK_AFH_LOGO_PATH, OFFICIAL_AFH_LOGO_PATH } from '../data/presets';
import type { AIModelInfo, AppSettings, WorkspaceNotification, WorkspaceSection } from '../types/studio';
import type { LayoutMode } from '../utils/layoutMode';

export type WorkspaceView = WorkspaceSection;

interface TopBarProps {
  layoutMode?: LayoutMode;
  workspaceView?: WorkspaceSection;
  onChangeWorkspaceView?: (view: WorkspaceSection) => void;
  onNewChat: () => void;
  models?: AIModelInfo[];
  selectedModel?: string;
  onChangeModel?: (modelId: string) => void;
  theme: AppSettings['theme'];
  onToggleTheme: () => void;
  notifications: WorkspaceNotification[];
  onMarkAllNotificationsRead: () => void;
  onClearNotifications: () => void;
  user: User | null;
  onSignIn: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onOpenSettings: () => void;
  onOpenExport: () => void;
  onOpenCloudProjects: () => void;
  onOpenMobileDrawer?: () => void;
  brandLogoDataUrl?: string;
  sceneCount: number;
}

const WORKSPACE_TITLES: Record<WorkspaceSection, string> = {
  chat: 'المحادثة الذكية',
  images: 'إنشاء الصور بالذكاء الاصطناعي',
  production: 'استوديو الفيديو والمشاهد',
};

export const TopBar: React.FC<TopBarProps> = ({
  layoutMode = 'desktop',
  workspaceView = 'chat',
  onChangeWorkspaceView,
  onNewChat,
  models = [],
  selectedModel = 'gemini-4-hydrogen',
  onChangeModel,
  theme,
  onToggleTheme,
  notifications,
  onMarkAllNotificationsRead,
  onClearNotifications,
  user,
  onSignIn,
  onSignOut,
  onOpenSettings,
  onOpenExport,
  onOpenCloudProjects,
  onOpenMobileDrawer,
  brandLogoDataUrl,
  sceneCount,
}) => {
  const [logoSrc, setLogoSrc] = useState(brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const isDarkActive =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const effectiveLogo = brandLogoDataUrl || logoSrc;

  const renderUtilityControls = (compact = false) => (
    <div className="flex items-center gap-1.5 shrink-0">
      {/* Real Browser Online/Offline Status */}
      {!compact && (
        <div
          data-testid="connection-status"
          aria-label={isOnline ? 'متصل بالإنترنت' : 'غير متصل بالإنترنت'}
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
            isOnline
              ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#047857] dark:text-[#34D399]'
              : 'border-amber-400/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-3.5 h-3.5 text-[#10B981]" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-600" />
          )}
          <span>{isOnline ? 'متصل' : 'غير متصل'}</span>
        </div>
      )}

      {/* Light/Dark Theme Toggle */}
      <button
        type="button"
        data-testid="theme-toggle-btn"
        onClick={onToggleTheme}
        aria-label={isDarkActive ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
        title={isDarkActive ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[#2A3890] dark:text-sky-300 hover:border-[#13879A] cursor-pointer transition-colors"
      >
        {isDarkActive ? <Sun className="w-4 h-4 text-[#00BFB2]" /> : <Moon className="w-4 h-4" />}
      </button>

      {/* Notifications Bell & Popover */}
      <div className="relative" ref={notifRef}>
        <button
          type="button"
          data-testid="notifications-btn"
          onClick={() => {
            setNotifOpen((o) => !o);
            setAccountOpen(false);
          }}
          aria-label="الإشعارات"
          aria-expanded={notifOpen}
          className="relative min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[#2A3890] dark:text-slate-200 hover:border-[#13879A] cursor-pointer transition-colors"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FF6F61] text-white text-[10px] font-mono-tabular font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {notifOpen && (
          <div
            role="dialog"
            aria-label="إشعارات مساحة العمل"
            className="absolute end-0 mt-2 w-72 sm:w-80 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-[#162033] shadow-xl z-50 overflow-hidden"
          >
            <div className="px-3.5 py-2.5 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-2 bg-[#F6F8FA] dark:bg-slate-900/60">
              <span className="text-xs font-extrabold text-[#2A3890] dark:text-sky-300">
                الإشعارات ({notifications.length})
              </span>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#13879A] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>تحديد كمقروء</span>
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearNotifications}
                    aria-label="مسح الإشعارات"
                    className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {notifications.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  لا توجد إشعارات جديدة حالياً.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 space-y-0.5 text-xs ${
                      n.read ? 'opacity-75' : 'bg-[#2A3890]/5 dark:bg-[#13879A]/10'
                    }`}
                  >
                    <p className="font-bold text-[#2A3890] dark:text-slate-100">{n.title}</p>
                    <p className="text-[11px] text-[#2D3748] dark:text-slate-300 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* User Account Avatar & Dropdown */}
      <div className="relative" ref={accountRef}>
        <button
          type="button"
          data-testid="account-menu-btn"
          onClick={() => {
            setAccountOpen((o) => !o);
            setNotifOpen(false);
          }}
          aria-label="حساب المستخدم"
          aria-expanded={accountOpen}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 hover:border-[#13879A] cursor-pointer transition-colors"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'الحساب'}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-full object-cover"
            />
          ) : (
            <span className="w-6 h-6 rounded-full bg-[#2A3890] text-white text-[11px] font-bold flex items-center justify-center">
              {user ? (user.displayName || user.email || 'A').charAt(0).toUpperCase() : <UserIcon className="w-3.5 h-3.5" />}
            </span>
          )}
          {!compact && (
            <span className="hidden lg:inline text-xs font-bold text-[#2D3748] dark:text-slate-200 max-w-[110px] truncate">
              {user ? user.displayName || 'حسابي' : 'الحساب'}
            </span>
          )}
        </button>

        {accountOpen && (
          <div
            role="menu"
            aria-label="قائمة الحساب"
            className="absolute end-0 mt-2 w-60 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-[#162033] shadow-xl z-50 overflow-hidden divide-y divide-[#E2E8F0] dark:divide-slate-700"
          >
            <div className="p-3 bg-[#F6F8FA] dark:bg-slate-900/60">
              {user ? (
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-[#2A3890] dark:text-sky-300 truncate">
                    {user.displayName || 'مستخدم AFH AI'}
                  </p>
                  <p dir="ltr" className="text-[11px] text-slate-600 dark:text-slate-400 truncate text-right">
                    {user.email}
                  </p>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#2D3748] dark:text-slate-300">
                  وضع محلي — سجّل الدخول للمزامنة السحابية
                </p>
              )}
            </div>

            <div className="p-1.5 space-y-0.5 text-xs">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenCloudProjects();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#2D3748] dark:text-slate-200 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                <Cloud className="w-4 h-4 text-[#13879A]" />
                <span>المشاريع السحابية</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenSettings();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#2D3748] dark:text-slate-200 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                <Palette className="w-4 h-4 text-[#FF6F61]" />
                <span>الهوية والمظهر</span>
              </button>
              {user ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAccountOpen(false);
                    onSignOut();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAccountOpen(false);
                    onSignIn();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#2A3890] dark:text-sky-300 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 font-bold cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#10B981]" />
                  <span>تسجيل الدخول بحساب Google</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (layoutMode === 'mobile') {
    return (
      <header
        data-testid="topbar-mobile"
        className="h-[54px] px-2.5 bg-white dark:bg-[#0F1B2E] border-b border-[#CBD5E1] dark:border-slate-800 flex items-center justify-between gap-1.5 shrink-0"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {onOpenMobileDrawer && (
            <button
              type="button"
              onClick={onOpenMobileDrawer}
              aria-label="فتح سجل المحادثات"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[#2A3890] dark:text-sky-300 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <img
              src={effectiveLogo}
              alt="AFH AI"
              onError={() => setLogoSrc(FALLBACK_AFH_LOGO_PATH)}
              className="h-8 w-12 object-contain shrink-0 rounded-lg bg-white p-0.5"
            />
            <span dir="ltr" className="text-xs font-extrabold text-[#2A3890] dark:text-white">
              AFH AI
            </span>
          </a>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onNewChat}
            aria-label="محادثة جديدة"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[#2A3890] dark:text-sky-300 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#FF6F61]" />
          </button>

          {renderUtilityControls(true)}

          <button
            type="button"
            onClick={onOpenExport}
            aria-label="تصدير الفيديو"
            style={{ backgroundColor: 'var(--afh-royal)' }}
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 text-[11px] font-bold text-white rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير</span>
          </button>
        </div>
      </header>
    );
  }

  if (layoutMode === 'tablet') {
    return (
      <header
        data-testid="topbar-tablet"
        className="h-14 px-3.5 bg-white dark:bg-[#0F1B2E] border-b border-[#CBD5E1] dark:border-slate-800 flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <img
              src={effectiveLogo}
              alt="AFH AI"
              onError={() => setLogoSrc(FALLBACK_AFH_LOGO_PATH)}
              className="h-8 w-12 object-contain shrink-0 rounded-lg bg-white p-0.5"
            />
            <span dir="ltr" className="text-sm font-extrabold text-[#2A3890] dark:text-white">
              AFH AI
            </span>
          </a>

          {onChangeWorkspaceView && (
            <div className="flex items-center gap-1 p-0.5 bg-[#EDF2F7] dark:bg-slate-800 rounded-lg border border-[#E2E8F0] dark:border-slate-700">
              {(
                [
                  { id: 'chat', label: 'المحادثة' },
                  { id: 'images', label: 'الصور' },
                  { id: 'production', label: `الفيديو (${sceneCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeWorkspaceView(tab.id)}
                  className={`min-h-[32px] px-2.5 text-xs font-bold rounded-md cursor-pointer ${
                    workspaceView === tab.id
                      ? 'bg-white dark:bg-slate-900 text-[#2A3890] dark:text-[#00BFB2] shadow-xs'
                      : 'text-[#2D3748] dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {renderUtilityControls(false)}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="الإعدادات"
            className="p-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 text-[#2A3890] dark:text-slate-200 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            style={{ backgroundColor: 'var(--afh-royal)' }}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 text-xs font-bold text-white rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تصدير</span>
          </button>
        </div>
      </header>
    );
  }

  return (
    <header
      data-testid="topbar-desktop"
      className="h-[58px] px-5 bg-white dark:bg-[#0F1B2E] border-b border-[#CBD5E1] dark:border-slate-800 flex items-center justify-between gap-4 shrink-0"
    >
      <div className="flex items-center gap-3 min-w-0">
        <h1 className="text-sm font-extrabold text-[#2A3890] dark:text-white truncate">
          {WORKSPACE_TITLES[workspaceView]}
        </h1>

        {models.length > 0 && onChangeModel && workspaceView === 'chat' && (
          <select
            aria-label="اختيار نموذج الذكاء الاصطناعي"
            value={selectedModel}
            onChange={(e) => onChangeModel(e.target.value)}
            dir="ltr"
            className="max-w-[240px] rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-[#2A3890] dark:text-sky-300 focus:border-[#13879A] focus:outline-none cursor-pointer"
          >
            {models
              .filter((m) => m.capabilities.includes('chat'))
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {renderUtilityControls(false)}

        <button
          type="button"
          onClick={onOpenCloudProjects}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#2D3748] dark:text-slate-200 bg-[#F6F8FA] dark:bg-slate-800 hover:bg-[#EDF2F7] dark:hover:bg-slate-700 border border-[#CBD5E1] dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Cloud className={`w-4 h-4 ${user ? 'text-[#10B981]' : 'text-[#13879A]'}`} />
          <span>{user ? 'مشاريعي · متصل' : 'مشاريعي'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          style={{ backgroundColor: 'var(--afh-royal)' }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-110 rounded-lg transition-all whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>تصدير الفيديو</span>
        </button>
      </div>
    </header>
  );
};
