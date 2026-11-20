import React from 'react';
import { Download } from 'lucide-react';
import { getCanvasDimensions } from '../engine/timeline';
import type { AspectRatio } from '../types/studio';
import { PWAInstallButton } from './PWAInstallModal';

interface TopBarProps {
  onOpenTemplates: () => void;
  onOpenReference: () => void;
  onResetProject: () => void;
  onOpenExport: () => void;
  onOpenInstallApp: () => void;
  totalDurationSec: number;
  sceneCount: number;
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  onOpenTemplates,
  onOpenReference,
  onResetProject,
  onOpenExport,
  onOpenInstallApp,
  totalDurationSec,
  sceneCount,
  aspectRatio,
  customWidth,
  customHeight,
}) => {
  const dims = getCanvasDimensions(aspectRatio, customWidth, customHeight);
  const sceneWord = sceneCount === 1 ? 'مشهد' : sceneCount === 2 ? 'مشهدان' : 'مشاهد';
  const ratioLabel = aspectRatio === 'custom' ? `${dims.width}×${dims.height}` : aspectRatio;

  return (
    <header className="bg-white border-b border-slate-200 shrink-0">
      <div className="h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-2 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => e.preventDefault()}
          className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F2B46] whitespace-nowrap shrink-0"
        >
          قلم استوديو
        </a>

        {/* Zone 2: Concise single-line navigation / utility links */}
        <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={onOpenTemplates}
            className="hover:text-[#0F2B46] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            القوالب الجاهزة
          </button>
          <button
            type="button"
            onClick={onOpenReference}
            className="hover:text-[#0F2B46] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            مقارنة بالفيديو المرجعي
          </button>
          <button
            type="button"
            onClick={onResetProject}
            className="hover:text-[#0F2B46] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            إعادة تعيين المشروع
          </button>
          <span className="text-xs text-slate-400 font-mono-tabular whitespace-nowrap shrink-0 inline-flex items-center gap-1.5">
            <span>{sceneCount} {sceneWord}</span>
            <span>·</span>
            <span>{totalDurationSec.toFixed(1)}ث</span>
            <span>·</span>
            <span dir="ltr">{ratioLabel}</span>
          </span>
        </nav>

        {/* Zone 3: App Install + Primary CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton onOpenModal={onOpenInstallApp} />
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#0F2B46] hover:bg-[#13879A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13879A]"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">تصدير الفيديو</span>
            <span className="sm:hidden">تصدير</span>
          </button>
        </div>
      </div>

      {/* Compact mobile action bar */}
      <div className="flex md:hidden items-center justify-between gap-2 px-3 py-2 border-t border-slate-100 text-xs text-slate-600">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenTemplates}
            className="font-semibold text-[#13879A] whitespace-nowrap"
          >
            القوالب الجاهزة
          </button>
          <button
            type="button"
            onClick={onOpenReference}
            className="hover:text-[#0F2B46] whitespace-nowrap"
          >
            المرجع
          </button>
          <button
            type="button"
            onClick={onResetProject}
            className="hover:text-[#0F2B46] whitespace-nowrap"
          >
            تصفير
          </button>
        </div>
        <span dir="ltr" className="text-[11px] text-slate-400 font-mono-tabular whitespace-nowrap shrink-0">
          {dims.width}×{dims.height}
        </span>
      </div>
    </header>
  );
};
