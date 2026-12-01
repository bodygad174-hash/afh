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
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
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
import { AFHLogo } from './AFHLogo';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  models: AIModelInfo[];
  isCloudSignedIn: boolean;
  isAdmin?: boolean;
  onOpenAuthModal?: () => void;
  onClearTemporaryChats: () => void;
  onClearCachedAssets: () => void;
}

type SettingsTab = 'general' | 'appearance' | 'ai' | 'voice' | 'media' | 'storage';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  models,
  isCloudSignedIn,
  isAdmin = false,
  onOpenAuthModal,
  onClearTemporaryChats,
  onClearCachedAssets,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [notice, setNotice] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const isAr = settings.language !== 'en';
  const previewPrimary = settings.brandPrimaryColor || AFH_COLORS.electricBlue;
  const previewBlue = settings.brandStrongBlue || AFH_COLORS.cyan;
  const previewNavy = settings.brandNavyColor || AFH_COLORS.deepNavy;
  const previewTurquoise = settings.brandTurquoiseColor || AFH_COLORS.turquoise;

  const tabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'general', label: isAr ? 'عام' : 'General', icon: Settings },
    { id: 'appearance', label: isAr ? 'المظهر والهوية' : 'Appearance', icon: Palette },
    { id: 'ai', label: isAr ? 'النماذج والبث' : 'AFH Models', icon: Cpu },
    { id: 'voice', label: isAr ? 'الصوت' : 'Voice', icon: Mic },
    { id: 'media', label: isAr ? 'الإعلام والفيديو' : 'Media & Video', icon: Film },
    { id: 'storage', label: isAr ? 'التخزين والحساب' : 'Storage & Privacy', icon: Database },
  ];

  const handleUploadBrandLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setNotice(isAr ? 'حجم الشعار يتجاوز 4 ميجابايت.' : 'Logo exceeds 4 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({ brandLogoDataUrl: reader.result });
        setNotice(
          isAr
            ? 'تم تحديث الشعار المخصص وتطبيقه على استوديو الفيديو.'
            : 'Custom brand logo saved for video studio frames.'
        );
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
      className="fixed inset-0 z-50 bg-[#080D19]/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#101A30] text-[#080D19] dark:text-[#F5F8FF] rounded-2xl border border-slate-200 dark:border-slate-700 max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-50 dark:bg-[#080D19]">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-[#00D5FF]" />
            <div>
              <h2 id="settings-modal-title" className="text-base font-extrabold">
                {isAr ? 'إعدادات منصة AFH AI' : 'AFH AI Settings'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'تحكم في اللغة، المظهر، النماذج المفعّلة، الصوت، الفيديو، والخصوصية.'
                  : 'Customize language, theme, default AFH model, voice, media, and privacy.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق الإعدادات' : 'Close Settings'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#1677FF] dark:text-slate-400 dark:hover:text-[#00D5FF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          <nav
            aria-label={isAr ? 'أقسام الإعدادات' : 'Settings Sections'}
            className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-e border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] p-2.5 flex sm:flex-col gap-1 overflow-x-auto"
          >
            {tabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1677FF] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#101A30]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#00D5FF]' : 'text-[#00D5FF]'}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            {notice && (
              <div className="p-3 rounded-xl bg-[#00E6C7]/12 border border-[#00E6C7]/35 text-emerald-800 dark:text-[#00E6C7] font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {activeTab === 'general' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'لغة الواجهة الأساسية' : 'Primary Language'}
                    </span>
                    <select
                      value={settings.language}
                      onChange={(e) =>
                        onUpdateSettings({ language: e.target.value === 'en' ? 'en' : 'ar' })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value="ar">العربية (RTL)</option>
                      <option value="en">English (LTR)</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'مساحة العمل الافتراضية' : 'Default Workspace'}
                    </span>
                    <select
                      value={settings.defaultWorkspace}
                      onChange={(e) =>
                        onUpdateSettings({ defaultWorkspace: e.target.value as WorkspaceSection })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value="home">{isAr ? 'الصفحة الرئيسية' : 'Home Page'}</option>
                      <option value="chat">{isAr ? 'المحادثة الذكية' : 'AI Chat'}</option>
                      <option value="images">{isAr ? 'إنشاء الصور' : 'Image Studio'}</option>
                      <option value="production">{isAr ? 'إنتاج الفيديو والمشاهد' : 'Video Studio'}</option>
                      {isAdmin && <option value="admin">{isAr ? 'لوحة الإدارة' : 'Admin Dashboard'}</option>}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'كثافة العرض' : 'Display Density'}
                    </span>
                    <select
                      value={settings.density}
                      onChange={(e) =>
                        onUpdateSettings({
                          density: e.target.value === 'compact' ? 'compact' : 'comfortable',
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value="comfortable">{isAr ? 'مريح (Comfortable)' : 'Comfortable'}</option>
                      <option value="compact">{isAr ? 'مكثف (Compact)' : 'Compact'}</option>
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
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs"
                >
                  <div
                    style={{
                      background: `linear-gradient(135deg, ${previewNavy} 0%, ${previewPrimary} 55%, ${previewTurquoise} 100%)`,
                    }}
                    className="p-4 text-white flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {settings.brandLogoDataUrl ? (
                        <img
                          src={settings.brandLogoDataUrl}
                          alt="Custom Brand Logo"
                          className="h-10 w-auto max-w-[120px] rounded-lg bg-white/10 p-1 object-contain"
                        />
                      ) : (
                        <AFHLogo
                          variant="horizontal"
                          size="md"
                          tone="dark"
                          subtitle={
                            isAr ? 'معاينة الهوية والألوان المفعّلة' : 'Live Brand Theme Preview'
                          }
                        />
                      )}
                    </div>
                    <span
                      style={{ backgroundColor: previewBlue }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-[#080D19] shrink-0"
                    >
                      {isAr ? 'معاينة' : 'Preview'}
                    </span>
                  </div>
                </div>

                {/* Custom Studio Watermark Logo Upload */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] space-y-2.5">
                  <span className="block font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'شعار مخصص لمشاهد الفيديو (اختياري)' : 'Custom Video Watermark Logo (Optional)'}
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 text-white font-bold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00D5FF]" />
                      <span>{isAr ? 'رفع شعار مخصص' : 'Upload Logo'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ brandLogoDataUrl: undefined });
                        setNotice(
                          isAr ? 'تمت استعادة شعار AFH AI الرسمي.' : 'Restored official AFH AI logo.'
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#00E6C7]" />
                      <span>{isAr ? 'الشعار الرسمي الافتراضي' : 'Default AFH Logo'}</span>
                    </button>
                  </div>
                </div>

                {/* Theme Mode */}
                <div className="space-y-1.5">
                  <span className="block font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'وضع العرض (Theme)' : 'Display Theme'}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'dark', label: isAr ? 'ليلي (Dark)' : 'Dark' },
                      { id: 'light', label: isAr ? 'نهاري (Light)' : 'Light' },
                      { id: 'system', label: isAr ? 'حسب النظام' : 'System' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ theme: opt.id as AppSettings['theme'] })
                        }
                        className={`py-2 px-3 rounded-xl border font-bold cursor-pointer ${
                          settings.theme === opt.id
                            ? 'border-[#00D5FF] bg-[#1677FF]/12 text-[#1677FF] dark:text-[#00D5FF]'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#080D19]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Brand Presets */}
                <div className="space-y-1.5">
                  <span className="block font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'لوحات ألوان الهوية الجاهزة' : 'Brand Color Presets'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {BRAND_COLOR_PRESETS.map((preset) => {
                      const active =
                        (settings.brandPrimaryColor || AFH_COLORS.electricBlue) ===
                          preset.primaryColor &&
                        (settings.brandNavyColor || AFH_COLORS.deepNavy) === preset.navyColor;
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
                            setNotice(`${isAr ? 'تم تطبيق:' : 'Applied:'} ${preset.label}`);
                          }}
                          className={`p-2.5 rounded-xl border text-start space-y-2 cursor-pointer transition-colors ${
                            active
                              ? 'border-[#00D5FF] bg-[#1677FF]/10'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00D5FF]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-4 h-4 rounded"
                              style={{ backgroundColor: preset.navyColor }}
                            />
                            <span
                              className="w-4 h-4 rounded"
                              style={{ backgroundColor: preset.primaryColor }}
                            />
                            <span
                              className="w-4 h-4 rounded"
                              style={{ backgroundColor: preset.strongBlue }}
                            />
                            <span
                              className="w-4 h-4 rounded"
                              style={{ backgroundColor: preset.turquoiseColor }}
                            />
                          </div>
                          <p className="text-[11px] font-bold">{preset.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Color Pickers */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] space-y-1">
                    <span className="block text-[11px] font-bold">
                      {isAr ? 'الأزرق الكهربائي' : 'Electric Blue'}
                    </span>
                    <input
                      type="color"
                      value={previewPrimary}
                      onChange={(e) => onUpdateSettings({ brandPrimaryColor: e.target.value })}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] space-y-1">
                    <span className="block text-[11px] font-bold">{isAr ? 'السيان' : 'Cyan'}</span>
                    <input
                      type="color"
                      value={previewBlue}
                      onChange={(e) => onUpdateSettings({ brandStrongBlue: e.target.value })}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] space-y-1">
                    <span className="block text-[11px] font-bold">
                      {isAr ? 'الكحلي العميق' : 'Deep Navy'}
                    </span>
                    <input
                      type="color"
                      value={previewNavy}
                      onChange={(e) => onUpdateSettings({ brandNavyColor: e.target.value })}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </label>
                  <label className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] space-y-1">
                    <span className="block text-[11px] font-bold">
                      {isAr ? 'الفيروزي' : 'Turquoise'}
                    </span>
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
                  <span className="block font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'خط الواجهة المفضل' : 'Interface Font'}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'cairo', label: 'Cairo (عربي)' },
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
                            ? 'border-[#00D5FF] bg-[#1677FF]/12 text-[#1677FF] dark:text-[#00D5FF]'
                            : 'border-slate-200 dark:border-slate-700'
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
                  <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'نموذج AFH الافتراضي للمحادثة' : 'Default AFH Chat Model'}
                  </span>
                  <select
                    value={settings.defaultModel}
                    onChange={(e) => onUpdateSettings({ defaultModel: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                  >
                    {models
                      .filter((m) => m.capabilities.includes('chat'))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}{' '}
                          {m.enabled && m.configured
                            ? isAr
                              ? '· متاح'
                              : '· Ready'
                            : isAr
                              ? '· غير مهيأ'
                              : '· Setup Needed'}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'البث الحي المباشر للإجابات (Streaming)' : 'Real-time Response Streaming'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isAr
                        ? 'عرض الكلمات فور توليدها مع إمكانية الإيقاف الفوري'
                        : 'Stream output token-by-token with instant stop control'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.streamingEnabled}
                    onChange={(e) => onUpdateSettings({ streamingEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#1677FF]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'إرسال الرسالة بالضغط على Enter' : 'Press Enter to Send'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isAr
                        ? 'Shift + Enter لإضافة سطر جديد داخل المحرر'
                        : 'Use Shift + Enter for a new line in the composer'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.enterToSend}
                    onChange={(e) => onUpdateSettings({ enterToSend: e.target.checked })}
                    className="w-4 h-4 accent-[#1677FF]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'تفعيل الذاكرة الشخصية للحساب' : 'Enable Account Memory'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isAr
                        ? 'حفظ التفضيلات التي توافق عليها عبر جلساتك السحابية'
                        : 'Persist your explicitly saved preferences across cloud sessions'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="settings-memory-toggle"
                    checked={settings.memoryEnabled ?? true}
                    onChange={(e) => onUpdateSettings({ memoryEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#1677FF]"
                  />
                </label>

                <div className="space-y-2">
                  <span className="block font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'نماذج AFH AI المتوفرة' : 'AFH AI Model Catalog'}
                  </span>
                  <div className="space-y-1.5">
                    {models.map((m) => {
                      const ready = m.enabled && m.configured;
                      return (
                        <div
                          key={m.id}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p dir="ltr" className="font-bold text-[#1677FF] dark:text-[#00D5FF] text-start truncate">
                              {m.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {isAr ? m.descriptionAr : m.descriptionEn}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-bold shrink-0 ${
                              ready ? 'text-[#00E6C7]' : 'text-amber-500'
                            }`}
                          >
                            {ready
                              ? isAr
                                ? 'متاح'
                                : 'Available'
                              : !m.enabled
                                ? isAr
                                  ? 'معطّل'
                                  : 'Disabled'
                                : isAr
                                  ? 'بانتظار التهيئة'
                                  : 'Needs Setup'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'voice' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'محرك الصوت المفضل' : 'AFH Voice Engine'}
                    </span>
                    <select
                      value={settings.preferredVoiceProvider}
                      onChange={(e) =>
                        onUpdateSettings({
                          preferredVoiceProvider: e.target.value as VoiceProvider,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value="gemini">
                        {isAr ? 'AFH Natural Voice (مدمج)' : 'AFH Natural Voice (Built-in)'}
                      </option>
                      <option value="elevenlabs">
                        {isAr ? 'AFH Pro Studio Voice' : 'AFH Pro Studio Voice'}
                      </option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'نبرة الصوت الافتراضية' : 'Default Voice Persona'}
                    </span>
                    <select
                      value={settings.preferredGeminiVoice}
                      onChange={(e) =>
                        onUpdateSettings({ preferredGeminiVoice: e.target.value as VoiceName })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value="Charon">Charon — Warm Male</option>
                      <option value="Fenrir">Fenrir — Deep Narrative</option>
                      <option value="Puck">Puck — Energetic</option>
                      <option value="Kore">Kore — Clear Studio Female</option>
                      <option value="Zephyr">Zephyr — Calm Female</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'سرعة القراءة الصوتية' : 'Playback Speed'}
                    </span>
                    <span dir="ltr" className="font-mono-tabular font-bold text-[#00D5FF]">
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
                    className="w-full accent-[#1677FF]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'media' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'نسبة الأبعاد الافتراضية' : 'Default Aspect Ratio'}
                    </span>
                    <select
                      value={settings.defaultAspectRatio}
                      onChange={(e) =>
                        onUpdateSettings({ defaultAspectRatio: e.target.value as AspectRatio })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value="9:16">9:16 Vertical</option>
                      <option value="16:9">16:9 Widescreen</option>
                      <option value="1:1">1:1 Square</option>
                      <option value="4:5">4:5 Social</option>
                      <option value="21:9">21:9 Cinema</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'معدل الإطارات (FPS)' : 'Default FPS'}
                    </span>
                    <select
                      value={settings.defaultFps}
                      onChange={(e) =>
                        onUpdateSettings({ defaultFps: Number(e.target.value) === 60 ? 60 : 30 })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value={30}>30 FPS</option>
                      <option value={60}>60 FPS</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'أسلوب العرض الافتراضي' : 'Default Video Style'}
                    </span>
                    <select
                      value={settings.defaultVideoStyle}
                      onChange={(e) =>
                        onUpdateSettings({ defaultVideoStyle: e.target.value as VideoStyle })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 text-xs"
                    >
                      <option value="whiteboard">Whiteboard</option>
                      <option value="blackboard">Blackboard</option>
                      <option value="grid-notebook">Grid Notebook</option>
                      <option value="motion-gradient">Motion Gradient</option>
                      <option value="dark-promo">Dark Promo</option>
                      <option value="kinetic-typography">Kinetic Typography</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                        {isAr ? 'مستوى صوت الموسيقى' : 'Default Music Volume'}
                      </span>
                      <span className="font-mono-tabular font-bold text-[#00D5FF]">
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
                      className="w-full accent-[#1677FF]"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'إظهار العلامة المائية الرسمية AFH AI' : 'Show Official AFH AI Watermark'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.showWatermark}
                    onChange={(e) => onUpdateSettings({ showWatermark: e.target.checked })}
                    className="w-4 h-4 accent-[#1677FF]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'storage' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'حالة المزامنة السحابية:' : 'Cloud Sync Status:'}
                    </span>
                    <span
                      className={`font-bold ${
                        isCloudSignedIn ? 'text-[#00E6C7]' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isCloudSignedIn
                        ? isAr
                          ? 'متصل ومسجل الدخول'
                          : 'Connected & Syncing'
                        : isAr
                          ? 'وضع محلي فقط (سجّل الدخول للمزامنة)'
                          : 'Local Mode (Sign in to sync)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isAr
                      ? 'المحادثات المؤقتة لا يتم حفظها في المتصفح أو الخادم وتُمحى عند الإغلاق.'
                      : 'Temporary chats are excluded from browser and cloud persistence.'}
                  </p>
                  {onOpenAuthModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuthModal();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1677FF] text-white text-[11px] font-bold cursor-pointer"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-[#00D5FF]" />
                      <span>{isAr ? 'إدارة الحساب والحصة' : 'Manage Account & Quota'}</span>
                    </button>
                  )}
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                    {isAr ? 'بدء المحادثات الجديدة كوضع مؤقت افتراضياً' : 'Start new chats in Temporary Mode'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.temporaryChatDefault}
                    onChange={(e) => onUpdateSettings({ temporaryChatDefault: e.target.checked })}
                    className="w-4 h-4 accent-[#1677FF]"
                  />
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearTemporaryChats();
                      setNotice(
                        isAr ? 'تم مسح جميع المحادثات المؤقتة بنجاح.' : 'Temporary chats cleared.'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#00D5FF] font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[#875BFF]" />
                    <span>{isAr ? 'مسح المحادثات المؤقتة' : 'Clear Temporary Chats'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClearCachedAssets();
                      setNotice(
                        isAr
                          ? 'تم تنظيف ذاكرة الصور والمعاينات المحلية.'
                          : 'Local cached assets cleared.'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/30 font-bold text-red-600 dark:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تنظيف الذاكرة المحلية' : 'Clear Local Cache'}</span>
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
