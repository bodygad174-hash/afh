import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, Lock } from 'lucide-react';
import type { UILanguage } from '../i18n/translations';
import type { AIModelInfo } from '../types/studio';
import { CAPABILITY_LABELS } from '../utils/modelRegistry';
import { AFHModelBadgeIcon } from './AFHLogo';

interface ModelSelectorProps {
  models: AIModelInfo[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  language: UILanguage;
  compact?: boolean;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  models,
  selectedModelId,
  onSelectModel,
  language,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isAr = language === 'ar';

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const currentModel = models.find((m) => m.id === selectedModelId) || models[0];
  if (!currentModel) return null;

  const getAvailabilityLabel = (m: AIModelInfo) => {
    if (!m.enabled || m.availability === 'disabled') {
      return { text: isAr ? 'معطّل' : 'Disabled', tone: 'text-slate-400' };
    }
    if (!m.configured || m.availability === 'unconfigured') {
      return { text: isAr ? 'بانتظار التهيئة' : 'Needs Setup', tone: 'text-amber-500' };
    }
    if (m.availability === 'limited') {
      return { text: isAr ? 'محدود' : 'Limited', tone: 'text-[#00D5FF]' };
    }
    return { text: isAr ? 'متاح' : 'Available', tone: 'text-[#00E6C7]' };
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        data-testid="afh-model-selector-btn"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#101A30] hover:border-[#00D5FF] text-xs font-bold text-[#080D19] dark:text-[#F5F8FF] transition-colors cursor-pointer ${
          compact ? 'min-h-[34px] px-2.5' : 'min-h-[38px] px-3'
        }`}
      >
        <AFHModelBadgeIcon modelId={currentModel.id} className="w-4 h-4 shrink-0" />
        <span dir="ltr" className="font-en truncate max-w-[125px] sm:max-w-[160px]">
          {currentModel.name}
        </span>
        {!compact && (
          <span className="hidden md:inline text-[11px] font-medium text-slate-500 dark:text-slate-400">
            · {isAr ? currentModel.badgeAr : currentModel.badgeEn}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={isAr ? 'قائمة نماذج AFH AI' : 'AFH AI Models'}
          data-testid="afh-model-selector-menu"
          className="absolute start-0 mt-2 w-[310px] sm:w-[360px] max-w-[92vw] rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#101A30] shadow-2xl z-50 overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-[#1677FF] dark:text-[#00D5FF]">
              {isAr ? 'اختر نموذج AFH AI' : 'Select AFH AI Model'}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-tabular">
              {models.filter((m) => m.enabled && m.configured).length}/{models.length}{' '}
              {isAr ? 'جاهز' : 'ready'}
            </span>
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {models.map((m) => {
              const isSelected = m.id === currentModel.id;
              const status = getAvailabilityLabel(m);
              const isBlocked = !m.enabled || !m.configured;

              return (
                <button
                  key={m.id}
                  type="button"
                  role="option"
                  data-testid={`model-option-${m.id}`}
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelectModel(m.id);
                    setOpen(false);
                  }}
                  className={`w-full p-3 text-start flex items-start gap-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1677FF]/8 dark:bg-[#1677FF]/15'
                      : 'hover:bg-slate-50 dark:hover:bg-[#080D19]/70'
                  } ${isBlocked ? 'opacity-75' : ''}`}
                >
                  <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                    <AFHModelBadgeIcon modelId={m.id} className="w-4 h-4" />
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="text-xs font-extrabold text-[#080D19] dark:text-[#F5F8FF] truncate">
                        {m.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[10px] font-bold ${status.tone}`}>
                          {status.text}
                        </span>
                        {isBlocked ? (
                          <Lock className="w-3 h-3 text-amber-500" />
                        ) : isSelected ? (
                          <Check className="w-3.5 h-3.5 text-[#00E6C7]" />
                        ) : null}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      {isAr ? m.descriptionAr : m.descriptionEn}
                    </p>

                    <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                      {m.capabilities.slice(0, 4).map((cap, idx) => (
                        <React.Fragment key={cap}>
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <span>{isAr ? CAPABILITY_LABELS[cap].ar : CAPABILITY_LABELS[cap].en}</span>
                        </React.Fragment>
                      ))}
                      {m.dailyLimit > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="font-mono-tabular">
                            {m.dailyLimit}/day
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {(!currentModel.enabled || !currentModel.configured) && (
            <div className="px-3.5 py-2 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-900/60 flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isAr
                  ? 'هذا النموذج بانتظار التفعيل أو إعداد مفتاح التشغيل على الخادم.'
                  : 'This model awaits server API configuration or admin enablement.'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
