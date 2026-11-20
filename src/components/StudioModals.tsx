import React from 'react';
import { X } from 'lucide-react';
import { STUDIO_TEMPLATES, type StudioTemplate } from '../data/presets';

interface ReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReferenceModal: React.FC<ReferenceModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reference-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 id="reference-modal-title" className="text-base font-bold text-[#0F2B46]">
            الفيديو المرجعي (AFH Studio Intro)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الفيديو المرجعي"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F2B46] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 bg-slate-50">
          <div className="aspect-video w-full rounded-lg overflow-hidden border border-slate-200 bg-black">
            <video
              src="/assets/aistudio/AFH_Studio_Intro_Continuous_Pen_v2_366e41e8.mp4"
              controls
              className="w-full h-full"
            />
          </div>
          <p className="mt-3 text-xs text-slate-600 leading-relaxed">
            تم تصميم محرك الرسم بالقلم المتصل في الاستوديو لمحاكاة نفس الإطار البصري النظيف،
            الألوان (الكحلي والتركوازي)، الأيقونات الخطية، والكتابة العربية المتصلة من اليمين لليسار مع التعليق الصوتي.
          </p>
        </div>
      </div>
    </div>
  );
};

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: StudioTemplate) => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h3 id="templates-modal-title" className="text-base font-bold text-[#0F2B46]">
            اختر نوع الفيديو والقالب الجاهز
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة القوالب"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F2B46] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto">
          {STUDIO_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onSelectTemplate(tpl);
                onClose();
              }}
              className="p-4 rounded-xl border border-slate-200 hover:border-[#13879A] hover:bg-slate-50 text-start transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-sm border border-slate-200"
                      style={{ backgroundColor: tpl.project.brand.backgroundColor || '#FFFFFF' }}
                    />
                    <span
                      className="w-4 h-4 rounded-sm"
                      style={{ backgroundColor: tpl.project.brand.primaryColor }}
                    />
                    <span
                      className="w-4 h-4 rounded-sm"
                      style={{ backgroundColor: tpl.project.brand.accentColor }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-tabular font-semibold text-slate-500">
                    {tpl.badge}
                  </span>
                </div>
                <p className="text-sm font-bold text-[#0F2B46]">{tpl.name}</p>
                <p className="text-xs text-slate-500 mt-1">{tpl.subtitle}</p>
              </div>
              <span className="text-xs font-semibold text-[#13879A]">تطبيق القالب</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
