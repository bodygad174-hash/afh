import React from 'react';
import { X } from 'lucide-react';
import { AI_TEMPLATES, type AITemplate } from '../data/presets';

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
      <div className="bg-white rounded-xl border border-[#CBD5E1] max-w-3xl w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] flex items-center justify-between">
          <h3 id="reference-modal-title" className="text-base font-bold text-[#2A3890]">
            النموذج المرجعي (AFH Nexus Motion Reference)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الفيديو المرجعي"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 bg-[#F6F8FA]">
          <div className="aspect-video w-full rounded-lg overflow-hidden border border-[#CBD5E1] bg-black">
            <video
              src="/assets/aistudio/AFH_Studio_Intro_Continuous_Pen_v2_366e41e8.mp4"
              controls
              className="w-full h-full"
            />
          </div>
          <p className="mt-3 text-xs text-[#2D3748] leading-relaxed">
            تم تصميم محرك الرسم المتصل في <span dir="ltr">AFH Nexus</span> لمحاكاة نفس الإطار البصري النظيف،
            الألوان الرسمية (النيلي العميق والمرجاني)، الأيقونات الخطية، والكتابة العربية المتصلة من اليمين لليسار مع التعليق الصوتي والموسيقى.
          </p>
        </div>
      </div>
    </div>
  );
};

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: AITemplate) => void;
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
      <div className="bg-white rounded-xl border border-[#CBD5E1] max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] flex items-center justify-between shrink-0">
          <h3 id="templates-modal-title" className="text-base font-bold text-[#2A3890]">
            اختر نوع الفيديو والقالب الجاهز
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة القوالب"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto bg-[#F6F8FA]">
          {AI_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onSelectTemplate(tpl);
                onClose();
              }}
              className="p-4 rounded-xl border border-[#CBD5E1] bg-white hover:border-[#FF6F61] hover:bg-[#F6F8FA] text-start transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-sm border border-[#CBD5E1]"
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
                <p className="text-sm font-bold text-[#2A3890]">{tpl.name}</p>
                <p className="text-xs text-[#2D3748] mt-1">{tpl.subtitle}</p>
              </div>
              <span className="text-xs font-semibold text-[#FF6F61]">تطبيق القالب</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
