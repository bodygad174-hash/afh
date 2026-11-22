import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>وضع عدم الاتصال — التعديلات محفوظة محلياً</span>
    </div>
  );
};

interface PWAInstallButtonProps {
  onOpenModal: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ onOpenModal }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    onOpenModal();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-[#2A3890] border border-[#CBD5E1] hover:border-[#FF6F61] hover:bg-[#F6F8FA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Smartphone className="w-3.5 h-3.5 text-[#FF6F61]" />
      <span className="hidden sm:inline">تثبيت كتطبيق / APK</span>
      <span className="sm:hidden">تثبيت APK</span>
    </button>
  );
};

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl border border-[#CBD5E1] max-w-lg w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#FF6F61]" />
            <h3 id="install-app-modal-title" className="text-base font-bold text-[#2A3890]">
              تثبيت <span dir="ltr">AFH Nexus</span> كتطبيق على جهازك
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التثبيت"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-[#2D3748] leading-relaxed">
          {isInstalled ? (
            <div className="p-3 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-emerald-900 font-semibold">
              التطبيق مثبت ويعمل حالياً كبرنامج مستقل على جهازك.
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={async () => {
                const ok = await install();
                if (ok) onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#FF6F61]" />
              <span>تثبيت التطبيق مباشرة على جهازك الآن</span>
            </button>
          ) : null}

          <div className="p-3.5 rounded-lg bg-[#F6F8FA] border border-[#CBD5E1] space-y-2">
            <p className="font-bold text-[#2A3890]">
              1. التثبيت الفوري على موبايل أندرويد (بدون تحميل APK):
            </p>
            <p>
              افتح الرابط في متصفح <strong>Chrome</strong> على هاتفك، ثم اضغط قائمة النقاط الثلاث بالأعلى واختر{' '}
              <strong>«تثبيت التطبيق / Install app»</strong> ليظهر بأيقونة مستقلة في شاشة الهاتف مثل أي تطبيق أندرويد.
            </p>
          </div>

          {isIOS && (
            <div className="p-3.5 rounded-lg bg-[#F6F8FA] border border-[#CBD5E1] space-y-1.5">
              <p className="font-bold text-[#2A3890]">التثبيت على iPhone / iPad:</p>
              <p>
                اضغط زر المشاركة <strong>Share</strong> في Safari ثم اختر{' '}
                <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </p>
            </div>
          )}

          <div className="p-3.5 rounded-lg bg-[#EDF2F7] border border-[#CBD5E1] space-y-2.5">
            <p className="font-bold text-[#2A3890]">
              2. استخراج ملف APK رسمي للهاتف والمشاركة:
            </p>
            <p>
              التطبيق جاهز كـ <strong>PWA كامل (Manifest + Service Worker + أيقونات 192/512)</strong>، ولا تستطيع بيئة المتصفح تجميع ملف <span className="font-mono-tabular">.apk</span> موقّع محلياً، لكن يمكنك استخراج ملف APK جاهز في ثوانٍ عبر <strong>PWABuilder</strong>:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-[#2D3748]">
              <li>انسخ رابط التطبيق المنشور بالأسفل.</li>
              <li>افتح موقع <strong>pwabuilder.com</strong> والصق الرابط واضغط <strong>Start</strong>.</li>
              <li>اختر <strong>Package For Stores → Android</strong> لتحميل حزمة <strong>APK</strong> الموقّعة.</li>
            </ol>

            {appUrl && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  aria-label="رابط التطبيق"
                  value={appUrl}
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-mono-tabular text-[#2D3748]"
                />
                <button
                  type="button"
                  onClick={copyUrl}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2A3890] text-white text-[11px] font-semibold hover:bg-[#1F2B73] cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
                </button>
                <a
                  href="https://www.pwabuilder.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#2A3890] text-[11px] font-semibold hover:bg-[#F6F8FA] whitespace-nowrap"
                >
                  <ExternalLink className="w-3 h-3 text-[#FF6F61]" />
                  <span>PWABuilder</span>
                </a>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F6F8FA] text-xs font-bold text-[#2A3890] cursor-pointer"
          >
            متابعة في المتصفح
          </button>
        </div>
      </div>
    </div>
  );
};
