import React from 'react';
import {
  Brain,
  Clapperboard,
  Download,
  Film,
  HelpCircle,
  Home,
  Keyboard,
  LayoutGrid,
  LayoutList,
  RotateCcw,
  Settings,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { getCanvasDimensions } from '../engine/timeline';
import type { UILanguage } from '../i18n/translations';
import type { AspectRatio } from '../types/studio';

interface MobileMorePanelProps {
  language?: UILanguage;
  isAdmin?: boolean;
  sceneCount: number;
  totalDurationSec: number;
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
  onOpenHome?: () => void;
  onOpenAdmin?: () => void;
  onOpenAuthModal?: () => void;
  onOpenProjectsMemory?: () => void;
  onOpenProductionView: () => void;
  onOpenTemplates: () => void;
  onOpenStoryboard: () => void;
  onOpenExport: () => void;
  onOpenReference: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts?: () => void;
  onOpenHelp: () => void;
  onResetProject: () => void;
}

export const MobileMorePanel: React.FC<MobileMorePanelProps> = ({
  language = 'ar',
  isAdmin = false,
  sceneCount,
  totalDurationSec,
  aspectRatio,
  customWidth,
  customHeight,
  onOpenHome,
  onOpenAdmin,
  onOpenAuthModal,
  onOpenProjectsMemory,
  onOpenProductionView,
  onOpenTemplates,
  onOpenStoryboard,
  onOpenExport,
  onOpenReference,
  onOpenSettings,
  onOpenShortcuts,
  onOpenHelp,
  onResetProject,
}) => {
  const isAr = language === 'ar';
  const dims = getCanvasDimensions(aspectRatio, customWidth, customHeight);
  const sceneWord = isAr
    ? sceneCount === 1
      ? 'مشهد'
      : sceneCount === 2
        ? 'مشهدان'
        : 'مشاهد'
    : sceneCount === 1
      ? 'scene'
      : 'scenes';
  const ratioLabel = aspectRatio === 'custom' ? `${dims.width}×${dims.height}` : aspectRatio;

  const actions = [
    ...(onOpenHome
      ? [
          {
            label: isAr ? 'الصفحة الرئيسية للمنصة' : 'AFH AI Home',
            hint: isAr ? 'استعراض النماذج السبعة ومزايا المنصة' : 'Explore all 7 AFH models',
            icon: Home,
            onClick: onOpenHome,
          },
        ]
      : []),
    ...(onOpenAuthModal
      ? [
          {
            label: isAr ? 'الحساب والحصة الشهرية' : 'Account & Quota',
            hint: isAr ? 'تسجيل الدخول، استهلاك اليوم والشهر، وإدارة الحساب' : 'Sign in & inspect usage',
            icon: UserIcon,
            onClick: onOpenAuthModal,
          },
        ]
      : []),
    ...(onOpenProjectsMemory
      ? [
          {
            label: isAr ? 'المشاريع الذكية والذاكرة والملفات' : 'AI Projects, Memory & Files',
            hint: isAr
              ? 'إدارة التعليمات المخصصة، الذاكرة السحابية، وملفات المعرفة'
              : 'Manage project instructions, memory & knowledge files',
            icon: Brain,
            onClick: onOpenProjectsMemory,
          },
        ]
      : []),
    ...(isAdmin && onOpenAdmin
      ? [
          {
            label: isAr ? 'لوحة تحكم الإدارة' : 'Admin Dashboard',
            hint: isAr ? 'توجيه النماذج، المزودون، المستخدمون، والسجلات' : 'Models, providers, users & logs',
            icon: Shield,
            onClick: onOpenAdmin,
          },
        ]
      : []),
    {
      label: isAr ? `الفيديو والمشاهد (${sceneCount})` : `Video Studio (${sceneCount})`,
      hint: isAr ? 'تحرير اللوحات والرسومات والصوت والمعاينة' : 'Edit scenes, audio & preview',
      icon: Clapperboard,
      onClick: onOpenProductionView,
    },
    {
      label: isAr ? 'مخطط المشاهد والتوقيت' : 'Storyboard & Timing',
      hint: isAr ? 'مزامنة الجمل واللقطات على الخط الزمني' : 'Sync narration & timeline',
      icon: LayoutList,
      onClick: onOpenStoryboard,
    },
    {
      label: isAr ? 'القوالب الجاهزة' : 'Video Templates',
      hint: isAr ? 'تصفح قوالب الفيديو المعدة مسبقاً' : 'Browse preset templates',
      icon: LayoutGrid,
      onClick: onOpenTemplates,
    },
    {
      label: isAr ? 'تصدير الفيديو' : 'Export Video',
      hint: isAr ? 'حفظ ومشاركة الفيديو النهائي بدقة عالية' : 'Render WebM/MP4 output',
      icon: Download,
      onClick: onOpenExport,
    },
    {
      label: isAr ? 'الإعدادات والهوية' : 'Settings & Identity',
      hint: isAr ? 'الألوان، الشعار، المظهر، النماذج، والصوت' : 'Theme, models & voice',
      icon: Settings,
      onClick: onOpenSettings,
    },
    ...(onOpenShortcuts
      ? [
          {
            label: isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard Shortcuts',
            hint: isAr ? 'استعراض وتفعيل اختصارات العمل السريعة' : 'View & manage global shortcuts',
            icon: Keyboard,
            onClick: onOpenShortcuts,
          },
        ]
      : []),
    {
      label: isAr ? 'المساعدة والدعم' : 'Help & Support',
      hint: isAr ? 'دليل سريع لاستخدام أدوات AFH AI' : 'Quick AFH AI platform guide',
      icon: HelpCircle,
      onClick: onOpenHelp,
    },
    {
      label: isAr ? 'النموذج المرجعي للحركة' : 'Motion Reference',
      hint: isAr ? 'مواصفات الإخراج القياسية' : 'Standard output specs',
      icon: Film,
      onClick: onOpenReference,
    },
  ];

  return (
    <section
      data-testid="mobile-more-panel"
      aria-label={isAr ? 'أدوات إضافية للمشروع' : 'More Tools'}
      className="bg-white dark:bg-[#101A30] rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden"
    >
      <div className="px-4 py-3 bg-slate-50 dark:bg-[#080D19] flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#1677FF] dark:text-[#00D5FF]">
          {isAr ? 'ملخص المشروع الحالي' : 'Active Video Summary'}
        </span>
        <span className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
          <span>
            {sceneCount} {sceneWord}
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalDurationSec.toFixed(1)}s</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr">{ratioLabel}</span>
        </span>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="w-full min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-3 text-start hover:bg-slate-50 dark:hover:bg-[#080D19]/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#080D19] text-[#00D5FF] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] truncate">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.hint}
                  </p>
                </div>
              </div>
              <span aria-hidden="true" className="text-xs text-slate-400">
                {isAr ? '←' : '→'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="p-3 bg-slate-50 dark:bg-[#080D19]">
        <button
          type="button"
          onClick={onResetProject}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-[#101A30] hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold text-red-600 dark:text-red-400 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{isAr ? 'إعادة تعيين المشروع (0 مشاهد)' : 'Reset Project (0 scenes)'}</span>
        </button>
      </div>
    </section>
  );
};
