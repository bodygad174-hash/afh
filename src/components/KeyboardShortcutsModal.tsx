import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';
import type { UILanguage } from '../i18n/translations';
import {
  GLOBAL_SHORTCUT_DEFINITIONS,
  type ShortcutCategory,
  type ShortcutDefinition,
} from '../utils/keyboardShortcuts';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: UILanguage;
  shortcutsEnabled?: boolean;
  onToggleShortcutsEnabled?: (enabled: boolean) => void;
}

const CATEGORY_ORDER: ShortcutCategory[] = ['playback', 'workspace', 'scenes', 'navigation'];

const CATEGORY_LABELS: Record<ShortcutCategory, { ar: string; en: string }> = {
  playback: { ar: 'التشغيل ومعاينة الفيديو', en: 'Playback & Stage' },
  workspace: { ar: 'المحادثة ومساحة العمل', en: 'Chat & Workspace' },
  scenes: { ar: 'المشاهد والإنتاج', en: 'Scenes & Production' },
  navigation: { ar: 'التنقل والنوافذ', en: 'Navigation & Dialogs' },
};

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
  language,
  shortcutsEnabled = true,
  onToggleShortcutsEnabled,
}) => {
  const [query, setQuery] = useState('');
  const isAr = language === 'ar';

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = GLOBAL_SHORTCUT_DEFINITIONS.filter((def) => {
      if (!q) return true;
      const haystack = [
        def.labelAr,
        def.labelEn,
        def.descAr,
        def.descEn,
        ...def.keys,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return CATEGORY_ORDER.map((category) => ({
      category,
      label: isAr ? CATEGORY_LABELS[category].ar : CATEGORY_LABELS[category].en,
      items: filtered.filter((item) => item.category === category),
    })).filter((group) => group.items.length > 0);
  }, [isAr, query]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="keyboard-shortcuts-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#101A30] rounded-2xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#080D19] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#1677FF]/12 dark:bg-[#00D5FF]/15 text-[#1677FF] dark:text-[#00D5FF] flex items-center justify-center shrink-0">
              <Keyboard className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="shortcuts-modal-title"
                className="text-sm sm:text-base font-extrabold text-[#080D19] dark:text-[#F5F8FF] truncate"
              >
                {isAr ? 'مدير اختصارات لوحة المفاتيح' : 'Global Keyboard Shortcuts'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isAr
                  ? 'تحكم فوري في التشغيل، المحادثات، وإضافة المشاهد من أي مكان في AFH AI'
                  : 'Quickly control playback, chats, scenes, and navigation anywhere in AFH AI'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleShortcutsEnabled && (
              <button
                type="button"
                role="switch"
                aria-checked={shortcutsEnabled}
                data-testid="shortcuts-enabled-toggle"
                onClick={() => onToggleShortcutsEnabled(!shortcutsEnabled)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  shortcutsEnabled
                    ? 'border-[#00E6C7]/60 bg-[#00E6C7]/12 text-[#0D7A6C] dark:text-[#00E6C7]'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {shortcutsEnabled
                  ? isAr
                    ? 'الاختصارات مفعّلة'
                    : 'Enabled'
                  : isAr
                    ? 'الاختصارات معطّلة'
                    : 'Paused'}
              </button>
            )}

            <button
              type="button"
              data-testid="close-shortcuts-modal-btn"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق دليل الاختصارات' : 'Close keyboard shortcuts'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#080D19] dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="shortcuts-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isAr ? 'ابحث باسم الاختصار أو المفتاح (مثل Space أو Ctrl+N)...' : 'Filter by action or key (e.g. Space, Ctrl+N)...'
              }
              className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] text-[#080D19] dark:text-[#F5F8FF] focus:outline-none focus:border-[#00D5FF]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F5F8FF] dark:bg-[#080D19]">
          {grouped.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'لا توجد اختصارات مطابقة لبحثك.' : 'No shortcuts match your search.'}
            </div>
          ) : (
            grouped.map((group) => (
              <section key={group.category} className="space-y-2">
                <h3 className="text-[11px] font-extrabold tracking-wide text-[#1677FF] dark:text-[#00D5FF] px-1">
                  {group.label}
                </h3>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {group.items.map((item: ShortcutDefinition) => (
                    <div
                      key={item.id}
                      data-testid={`shortcut-row-${item.id}`}
                      className="px-4 py-3 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-bold text-[#080D19] dark:text-[#F5F8FF]">
                          {isAr ? item.labelAr : item.labelEn}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {isAr ? item.descAr : item.descEn}
                        </p>
                      </div>

                      <div dir="ltr" className="flex items-center gap-1 shrink-0">
                        {item.keys.map((keyLabel, idx) => (
                          <React.Fragment key={`${item.id}-${keyLabel}`}>
                            {idx > 0 && (
                              <span className="text-[10px] font-bold text-slate-400">+</span>
                            )}
                            <kbd className="min-w-[28px] px-2 py-1 text-[11px] font-mono-tabular font-bold rounded-md border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-[#080D19] text-[#080D19] dark:text-[#F5F8FF] shadow-[0_1px_0_0_rgba(15,23,42,0.12)] text-center">
                              {keyLabel}
                            </kbd>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <span>
            {isAr
              ? 'ملاحظة: يتوقف اختصار Space تلقائياً عند الكتابة داخل حقول النصوص أو التركيز على الأزرار.'
              : 'Note: Spacebar playback pauses automatically while typing in text inputs or focusing buttons.'}
          </span>
          <span dir="ltr" className="font-mono-tabular font-semibold text-[#1677FF] dark:text-[#00D5FF]">
            ? / Ctrl + /
          </span>
        </div>
      </div>
    </div>
  );
};
