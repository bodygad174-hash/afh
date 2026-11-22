import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, FileText, RefreshCw, X } from 'lucide-react';
import {
  buildProjectJsonSpec,
  buildProjectMasterPrompt,
  type PromptDeviceTarget,
} from '../utils/promptExporter';
import type { AppSettings, ProjectState } from '../types/studio';

interface PromptExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectState;
  settings?: AppSettings;
}

const TARGET_OPTIONS: Array<{ id: PromptDeviceTarget; label: string }> = [
  { id: 'all', label: 'كل الأجهزة' },
  { id: 'mobile', label: 'الهاتف' },
  { id: 'tablet', label: 'الآيباد' },
  { id: 'desktop', label: 'الكمبيوتر' },
];

export const PromptExportModal: React.FC<PromptExportModalProps> = ({
  isOpen,
  onClose,
  project,
  settings,
}) => {
  const [customNotes, setCustomNotes] = useState('');
  const [deviceTarget, setDeviceTarget] = useState<PromptDeviceTarget>('all');
  const [viewFormat, setViewFormat] = useState<'markdown' | 'json'>('markdown');
  const [copied, setCopied] = useState(false);

  const generatedPrompt = useMemo(
    () => buildProjectMasterPrompt(project, customNotes, deviceTarget, settings),
    [project, customNotes, deviceTarget, settings]
  );

  const generatedJson = useMemo(
    () => JSON.stringify(buildProjectJsonSpec(project, settings, customNotes), null, 2),
    [project, settings, customNotes]
  );

  const activeContent = viewFormat === 'json' ? generatedJson : generatedPrompt;

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDownloadFile = (ext: 'md' | 'txt' | 'json') => {
    const content = ext === 'json' ? generatedJson : generatedPrompt;
    const mime =
      ext === 'json'
        ? 'application/json;charset=utf-8'
        : ext === 'md'
          ? 'text/markdown;charset=utf-8'
          : 'text/plain;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.title || 'afh-nexus-prompt').replace(/[^a-zA-Z0-9\u0600-\u06FF-_]/g, '_')}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAppendSuggestions = () => {
    const suggestion =
      '1) تحسين أداء عرض المشاهد المتعددة عالية الدقة.\n2) تفعيل مفاتيح فوترة Gemini للصور فائقة الدقة 2K/4K عند الحاجة.\n3) تصدير الحزمة كـ Android APK عبر PWABuilder.';
    setCustomNotes((prev) => (prev.trim() ? `${prev.trim()}\n${suggestion}` : suggestion));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-export-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl border border-[#CBD5E1] max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#FF6F61]" />
            <div>
              <h3 id="prompt-export-modal-title" className="text-base font-bold text-[#2A3890]">
                تصدير برومبت المشروع والتحسينات (<span dir="ltr">AFH Nexus</span>)
              </h3>
              <p className="text-xs text-slate-600">
                مواصفات حية للمشروع والمنصة بصيغة Markdown أو JSON مع التوصيات القابلة للنسخ والتنزيل.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة برومبت المشروع"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1 bg-[#F6F8FA]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#EDF2F7] border border-[#E2E8F0] rounded-lg">
              {TARGET_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDeviceTarget(opt.id)}
                  className={`py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    deviceTarget === opt.id
                      ? 'bg-white text-[#2A3890] shadow-xs'
                      : 'text-[#2D3748] hover:text-[#2A3890]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EDF2F7] border border-[#E2E8F0] rounded-lg">
              <button
                type="button"
                onClick={() => setViewFormat('markdown')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                  viewFormat === 'markdown' ? 'bg-white text-[#2A3890] shadow-xs' : 'text-slate-600'
                }`}
              >
                Markdown
              </button>
              <button
                type="button"
                onClick={() => setViewFormat('json')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                  viewFormat === 'json' ? 'bg-white text-[#2A3890] shadow-xs' : 'text-slate-600'
                }`}
              >
                <Code2 className="w-3.5 h-3.5 text-[#FF6F61]" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="prompt-custom-notes" className="block text-xs font-bold text-[#2A3890]">
                ملاحظات وتحسينات إضافية (اختياري)
              </label>
              <button
                type="button"
                onClick={handleAppendSuggestions}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2A3890] hover:text-[#FF6F61] cursor-pointer"
              >
                <RefreshCw className="w-3 h-3 text-[#FF6F61]" />
                <span>توليد توصيات تحسين</span>
              </button>
            </div>
            <textarea
              id="prompt-custom-notes"
              rows={2}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="اكتب أي تعديلات أو تحسينات تريد إلحاقها بالبرومبت..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2A3890]">معاينة المواصفات الجاهزة</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDownloadFile('md')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-xs font-semibold text-[#2A3890] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>Markdown (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadFile('json')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-xs font-semibold text-[#2A3890] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#2A3890]" />
                  <span>JSON (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadFile('txt')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EDF2F7] text-xs font-semibold text-[#2A3890] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>.txt</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>تم النسخ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ البرومبت</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <pre
              dir="ltr"
              className="w-full max-h-[38vh] overflow-auto rounded-xl border border-[#CBD5E1] bg-white p-4 text-[11px] leading-relaxed font-mono-tabular text-[#2D3748] whitespace-pre-wrap"
            >
              {activeContent}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
