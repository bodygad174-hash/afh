import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  CheckCheck,
  Cloud,
  Download,
  Globe,
  Keyboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { TRANSLATIONS, type UILanguage } from '../i18n/translations';
import type {
  AccountUsageSummary,
  AIModelInfo,
  AppSettings,
  WorkspaceNotification,
  WorkspaceSection,
} from '../types/studio';
import type { LayoutMode } from '../utils/layoutMode';
import { AFHLogo } from './AFHLogo';
import { ModelSelector } from './ModelSelector';

export type WorkspaceView = WorkspaceSection;

interface TopBarProps {
  layoutMode?: LayoutMode;
  language: UILanguage;
  onToggleLanguage: () => void;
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
  accountSummary: AccountUsageSummary | null;
  onOpenAuthModal: () => void;
  onSignOut: () => Promise<void>;
  onOpenSettings: () => void;
  onOpenShortcuts?: () => void;
  onOpenExport: () => void;
  onOpenCloudProjects: () => void;
  onOpenMobileDrawer?: () => void;
  sceneCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  layoutMode = 'desktop',
  language,
  onToggleLanguage,
  workspaceView = 'home',
  onChangeWorkspaceView,
  onNewChat,
  models = [],
  selectedModel = 'afh-flash',
  onChangeModel,
  theme,
  onToggleTheme,
  notifications,
  onMarkAllNotificationsRead,
  onClearNotifications,
  user,
  accountSummary,
  onOpenAuthModal,
  onSignOut,
  onOpenSettings,
  onOpenShortcuts,
  onOpenExport,
  onOpenCloudProjects,
  onOpenMobileDrawer,
  sceneCount,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);

  const isAr = language === 'ar';
  const copy = TRANSLATIONS[language];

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

  const navLinks: Array<{ id: WorkspaceSection; label: string }> = [
    { id: 'home', label: copy.nav.home },
    { id: 'chat', label: copy.nav.chat },
    { id: 'images', label: copy.nav.images },
    { id: 'production', label: `${copy.nav.video}${sceneCount > 0 ? ` (${sceneCount})` : ''}` },
    ...(accountSummary?.isAdmin ? [{ id: 'admin' as WorkspaceSection, label: copy.nav.admin }] : []),
  ];

  const renderUtilityControls = (compact = false) => (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        data-testid="language-toggle-btn"
        onClick={onToggleLanguage}
        aria-label={isAr ? 'Switch to English' : 'التبديل للعربية'}
        title={isAr ? 'English' : 'العربية'}
        className="min-h-[34px] px-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#101A30] text-[11px] font-bold text-[#080D19] dark:text-[#F5F8FF] hover:border-[#00D5FF] cursor-pointer transition-colors"
      >
        <Globe className="w-3.5 h-3.5 text-[#00D5FF]" />
        <span dir="ltr">{isAr ? 'EN' : 'AR'}</span>
      </button>

      <button
        type="button"
        data-testid="theme-toggle-btn"
        onClick={onToggleTheme}
        aria-label={isDarkActive ? (isAr ? 'الوضع النهاري' : 'Light Mode') : isAr ? 'الوضع الليلي' : 'Dark Mode'}
        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#101A30] text-[#1677FF] dark:text-[#00D5FF] hover:border-[#00D5FF] cursor-pointer transition-colors"
      >
        {isDarkActive ? <Sun className="w-4 h-4 text-[#00E6C7]" /> : <Moon className="w-4 h-4" />}
      </button>

      {!compact && onOpenShortcuts && (
        <button
          type="button"
          data-testid="shortcuts-btn"
          onClick={onOpenShortcuts}
          aria-label={isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
          title={isAr ? 'اختصارات لوحة المفاتيح (?)' : 'Keyboard shortcuts (?)'}
          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#101A30] text-[#080D19] dark:text-[#F5F8FF] hover:border-[#00D5FF] cursor-pointer transition-colors"
        >
          <Keyboard className="w-4 h-4 text-[#00D5FF]" />
        </button>
      )}

      {!compact && (
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            data-testid="notifications-btn"
            onClick={() => {
              setNotifOpen((o) => !o);
              setAccountOpen(false);
            }}
            aria-label={isAr ? 'الإشعارات' : 'Notifications'}
            aria-expanded={notifOpen}
            className="relative min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#101A30] text-[#080D19] dark:text-[#F5F8FF] hover:border-[#00D5FF] cursor-pointer transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-[#1677FF] text-white text-[10px] font-mono-tabular font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              role="dialog"
              aria-label={isAr ? 'إشعارات المنصة' : 'Notifications'}
              className="absolute end-0 mt-2 w-72 sm:w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] shadow-xl z-50 overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#080D19]">
                <span className="text-xs font-extrabold text-[#1677FF] dark:text-[#00D5FF]">
                  {isAr ? `الإشعارات (${notifications.length})` : `Notifications (${notifications.length})`}
                </span>
                <div className="flex items-center gap-1.5">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00D5FF] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تمت القراءة' : 'Mark read'}</span>
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearNotifications}
                      aria-label={isAr ? 'مسح الإشعارات' : 'Clear notifications'}
                      className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    {isAr ? 'لا توجد إشعارات جديدة.' : 'No new notifications.'}
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="p-3 space-y-0.5 text-xs">
                      <p className="font-bold text-[#080D19] dark:text-[#F5F8FF]">{n.title}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* User Account Trigger */}
      <div className="relative" ref={accountRef}>
        <button
          type="button"
          data-testid="account-menu-btn"
          onClick={() => {
            if (!user) {
              onOpenAuthModal();
              return;
            }
            setAccountOpen((o) => !o);
            setNotifOpen(false);
          }}
          aria-label={isAr ? 'حساب المستخدم' : 'User account'}
          aria-expanded={accountOpen}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#101A30] hover:border-[#00D5FF] cursor-pointer transition-colors"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'AFH AI'}
              referrerPolicy="no-referrer"
              className="w-5 h-5 rounded-full object-cover"
            />
          ) : (
            <span className="w-5 h-5 rounded-full bg-[#1677FF] text-white text-[10px] font-bold flex items-center justify-center">
              {user
                ? (user.displayName || user.email || 'A').charAt(0).toUpperCase()
                : <UserIcon className="w-3 h-3" />}
            </span>
          )}
          {!compact && (
            <span className="hidden xl:inline text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] max-w-[100px] truncate">
              {user ? user.displayName || copy.auth.accountOverview : copy.auth.signIn}
            </span>
          )}
        </button>

        {accountOpen && user && (
          <div
            role="menu"
            className="absolute end-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] shadow-xl z-50 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800"
          >
            <div className="p-3 bg-slate-50 dark:bg-[#080D19]">
              <p className="text-xs font-extrabold text-[#1677FF] dark:text-[#00D5FF] truncate">
                {user.displayName || 'AFH AI Member'}
              </p>
              <p dir="ltr" className="text-[11px] text-slate-500 dark:text-slate-400 truncate text-start">
                {user.email}
              </p>
            </div>

            <div className="p-1.5 space-y-0.5 text-xs">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenAuthModal();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-[#00D5FF]" />
                <span>{copy.auth.accountOverview}</span>
              </button>

              {accountSummary?.isAdmin && onChangeWorkspaceView && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAccountOpen(false);
                    onChangeWorkspaceView('admin');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-[#00E6C7]" />
                  <span>{copy.nav.admin}</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenCloudProjects();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                <Cloud className="w-4 h-4 text-[#1677FF]" />
                <span>{isAr ? 'المشاريع السحابية' : 'Cloud Projects'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenSettings();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#875BFF]" />
                <span>{isAr ? 'الإعدادات' : 'Settings'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onSignOut();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{copy.auth.signOut}</span>
              </button>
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
        className="h-[54px] px-2.5 bg-white dark:bg-[#080D19] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5 shrink-0"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {onOpenMobileDrawer && workspaceView === 'chat' && (
            <button
              type="button"
              onClick={onOpenMobileDrawer}
              aria-label={isAr ? 'سجل المحادثات' : 'Chat history'}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101A30] cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4 text-[#00D5FF]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onChangeWorkspaceView?.('home')}
            className="inline-flex items-center shrink-0 cursor-pointer"
          >
            <AFHLogo variant="horizontal" size="xs" />
          </button>

          {workspaceView === 'chat' && models.length > 0 && onChangeModel && (
            <ModelSelector
              models={models}
              selectedModelId={selectedModel}
              onSelectModel={onChangeModel}
              language={language}
              compact
            />
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {workspaceView === 'chat' && (
            <button
              type="button"
              onClick={onNewChat}
              aria-label={copy.chat.newChat}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101A30] text-[#00E6C7] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
          {renderUtilityControls(true)}
        </div>
      </header>
    );
  }

  if (layoutMode === 'tablet') {
    return (
      <header
        data-testid="topbar-tablet"
        className="h-14 px-3.5 bg-white dark:bg-[#080D19] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onChangeWorkspaceView?.('home')}
            className="cursor-pointer shrink-0"
          >
            <AFHLogo variant="horizontal" size="sm" />
          </button>

          {workspaceView === 'chat' && models.length > 0 && onChangeModel ? (
            <ModelSelector
              models={models}
              selectedModelId={selectedModel}
              onSelectModel={onChangeModel}
              language={language}
              compact
            />
          ) : (
            onChangeWorkspaceView && (
              <nav className="flex items-center gap-1">
                {navLinks.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeWorkspaceView(tab.id)}
                    className={`px-2.5 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
                      workspaceView === tab.id
                        ? 'bg-[#1677FF] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#00D5FF]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            )
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {renderUtilityControls(false)}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={isAr ? 'الإعدادات' : 'Settings'}
            className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101A30] cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#00D5FF]" />
          </button>
        </div>
      </header>
    );
  }

  // Desktop 3-Zone Header: Brand (+ ModelSelector in chat) | Single-line Nav | Utilities + 1 Primary CTA
  return (
    <header
      data-testid="topbar-desktop"
      className="h-[58px] px-5 bg-white dark:bg-[#080D19] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0"
    >
      {/* Zone 1: Brand + Active Model Selector */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        {workspaceView === 'home' ? (
          <button
            type="button"
            onClick={() => onChangeWorkspaceView?.('home')}
            className="cursor-pointer shrink-0"
          >
            <AFHLogo variant="horizontal" size="sm" />
          </button>
        ) : workspaceView === 'chat' && models.length > 0 && onChangeModel ? (
          <ModelSelector
            models={models}
            selectedModelId={selectedModel}
            onSelectModel={onChangeModel}
            language={language}
          />
        ) : (
          <span className="text-sm font-extrabold text-[#080D19] dark:text-[#F5F8FF] truncate">
            {navLinks.find((l) => l.id === workspaceView)?.label || 'AFH AI'}
          </span>
        )}
      </div>

      {/* Zone 2: Single-line Primary Navigation */}
      {onChangeWorkspaceView && (
        <nav aria-label={isAr ? 'التنقل الرئيسي' : 'Main Navigation'} className="flex items-center gap-1 shrink-0">
          {navLinks.map((link) => {
            const active = workspaceView === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onChangeWorkspaceView(link.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1677FF]/12 text-[#1677FF] dark:bg-[#00D5FF]/15 dark:text-[#00D5FF]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#080D19] dark:hover:text-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>
      )}

      {/* Zone 3: Utilities + 1 Primary CTA */}
      <div className="flex items-center gap-2 shrink-0">
        {renderUtilityControls(false)}

        {workspaceView === 'production' ? (
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#1677FF] hover:bg-[#1677FF]/90 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#00D5FF]" />
            <span>{isAr ? 'تصدير الفيديو' : 'Export Video'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (workspaceView === 'chat') {
                onNewChat();
              } else {
                onChangeWorkspaceView?.('chat');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#1677FF] hover:bg-[#1677FF]/90 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#00D5FF]" />
            <span>{workspaceView === 'chat' ? copy.chat.newChat : copy.nav.startChatting}</span>
          </button>
        )}

        {!user && (
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="hidden 2xl:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold border border-slate-200 dark:border-slate-700 rounded-lg hover:border-[#00D5FF] cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5 text-[#00E6C7]" />
            <span>{copy.auth.signIn}</span>
          </button>
        )}
      </div>
    </header>
  );
};
