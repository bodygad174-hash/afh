import React from 'react';
import {
  Cloud,
  FileText,
  Film,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  RotateCcw,
  Settings,
  Smartphone,
} from 'lucide-react';
import { getCanvasDimensions } from '../engine/timeline';
import type { AspectRatio } from '../types/studio';

interface MobileMorePanelProps {
  sceneCount: number;
  totalDurationSec: number;
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
  onOpenImagesWorkspace: () => void;
  onOpenTemplates: () => void;
  onOpenStoryboard: () => void;
  onOpenCloudProjects: () => void;
  onOpenReference: () => void;
  onOpenPromptExport: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenInstallApp: () => void;
  onResetProject: () => void;
}

export const MobileMorePanel: React.FC<MobileMorePanelProps> = ({
  sceneCount,
  totalDurationSec,
  aspectRatio,
  customWidth,
  customHeight,
  onOpenImagesWorkspace,
  onOpenTemplates,
  onOpenStoryboard,
  onOpenCloudProjects,
  onOpenReference,
  onOpenPromptExport,
  onOpenSettings,
  onOpenHelp,
  onOpenInstallApp,
  onResetProject,
}) => {
  const dims = getCanvasDimensions(aspectRatio, customWidth, customHeight);
  const sceneWord = sceneCount === 1 ? 'مشهد' : sceneCount === 2 ? 'مشهدان' : 'مشاهد';
  const ratioLabel = aspectRatio === 'custom' ? `${dims.width}×${dims.height}` : aspectRatio;

  const actions = [
    {
      label: 'إنشاء الصور بالذكاء الاصطناعي',
      hint: 'توليد صور احترافية وتحويلها لمشاهد',
      icon: ImageIcon,
      onClick: onOpenImagesWorkspace,
    },
    {
      label: 'القوالب الجاهزة',
      hint: 'تصفح قوالب الفيديو المعدة مسبقاً',
      icon: LayoutGrid,
      onClick: onOpenTemplates,
    },
    {
      label: 'مخطط المشاهد والتوقيت',
      hint: 'مزامنة الجمل واللقطات على الخط الزمني',
      icon: LayoutList,
      onClick: onOpenStoryboard,
    },
    {
      label: 'مشاريعي السحابية',
      hint: 'حفظ ومزامنة المشاريع عبر السحابة',
      icon: Cloud,
      onClick: onOpenCloudProjects,
    },
    {
      label: 'الإعدادات والتخصيص',
      hint: 'المظهر، النماذج، الصوت، والتخزين',
      icon: Settings,
      onClick: onOpenSettings,
    },
    {
      label: 'المساعدة والدعم',
      hint: 'دليل سريع لاستخدام أدوات AFH Nexus',
      icon: HelpCircle,
      onClick: onOpenHelp,
    },
    {
      label: 'مقارنة بالفيديو المرجعي',
      hint: 'مواصفات الإخراج القياسية',
      icon: Film,
      onClick: onOpenReference,
    },
    {
      label: 'تصدير برومبت المشروع',
      hint: 'نسخ أو تحميل برومبت المواصفات لكل الأجهزة',
      icon: FileText,
      onClick: onOpenPromptExport,
    },
    {
      label: 'تثبيت كتطبيق / APK',
      hint: 'تثبيت على الهاتف أو تحويله إلى APK',
      icon: Smartphone,
      onClick: onOpenInstallApp,
    },
  ];

  return (
    <section
      aria-label="أدوات إضافية للمشروع"
      className="bg-white rounded-xl border border-[#CBD5E1] divide-y divide-[#E2E8F0] overflow-hidden"
    >
      <div className="px-4 py-3 bg-[#F6F8FA] flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#2A3890]">ملخص المشروع الحالي</span>
        <span className="text-[11px] font-mono-tabular text-[#2D3748] inline-flex items-center gap-1.5">
          <span>
            {sceneCount} {sceneWord}
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalDurationSec.toFixed(1)}ث</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr">{ratioLabel}</span>
        </span>
      </div>

      <div className="divide-y divide-[#E2E8F0]">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="w-full min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-3 text-start hover:bg-[#F6F8FA] active:bg-[#EDF2F7] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-[#EDF2F7] text-[#FF6F61] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#2A3890] truncate">{item.label}</p>
                  <p className="text-[11px] text-slate-500 truncate">{item.hint}</p>
                </div>
              </div>
              <span aria-hidden="true" className="text-xs text-slate-400">
                ←
              </span>
            </button>
          );
        })}
      </div>

      <div className="p-3 bg-[#F6F8FA]">
        <button
          type="button"
          onClick={onResetProject}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-bold text-red-700 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إعادة تعيين المشروع (0 مشاهد)</span>
        </button>
      </div>
    </section>
  );
};
