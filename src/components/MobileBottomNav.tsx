import React from 'react';
import { FolderKanban, Image as ImageIcon, LayoutGrid, MessageSquare } from 'lucide-react';
import { MOBILE_TABS, type MobileTab } from '../utils/layoutMode';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onChangeTab: (tab: MobileTab) => void;
}

const TAB_ICONS: Record<MobileTab, React.ComponentType<{ className?: string }>> = {
  chat: MessageSquare,
  images: ImageIcon,
  projects: FolderKanban,
  more: LayoutGrid,
};

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onChangeTab,
}) => {
  return (
    <nav
      aria-label="التنقل السفلي للهاتف"
      data-testid="mobile-bottom-nav"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0F1B2E]/95 backdrop-blur-md border-t border-[#CBD5E1] dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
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
                  ? 'text-[#13879A] dark:text-[#00BFB2]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-[#2A3890] dark:hover:text-white'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 w-8 h-0.5 rounded-full bg-[#13879A] dark:bg-[#00BFB2]"
                />
              )}
              <Icon className="w-[19px] h-[19px]" />
              <span
                className={`text-[11px] leading-tight whitespace-nowrap ${
                  isActive ? 'font-extrabold text-[#2A3890] dark:text-white' : 'font-semibold'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
