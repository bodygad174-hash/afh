import React, { useRef, useState } from 'react';
import {
  Check,
  Cpu,
  Database,
  Film,
  Mic,
  Palette,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FALLBACK_AFH_LOGO_PATH, OFFICIAL_AFH_LOGO_PATH } from '../data/presets';
import { AFH_COLORS, BRAND_COLOR_PRESETS } from '../theme/designTokens';
import type {
  AIModelInfo,
  AppSettings,
  AspectRatio,
  VideoStyle,
  VoiceName,
  VoiceProvider,
  WorkspaceSection,
} from '../types/studio';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  models: AIModelInfo[];
  isCloudSignedIn: boolean;
  onClearTemporaryChats: () => void;
  onClearCachedAssets: () => void;
}

type SettingsTab = 'general' | 'appearance' | 'ai' | 'voice' | 'media' | 'storage';

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'general', label: 'عام', icon: Settings },
  { id: 'appearance', label: 'المظهر والهوية', icon: Palette },
  { id: 'ai', label: 'الذكاء الاصطناعي', icon: Cpu },
  { id: 'voice', label: 'الصوت', icon: Mic },
  { id: 'media', label: 'الإعلام والفيديو', icon: Film },
  { id: 'storage', label: 'التخزين والخصوصية', icon: Database },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  models,
  isCloudSignedIn,
  onClearTemporaryChats,
  onClearCachedAssets,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [notice, setNotice] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const previewLogo = settings.brandLogoDataUrl || OFFICIAL_AFH_LOGO_PATH;
  const previewPrimary = settings.brandPrimaryColor || AFH_COLORS.royalBlue;
  const previewBlue = settings.brandStrongBlue || AFH_COLORS.strongBlue;
  const previewNavy = settings.brandNavyColor || AFH_COLORS.navy;
  const previewTurquoise = settings.brandTurquoiseColor || AFH_COLORS.turquoise;

  const handleUploadBrandLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setNotice('حجم الشعار يتجاوز 4 ميجابايت.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({ brandLogoDataUrl: reader.result });
        setNotice('تم تحديث شعار الهوية بنجاح وتطبيقه على الواجهة.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#162033] rounded-2xl border border-[#CBD5E1] dark:border-slate-700 max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#13879A]" />
            <div>
              <h2 id="settings-modal-title" className="text-base font-bold text-[#2A3890] dark:text-white">
                إعدادات منصة <span dir="ltr">AFH AI</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                تحكم في المظهر، الهوية البصرية، النماذج المفعّلة، الصوت، الفيديو، والخصوصية.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] dark:hover:text-white hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          <nav
            aria-label="أقسام الإعدادات"
            className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-e border-[#E2E8F0] dark:border-slate-700 bg-[#F6F8FA] dark:bg-[#0F1B2E] p-2.5 flex sm:flex-col gap-1 overflow-x-auto"
          >
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#2A3890] text-white'
                      : 'text-[#2D3748] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-[#2A3890] dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#00BFB2]' : 'text-[#13879A]'}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-[#2D3748] dark:text-slate-200">
            {notice && (
              <div className="p-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {activeTab === 'general' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">لغة الواجهة الأساسية</span>
                    <select
                      value={settings.language}
                      onChange={(e) =>
                        onUpdateSettings({ language: e.target.value === 'en' ? 'en' : 'ar' })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="ar">العربية (RTL)</option>
                      <option value="en">English / ثنائي الاتجاه</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">مساحة العمل الافتراضية</span>
                    <select
                      value={settings.defaultWorkspace}
                      onChange={(e) =>
                        onUpdateSettings({ defaultWorkspace: e.target.value as WorkspaceSection })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="chat">المحادثة الذكية</option>
                      <option value="images">إنشاء الصور</option>
                      <option value="production">إنتاج الفيديو والمشاهد</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">كثافة العرض</span>
                    <select
                      value={settings.density}
                      onChange={(e) =>
                        onUpdateSettings({
                          density: e.target.value === 'compact' ? 'compact' : 'comfortable',
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="comfortable">مريح (Comfortable)</option>
                      <option value="compact">مكثف (Compact)</option>
                    </select>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-5" data-testid="settings-branding-tab">
                {/* Live Identity Preview Card */}
                <div
                  data-testid="branding-live-preview"
                  className="rounded-2xl border border-[#CBD5E1] dark:border-slate-700 overflow-hidden shadow-xs"
                >
                  <div
                    style={{
                      background: `linear-gradient(135deg, ${previewNavy} 0%, ${previewPrimary} 55%, ${previewTurquoise} 100%)`,
                    }}
                    className="p-4 text-white flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-11 rounded-xl bg-white p-0.5 border border-white/20 overflow-hidden flex items-center justify-center shrink-0">
                        <img
                          src={previewLogo}
                          alt="معاينة شعار الهوية"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = FALLBACK_AFH_LOGO_PATH;
                          }}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p dir="ltr" className="text-sm font-extrabold text-right">
                          AFH AI
                        </p>
                        <p className="text-[11px] text-slate-100">
                          معاينة فورية للهوية والألوان والخط المفعّل
                        </p>
                      </div>
                    </div>
                    <span
                      style={{ backgroundColor: previewBlue }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white shrink-0"
                    >
                      زر أساسي
                    </span>
                  </div>
                </div>

                {/* Brand Logo Upload */}
                <div className="p-3.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/60 space-y-2.5">
                  <span className="block font-bold text-[#2A3890] dark:text-sky-300">
                    شعار الهوية (Logo)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleUploadBrandLogo}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2A3890] hover:bg-[#1746D1] text-white font-bold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00BFB2]" />
                      <span>رفع شعار مخصص</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ brandLogoDataUrl: undefined });
                        setNotice('تمت استعادة شعار AFH AI الرسمي.');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#2D3748] dark:text-slate-200 font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#13879A]" />
                      <span>الشعار الرسمي الافتراضي</span>
                    </button>
                  </div>
                </div>

                {/* Theme Mode */}
                <div className="space-y-1.5">
                  <span className="block font-bold text-[#2A3890] dark:text-sky-300">
                    وضع العرض (Theme)
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'light', label: 'نهاري (Light)' },
                      { id: 'dark', label: 'ليلي (Dark)' },
                      { id: 'system', label: 'حسب النظام' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            theme: opt.id as AppSettings['theme'],
                          })
                        }
                        className={`py-2 px-3 rounded-xl border font-bold cursor-pointer ${
                          settings.theme === opt.id
                            ? 'border-[#13879A] bg-[#13879A]/12 text-[#2A3890] dark:text-[#00BFB2]'
                            : 'border-[#CBD5E1] dark:border-slate-700 hover:bg-[#F6F8FA] dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Brand Presets */}
                <div className="space-y-1.5">
                  <span className="block font-bold text-[#2A3890] dark:text-sky-300">
                    لوحات ألوان الهوية الجاهزة
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {BRAND_COLOR_PRESETS.map((preset) => {
                      const active =
                        (settings.brandPrimaryColor || AFH_COLORS.royalBlue) === preset.primaryColor &&
                        (settings.brandNavyColor || AFH_COLORS.navy) === preset.navyColor;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onUpdateSettings({
                              brandPrimaryColor: preset.primaryColor,
                              brandStrongBlue: preset.strongBlue,
                              brandNavyColor: preset.navyColor,
                              brandTurquoiseColor: preset.turquoiseColor,
                              accentColor: preset.accentColor,
                            });
                            setNotice(`تم تطبيق لوحة الألوان: ${preset.label}`);
                          }}
                          className={`p-2.5 rounded-xl border text-start space-y-2 cursor-pointer transition-colors ${
                            active
                              ? 'border-[#13879A] bg-[#13879A]/10'
                              : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#13879A]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded" style={{ backgroundColor: preset.navyColor }} />
                            <span className="w-4 h-4 rounded" style={{ backgroundColor: preset.primaryColor }} />
                            <span className="w-4 h-4 rounded" style={{ backgroundColor: preset.strongBlue }} />
                            <span className="w-4 h-4 rounded" style={{ backgroundColor: preset.turquoiseColor }} />
                          </div>
                          <p className="text-[11px] font-bold text-[#2A3890] dark:text-slate-100">
                            {preset.label}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Color Pickers */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="p-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/60 space-y-1">
                    <span className="block text-[11px] font-bold">اللون الأساسي</span>
                    <input
                      type="color"
                      value={previewPrimary}
                      onChange={(e) => onUpdateSettings({ brandPrimaryColor: e.target.value })}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="p-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/60 space-y-1">
                    <span className="block text-[11px] font-bold">الأزرق القوي</span>
                    <input
                      type="color"
                      value={previewBlue}
                      onChange={(e) => onUpdateSettings({ brandStrongBlue: e.target.value })}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="p-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/60 space-y-1">
                    <span className="block text-[11px] font-bold">الشريط الكحلي</span>
                    <input
                      type="color"
                      value={previewNavy}
                      onChange={(e) => onUpdateSettings({ brandNavyColor: e.target.value })}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="p-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/60 space-y-1">
                    <span className="block text-[11px] font-bold">التركواز</span>
                    <input
                      type="color"
                      value={previewTurquoise}
                      onChange={(e) => onUpdateSettings({ brandTurquoiseColor: e.target.value })}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                </div>

                {/* Font Preference */}
                <div className="space-y-1.5">
                  <span className="block font-bold text-[#2A3890] dark:text-sky-300">
                    خط الواجهة المفضل
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'cairo', label: 'Cairo (عربي قياسي)' },
                      { id: 'jakarta', label: 'Plus Jakarta Sans' },
                      { id: 'mono', label: 'JetBrains Mono' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            fontPreference: f.id as AppSettings['fontPreference'],
                          })
                        }
                        className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                          (settings.fontPreference || 'cairo') === f.id
                            ? 'border-[#13879A] bg-[#13879A]/12 text-[#2A3890] dark:text-[#00BFB2]'
                            : 'border-[#CBD5E1] dark:border-slate-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'ai' && (
              <div className="space-y-4">
                <label className="block space-y-1">
                  <span className="font-bold text-[#2A3890] dark:text-sky-300">
                    نموذج المحادثة الافتراضي
                  </span>
                  <select
                    value={settings.defaultModel}
                    onChange={(e) => onUpdateSettings({ defaultModel: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  >
                    {models
                      .filter((m) => m.capabilities.includes('chat'))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} {m.configured ? '· جاهز' : '· غير مهيأ'}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-[#CBD5E1] dark:border-slate-700">
                  <div>
                    <p className="font-bold text-[#2A3890] dark:text-sky-300">
                      البث الحي المباشر للإجابات (Streaming SSE)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      عرض الكلمات فور توليدها مع زر إيقاف فوري أثناء التوليد
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.streamingEnabled}
                    onChange={(e) => onUpdateSettings({ streamingEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#2A3890]"
                  />
                </label>

                <div className="space-y-2">
                  <span className="block font-bold text-[#2A3890] dark:text-sky-300">
                    حالة النماذج المتصلة بالخادم
                  </span>
                  <div className="space-y-1.5">
                    {models.map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/60 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p dir="ltr" className="font-bold text-[#2A3890] dark:text-sky-300 text-end truncate">
                            {m.name}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                            {m.descriptionAr}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            m.configured
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {m.configured ? 'جاهز' : 'غير مهيأ'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'voice' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">مزوّد الصوت المفضل</span>
                    <select
                      value={settings.preferredVoiceProvider}
                      onChange={(e) =>
                        onUpdateSettings({
                          preferredVoiceProvider: e.target.value as VoiceProvider,
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="gemini">Gemini Speech TTS (مدمج)</option>
                      <option value="elevenlabs">ElevenLabs Multilingual v2</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">الصوت الافتراضي</span>
                    <select
                      value={settings.preferredGeminiVoice}
                      onChange={(e) =>
                        onUpdateSettings({ preferredGeminiVoice: e.target.value as VoiceName })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="Charon">Charon — رجالي دافئ</option>
                      <option value="Fenrir">Fenrir — عميق ورصين</option>
                      <option value="Puck">Puck — شبابي حيوي</option>
                      <option value="Kore">Kore — نسائي احترافي</option>
                      <option value="Zephyr">Zephyr — نسائي هادئ</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">
                      سرعة قراءة الردود الصوتية
                    </span>
                    <span dir="ltr" className="font-mono-tabular font-bold text-[#13879A]">
                      {settings.playbackSpeed.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.5}
                    step={0.05}
                    dir="ltr"
                    value={settings.playbackSpeed}
                    onChange={(e) => onUpdateSettings({ playbackSpeed: Number(e.target.value) })}
                    className="w-full accent-[#13879A]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'media' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">
                      نسبة الأبعاد الافتراضية
                    </span>
                    <select
                      value={settings.defaultAspectRatio}
                      onChange={(e) =>
                        onUpdateSettings({ defaultAspectRatio: e.target.value as AspectRatio })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="9:16">9:16 عمودي</option>
                      <option value="16:9">16:9 عريض</option>
                      <option value="1:1">1:1 مربع</option>
                      <option value="4:5">4:5 بوست</option>
                      <option value="21:9">21:9 سينمائي</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">
                      معدل الإطارات الافتراضي (FPS)
                    </span>
                    <select
                      value={settings.defaultFps}
                      onChange={(e) =>
                        onUpdateSettings({ defaultFps: Number(e.target.value) === 60 ? 60 : 30 })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value={30}>30 إطار/ث</option>
                      <option value={60}>60 إطار/ث</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">
                      أسلوب العرض الافتراضي
                    </span>
                    <select
                      value={settings.defaultVideoStyle}
                      onChange={(e) =>
                        onUpdateSettings({ defaultVideoStyle: e.target.value as VideoStyle })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option value="whiteboard">لوحة بيضاء (Whiteboard)</option>
                      <option value="blackboard">لوحة داكنة</option>
                      <option value="grid-notebook">شبكة رسم هندسية</option>
                      <option value="motion-gradient">موشن جرافيك</option>
                      <option value="dark-promo">إعلاني داكن</option>
                      <option value="kinetic-typography">تايبوجرافي ريلز</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#2A3890] dark:text-sky-300">
                        مستوى صوت الموسيقى الافتراضي
                      </span>
                      <span className="font-mono-tabular font-bold text-[#13879A]">
                        {Math.round(settings.defaultMusicVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      dir="ltr"
                      value={settings.defaultMusicVolume}
                      onChange={(e) =>
                        onUpdateSettings({ defaultMusicVolume: Number(e.target.value) })
                      }
                      className="w-full accent-[#13879A]"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl border border-[#CBD5E1] dark:border-slate-700">
                  <span className="font-bold text-[#2A3890] dark:text-sky-300">
                    إظهار العلامة المائية الرسمية AFH AI
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.showWatermark}
                    onChange={(e) => onUpdateSettings({ showWatermark: e.target.checked })}
                    className="w-4 h-4 accent-[#2A3890]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'storage' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-[#F6F8FA] dark:bg-slate-800/60 border border-[#CBD5E1] dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#2A3890] dark:text-sky-300">
                      حالة المزامنة السحابية (PostgreSQL):
                    </span>
                    <span
                      className={`font-bold ${
                        isCloudSignedIn ? 'text-[#10B981]' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isCloudSignedIn ? 'متصل ومسجل الدخول' : 'وضع محلي فقط (سجّل الدخول للمزامنة)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    المحادثات المؤقتة لا يتم حفظها إطلاقاً في المتصفح أو قاعدة البيانات وتُمحى عند الإغلاق.
                  </p>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl border border-[#CBD5E1] dark:border-slate-700">
                  <span className="font-bold text-[#2A3890] dark:text-sky-300">
                    بدء المحادثات الجديدة كوضع مؤقت افتراضياً
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.temporaryChatDefault}
                    onChange={(e) => onUpdateSettings({ temporaryChatDefault: e.target.checked })}
                    className="w-4 h-4 accent-[#2A3890]"
                  />
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearTemporaryChats();
                      setNotice('تم مسح جميع المحادثات المؤقتة بنجاح.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 hover:border-[#13879A] font-bold text-[#2A3890] dark:text-sky-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[#FF6F61]" />
                    <span>مسح المحادثات المؤقتة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClearCachedAssets();
                      setNotice('تم تنظيف ذاكرة الصور والمعاينات المحلية.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/30 font-bold text-red-700 dark:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>تنظيف الذاكرة المؤقتة المحلية</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
