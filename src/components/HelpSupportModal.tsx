import React from 'react';
import { HelpCircle, Image as ImageIcon, MessageSquare, Mic, Smartphone, Video, X } from 'lucide-react';

interface HelpSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpSupportModal: React.FC<HelpSupportModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const sections = [
    {
      icon: MessageSquare,
      title: 'المحادثة الذكية والملفات',
      desc: 'اطرح أسئلتك أو اكتب أكواداً برمجية أو ارفع ملفات PDF وصور ومستندات (حتى 10 ميجابايت) مع دعم الإجابة المتدفقة (Streaming) والبحث الموثق.',
    },
    {
      icon: ImageIcon,
      title: 'توليد الصور بالذكاء الاصطناعي',
      desc: 'انتقل إلى مساحة «الصور» لإدخال الوصف والنمط والأبعاد (1:1، 4:5، 9:16، 16:9) وتحويل أي صورة مولّدة مباشرة إلى مشهد فيديو.',
    },
    {
      icon: Video,
      title: 'إنتاج الفيديو والمشاهد (يبدأ من 0 مشاهد)',
      desc: 'المشاريع الجديدة تبدأ فارغة تماماً. أضف مشاهدك يدوياً أو عبر الذكاء الاصطناعي، رتّبها بالسحب والإفلات، وعدّل أي مشهد أو احذفه بحرية.',
    },
    {
      icon: Mic,
      title: 'الإملاء والمحادثة الصوتية المباشرة',
      desc: 'استخدم زر المايك للإملاء، أو زر «تحدث لايف» للحوار الصوتي التفاعلي مع إمكانية مقاطعة الرد والكتم في أي لحظة.',
    },
    {
      icon: Smartphone,
      title: 'تثبيت PWA وتصدير APK',
      desc: 'يمكن تثبيت AFH Nexus كتطبيق مستقل على الهاتف والكمبيوتر مباشرة، أو استخدام PWABuilder لإنشاء حزمة Android APK.',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl border border-[#CBD5E1] max-w-2xl w-full max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#FF6F61]" />
            <h2 id="help-modal-title" className="text-base font-bold text-[#2A3890]">
              المساعدة والدعم — <span dir="ltr">AFH Nexus</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة المساعدة"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F6F8FA]">
          {sections.map((sec) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.title}
                className="p-4 rounded-xl bg-white border border-[#CBD5E1] flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-[#EDF2F7] text-[#2A3890] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#FF6F61]" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-extrabold text-[#2A3890]">{sec.title}</h3>
                  <p className="text-xs text-[#2D3748] leading-relaxed">{sec.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
