import React from 'react';
import { FileText, Film, RotateCcw, Smartphone } from 'lucide-react';
import { TABLET_DRAWER_TABS, type TabletDrawerTab } from '../utils/layoutMode';

interface TabletWorkspaceDrawerProps {
  activeTab: TabletDrawerTab;
  onChangeTab: (tab: TabletDrawerTab) => void;
  sceneCount: number;
  onOpenReference: () => void;
  onOpenPromptExport: () => void;
  onOpenInstallApp: () => void;
  onResetProject: () => void;
  children: React.ReactNode;
}

export const TabletWorkspaceDrawer: React.FC<TabletWorkspaceDrawerProps> = ({
  activeTab,
  onChangeTab,
  sceneCount,
  onOpenReference,
  onOpenPromptExport,
  onOpenInstallApp,
  onResetProject,
  children,
}) => {
  return (
    <aside
      aria-label="لوحة التحكم المدمجة للآيباد"
      data-testid="tablet-workspace-drawer"
      className="w-[332px] md:w-[348px] shrink-0 bg-white border-s border-[#CBD5E1] flex flex-col min-h-0 overflow-hidden"
    >
      {/* Touch-first segmented tab bar */}
      <div className="p-2.5 border-b border-[#E2E8F0] shrink-0">
        <div role="tablist" className="grid grid-cols-4 gap-1 p-1 bg-[#EDF2F7] rounded-xl">
          {TABLET_DRAWER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChangeTab(tab.id)}
                className={`min-h-[44px] px-1.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#2A3890] shadow-xs border-b-2 border-[#FF6F61]'
                    : 'text-[#2D3748]/80 hover:text-[#2A3890]'
                }`}
              >
                {tab.label}
                {tab.id === 'scenes' && sceneCount > 0 ? ` (${sceneCount})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active drawer content */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>

      {/* Compact touch-friendly secondary tools */}
      <div className="p-2 border-t border-[#E2E8F0] bg-[#F6F8FA] grid grid-cols-4 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenReference}
          className="min-h-[40px] inline-flex items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-[11px] font-semibold text-[#2D3748] cursor-pointer whitespace-nowrap px-1.5"
        >
          <Film className="w-3.5 h-3.5 text-[#FF6F61]" />
          <span>المرجع</span>
        </button>
        <button
          type="button"
          onClick={onOpenPromptExport}
          className="min-h-[40px] inline-flex items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-[11px] font-semibold text-[#2D3748] cursor-pointer whitespace-nowrap px-1.5"
        >
          <FileText className="w-3.5 h-3.5 text-[#2A3890]" />
          <span>البرومبت</span>
        </button>
        <button
          type="button"
          onClick={onOpenInstallApp}
          className="min-h-[40px] inline-flex items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-[11px] font-semibold text-[#2D3748] cursor-pointer whitespace-nowrap px-1.5"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#2A3890]" />
          <span>APK</span>
        </button>
        <button
          type="button"
          onClick={onResetProject}
          className="min-h-[40px] inline-flex items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-red-50 text-[11px] font-semibold text-red-700 cursor-pointer whitespace-nowrap px-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>تصفير</span>
        </button>
      </div>
    </aside>
  );
};
