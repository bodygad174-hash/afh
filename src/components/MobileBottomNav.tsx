import React from 'react';
import { FolderKanban, Image as ImageIcon, LayoutGrid, MessageSquare } from 'lucide-react';
import type { UILanguage } from '../i18n/translations';
import { MOBILE_TABS, type MobileTab } from '../utils/layoutMode';

interface MobileBottomNavProps {
  language?: UILanguage;
  activeTab: MobileTab;
  onChangeTab: (tab: MobileTab) => void;
}

const TAB_ICONS: Record<MobileTab, React.ComponentType<{ className?: string }>> = {
  chat: MessageSquare,
  images: ImageIcon,
  projects: FolderKanban,
  more: LayoutGrid,
};

const EN_LABELS: Record<MobileTab, string> = {
  chat: 'Chat',
  images: 'Images',
  projects: 'Projects',
  more: 'More',
};

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  language = 'ar',
  activeTab,
  onChangeTab,
}) => {
  const isAr = language === 'ar';

  return (
    <nav
      aria-label={isAr ? 'التنقل السفلي للهاتف' : 'Mobile Bottom Navigation'}
      data-testid="mobile-bottom-nav"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#080D19]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 items-center h-[60px] px-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-lg transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#1677FF] dark:text-[#00D5FF]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-[#080D19] dark:hover:text-white'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 w-8 h-0.5 rounded-full bg-[#1677FF] dark:bg-[#00D5FF]"
                />
              )}
              <Icon className="w-[19px] h-[19px]" />
              <span
                className={`text-[11px] leading-tight whitespace-nowrap ${
                  isActive ? 'font-extrabold text-[#1677FF] dark:text-[#F5F8FF]' : 'font-semibold'
                }`}
              >
                {isAr ? tab.label : EN_LABELS[tab.id]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
