import React from 'react';
import { Film, RotateCcw } from 'lucide-react';
import { TABLET_DRAWER_TABS, type TabletDrawerTab } from '../utils/layoutMode';

interface TabletWorkspaceDrawerProps {
  activeTab: TabletDrawerTab;
  onChangeTab: (tab: TabletDrawerTab) => void;
  sceneCount: number;
  onOpenReference: () => void;
  onResetProject: () => void;
  children: React.ReactNode;
}

export const TabletWorkspaceDrawer: React.FC<TabletWorkspaceDrawerProps> = ({
  activeTab,
  onChangeTab,
  sceneCount,
  onOpenReference,
  onResetProject,
  children,
}) => {
  return (
    <aside
      aria-label="لوحة التحكم المدمجة للآيباد"
      data-testid="tablet-workspace-drawer"
      className="w-[332px] md:w-[348px] shrink-0 bg-white dark:bg-[#162033] border-s border-[#CBD5E1] dark:border-slate-700 flex flex-col min-h-0 overflow-hidden"
    >
      <div className="p-2.5 border-b border-[#E2E8F0] dark:border-slate-700 shrink-0">
        <div role="tablist" className="grid grid-cols-4 gap-1 p-1 bg-[#EDF2F7] dark:bg-slate-800 rounded-xl">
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
                    ? 'bg-white dark:bg-slate-900 text-[#2A3890] dark:text-[#00BFB2] shadow-xs border-b-2 border-[#13879A]'
                    : 'text-[#2D3748]/80 dark:text-slate-300 hover:text-[#2A3890]'
                }`}
              >
                {tab.label}
                {tab.id === 'scenes' && sceneCount > 0 ? ` (${sceneCount})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>

      <div className="p-2 border-t border-[#E2E8F0] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/70 grid grid-cols-2 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenReference}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#13879A] text-[11px] font-semibold text-[#2D3748] dark:text-slate-200 cursor-pointer whitespace-nowrap px-2"
        >
          <Film className="w-3.5 h-3.5 text-[#13879A]" />
          <span>المرجع البصري</span>
        </button>
        <button
          type="button"
          onClick={onResetProject}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/30 text-[11px] font-semibold text-red-700 dark:text-red-400 cursor-pointer whitespace-nowrap px-2"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>تصفير (0 مشاهد)</span>
        </button>
      </div>
    </aside>
  );
};
