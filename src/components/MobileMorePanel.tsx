import React from 'react';
import {
  Clapperboard,
  Download,
  Film,
  HelpCircle,
  LayoutGrid,
  LayoutList,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { getCanvasDimensions } from '../engine/timeline';
import type { AspectRatio } from '../types/studio';

interface MobileMorePanelProps {
  sceneCount: number;
  totalDurationSec: number;
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
  onOpenProductionView: () => void;
  onOpenTemplates: () => void;
  onOpenStoryboard: () => void;
  onOpenExport: () => void;
  onOpenReference: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onResetProject: () => void;
}

export const MobileMorePanel: React.FC<MobileMorePanelProps> = ({
  sceneCount,
  totalDurationSec,
  aspectRatio,
  customWidth,
  customHeight,
  onOpenProductionView,
  onOpenTemplates,
  onOpenStoryboard,
  onOpenExport,
  onOpenReference,
  onOpenSettings,
  onOpenHelp,
  onResetProject,
}) => {
  const dims = getCanvasDimensions(aspectRatio, customWidth, customHeight);
  const sceneWord = sceneCount === 1 ? 'مشهد' : sceneCount === 2 ? 'مشهدان' : 'مشاهد';
  const ratioLabel = aspectRatio === 'custom' ? `${dims.width}×${dims.height}` : aspectRatio;

  const actions = [
    {
      label: `الفيديو والمشاهد (${sceneCount})`,
      hint: 'تحرير اللوحات والرسومات والصوت والمعاينة',
      icon: Clapperboard,
      onClick: onOpenProductionView,
    },
    {
      label: 'مخطط المشاهد والتوقيت',
      hint: 'مزامنة الجمل واللقطات على الخط الزمني',
      icon: LayoutList,
      onClick: onOpenStoryboard,
    },
    {
      label: 'القوالب الجاهزة',
      hint: 'تصفح قوالب الفيديو المعدة مسبقاً',
      icon: LayoutGrid,
      onClick: onOpenTemplates,
    },
    {
      label: 'تصدير الفيديو',
      hint: 'حفظ ومشاركة الفيديو النهائي بدقة عالية',
      icon: Download,
      onClick: onOpenExport,
    },
    {
      label: 'الإعدادات والهوية',
      hint: 'الألوان، الشعار، المظهر، النماذج، والصوت',
      icon: Settings,
      onClick: onOpenSettings,
    },
    {
      label: 'المساعدة والدعم',
      hint: 'دليل سريع لاستخدام أدوات AFH AI',
      icon: HelpCircle,
      onClick: onOpenHelp,
    },
    {
      label: 'النموذج المرجعي للحركة',
      hint: 'مواصفات الإخراج القياسية',
      icon: Film,
      onClick: onOpenReference,
    },
  ];

  return (
    <section
      data-testid="mobile-more-panel"
      aria-label="أدوات إضافية للمشروع"
      className="bg-white dark:bg-[#162033] rounded-xl border border-[#CBD5E1] dark:border-slate-700 divide-y divide-[#E2E8F0] dark:divide-slate-700 overflow-hidden"
    >
      <div className="px-4 py-3 bg-[#F6F8FA] dark:bg-slate-800/70 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#2A3890] dark:text-white">ملخص المشروع الحالي</span>
        <span className="text-[11px] font-mono-tabular text-[#2D3748] dark:text-slate-300 inline-flex items-center gap-1.5">
          <span>
            {sceneCount} {sceneWord}
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalDurationSec.toFixed(1)}ث</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr">{ratioLabel}</span>
        </span>
      </div>

      <div className="divide-y divide-[#E2E8F0] dark:divide-slate-700">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="w-full min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-3 text-start hover:bg-[#F6F8FA] dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-[#EDF2F7] dark:bg-slate-800 text-[#13879A] dark:text-[#00BFB2] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#2A3890] dark:text-white truncate">{item.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.hint}</p>
                </div>
              </div>
              <span aria-hidden="true" className="text-xs text-slate-400">
                ←
              </span>
            </button>
          );
        })}
      </div>

      <div className="p-3 bg-[#F6F8FA] dark:bg-slate-800/70">
        <button
          type="button"
          onClick={onResetProject}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold text-red-700 dark:text-red-400 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إعادة تعيين المشروع (0 مشاهد)</span>
        </button>
      </div>
    </section>
  );
};
