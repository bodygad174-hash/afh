import React from 'react';
import {
  HelpCircle,
  Image as ImageIcon,
  Keyboard,
  Layers,
  MessageSquare,
  Mic,
  Video,
  X,
} from 'lucide-react';
import type { UILanguage } from '../i18n/translations';

interface HelpSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: UILanguage;
  onOpenShortcuts?: () => void;
}

export const HelpSupportModal: React.FC<HelpSupportModalProps> = ({
  isOpen,
  onClose,
  language = 'ar',
  onOpenShortcuts,
}) => {
  if (!isOpen) return null;

  const isAr = language === 'ar';

  const sections = isAr
    ? [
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
          desc: 'المشاريع الجديدة تبدأ فارغة تماماً. أضف مشاهدك يدوياً أو عبر الذكاء الاصطناعي، أرفق مقاطع فيديو مع صوتها الأصلي، وعدّل أي مشهد بحرية.',
        },
        {
          icon: Mic,
          title: 'الإملاء والمحادثة الصوتية المباشرة',
          desc: 'استخدم زر المايك للإملاء، أو زر «تحدث لايف» للحوار الصوتي التفاعلي مع إمكانية مقاطعة الرد والكتم في أي لحظة.',
        },
        {
          icon: Layers,
          title: 'الهوية البصرية والمشاريع السحابية',
          desc: 'خصّص ألوان الهوية والشعار من «الإعدادات > المظهر والهوية»، واحفظ مشاريعك سحابياً للمزامنة عبر جميع أجهزتك.',
        },
      ]
    : [
        {
          icon: MessageSquare,
          title: 'Smart Chat & Knowledge Files',
          desc: 'Ask questions, write code, or attach PDFs, images, and documents (up to 10MB) with streaming answers and web-grounded citations.',
        },
        {
          icon: ImageIcon,
          title: 'AI Image Studio',
          desc: 'Switch to Images to craft artwork across multiple aspect ratios (1:1, 4:5, 9:16, 16:9) and send any image straight to a video scene.',
        },
        {
          icon: Video,
          title: 'Video Studio & Scenes (Starts at 0 scenes)',
          desc: 'New projects start empty. Add scenes manually or with AI, attach video clips, and customize transitions on the interactive stage.',
        },
        {
          icon: Mic,
          title: 'Voice Dictation & Live Voice',
          desc: 'Use Mic for fast dictation or Live Voice for hands-free spoken conversations with instant mute and interruption controls.',
        },
        {
          icon: Layers,
          title: 'Brand Identity & Cloud Projects',
          desc: 'Customize brand colors and logos in Settings, and save your projects and memories to the cloud across devices.',
        },
      ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#162033] rounded-2xl border border-[#CBD5E1] dark:border-slate-700 max-w-2xl w-full max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#13879A]" />
            <h2 id="help-modal-title" className="text-base font-bold text-[#2A3890] dark:text-white">
              {isAr ? 'المساعدة والدعم — ' : 'Help & Support — '}
              <span dir="ltr">AFH AI</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق نافذة المساعدة' : 'Close help dialog'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] dark:hover:text-white hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F6F8FA] dark:bg-[#0B1120]">
          {onOpenShortcuts && (
            <div className="p-4 rounded-xl bg-white dark:bg-[#162033] border border-[#00D5FF]/50 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#1677FF]/10 text-[#1677FF] dark:text-[#00D5FF] flex items-center justify-center shrink-0">
                  <Keyboard className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <h3 className="text-xs font-extrabold text-[#2A3890] dark:text-white">
                    {isAr ? 'اختصارات لوحة المفاتيح السريعة' : 'Global Keyboard Shortcuts'}
                  </h3>
                  <p className="text-xs text-[#2D3748] dark:text-slate-300 leading-relaxed">
                    {isAr
                      ? 'شغّل الفيديو بـ Space، وأنشئ محادثة بـ Ctrl+N، وأضف مشهداً بـ Ctrl+S.'
                      : 'Toggle playback with Space, start a New Chat with Ctrl+N, or Add Scene with Ctrl+S.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="help-open-shortcuts-btn"
                onClick={() => {
                  onClose();
                  onOpenShortcuts();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                {isAr ? 'عرض الاختصارات (?)' : 'View Shortcuts (?)'}
              </button>
            </div>
          )}

          {sections.map((sec) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.title}
                className="p-4 rounded-xl bg-white dark:bg-[#162033] border border-[#CBD5E1] dark:border-slate-700 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-[#EDF2F7] dark:bg-slate-800 text-[#13879A] dark:text-[#00BFB2] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-extrabold text-[#2A3890] dark:text-white">{sec.title}</h3>
                  <p className="text-xs text-[#2D3748] dark:text-slate-300 leading-relaxed">{sec.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
