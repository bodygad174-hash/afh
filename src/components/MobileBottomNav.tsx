import React from 'react';
import { Clapperboard, LayoutGrid, MessageSquare, Mic, Palette } from 'lucide-react';
import { MOBILE_TABS, type MobileTab } from '../utils/layoutMode';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onChangeTab: (tab: MobileTab) => void;
  sceneCount: number;
}

const TAB_ICONS: Record<MobileTab, React.ComponentType<{ className?: string }>> = {
  chat: MessageSquare,
  scenes: Clapperboard,
  brand: Palette,
  voice: Mic,
  more: LayoutGrid,
};

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onChangeTab,
  sceneCount,
}) => {
  return (
    <nav
      aria-label="التنقل السفلي للهاتف"
      data-testid="mobile-bottom-nav"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 items-center h-[60px] px-1">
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
                isActive ? 'text-[#FF6F61]' : 'text-slate-500 hover:text-[#2A3890]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 w-6 h-0.5 rounded-full bg-[#FF6F61]"
                />
              )}
              <Icon className="w-[19px] h-[19px]" />
              <span
                className={`text-[10px] leading-tight whitespace-nowrap ${
                  isActive ? 'font-bold text-[#2A3890]' : 'font-medium'
                }`}
              >
                {tab.label}
                {tab.id === 'scenes' && sceneCount > 0 ? ` (${sceneCount})` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
