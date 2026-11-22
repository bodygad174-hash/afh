import React, { useState } from 'react';
import {
  Cpu,
  Database,
  Film,
  Mic,
  Palette,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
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
  { id: 'appearance', label: 'المظهر', icon: Palette },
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

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl border border-[#CBD5E1] max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#FF6F61]" />
            <div>
              <h2 id="settings-modal-title" className="text-base font-bold text-[#2A3890]">
                إعدادات منصة <span dir="ltr">AFH Nexus</span>
              </h2>
              <p className="text-xs text-slate-600">
                تحكم في المظهر، النماذج المفعّلة، الصوت، معايير الفيديو، والخصوصية.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] hover:bg-[#F6F8FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          <nav
            aria-label="أقسام الإعدادات"
            className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-e border-[#E2E8F0] bg-[#F6F8FA] p-2.5 flex sm:flex-col gap-1 overflow-x-auto"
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
                      : 'text-[#2D3748] hover:bg-white hover:text-[#2A3890]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#FF6F61]' : 'text-[#2A3890]'}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-[#2D3748]">
            {notice && (
              <div className="p-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-emerald-800 font-semibold">
                {notice}
              </div>
            )}

            {activeTab === 'general' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890]">لغة الواجهة الأساسية</span>
                    <select
                      value={settings.language}
                      onChange={(e) =>
                        onUpdateSettings({ language: e.target.value === 'en' ? 'en' : 'ar' })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                    >
                      <option value="ar">العربية (RTL)</option>
                      <option value="en">English / ثنائي الاتجاه</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890]">مساحة العمل الافتراضية عند الفتح</span>
                    <select
                      value={settings.defaultWorkspace}
                      onChange={(e) =>
                        onUpdateSettings({ defaultWorkspace: e.target.value as WorkspaceSection })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                    >
                      <option value="chat">المحادثة الذكية</option>
                      <option value="images">إنشاء الصور</option>
                      <option value="production">إنتاج الفيديو والمشاهد</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890]">كثافة العرض</span>
                    <select
                      value={settings.density}
                      onChange={(e) =>
                        onUpdateSettings({
                          density: e.target.value === 'compact' ? 'compact' : 'comfortable',
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                    >
                      <option value="comfortable">مريح (Comfortable)</option>
                      <option value="compact">مكثف (Compact)</option>
                    </select>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <span className="block font-bold text-[#2A3890]">سمة الألوان (Theme)</span>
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
                            ? 'border-[#FF6F61] bg-[#2A3890]/10 text-[#2A3890]'
                            : 'border-[#CBD5E1] hover:bg-[#F6F8FA]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block font-bold text-[#2A3890]">اللون التفاعلي المميز</span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { color: '#FF6F61', label: 'مرجاني حيوي' },
                      { color: '#2A3890', label: 'نيلي ملكي' },
                      { color: '#13879A', label: 'فيروزي تقني' },
                      { color: '#10B981', label: 'زمردي' },
                    ].map((item) => (
                      <button
                        key={item.color}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            accentColor: item.color as AppSettings['accentColor'],
                          })
                        }
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border font-semibold cursor-pointer ${
                          settings.accentColor === item.color
                            ? 'border-[#2A3890] bg-[#EDF2F7]'
                            : 'border-[#CBD5E1]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl border border-[#CBD5E1]">
                  <span className="font-bold text-[#2A3890]">طي الشريط الجانبي افتراضياً</span>
                  <input
                    type="checkbox"
                    checked={settings.sidebarCollapsedDefault}
                    onChange={(e) =>
                      onUpdateSettings({ sidebarCollapsedDefault: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#2A3890]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'ai' && (
              <div className="space-y-4">
                <label className="block space-y-1">
                  <span className="font-bold text-[#2A3890]">نموذج المحادثة الافتراضي</span>
                  <select
                    value={settings.defaultModel}
                    onChange={(e) => onUpdateSettings({ defaultModel: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                  >
                    {models
                      .filter((m) => m.capabilities.includes('chat'))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} {m.configured ? '· مفعّل' : '· غير مهيأ'}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-[#CBD5E1]">
                  <div>
                    <p className="font-bold text-[#2A3890]">البث الحي المباشر للإجابات (Streaming SSE)</p>
                    <p className="text-[11px] text-slate-500">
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
                  <span className="block font-bold text-[#2A3890]">حالة النماذج المتصلة بالخادم</span>
                  <div className="space-y-1.5">
                    {models.map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F6F8FA] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p dir="ltr" className="font-bold text-[#2A3890] text-end truncate">
                            {m.name}
                          </p>
                          <p className="text-[11px] text-slate-600 truncate">{m.descriptionAr}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            m.configured
                              ? m.tier === 'paid-tier-required'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {m.configured
                            ? m.tier === 'paid-tier-required'
                              ? 'مفعّل (فئة مدفوعة)'
                              : 'جاهز'
                            : 'غير مهيأ'}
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
                    <span className="font-bold text-[#2A3890]">مزوّد الصوت المفضل</span>
                    <select
                      value={settings.preferredVoiceProvider}
                      onChange={(e) =>
                        onUpdateSettings({
                          preferredVoiceProvider: e.target.value as VoiceProvider,
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                    >
                      <option value="gemini">Gemini Speech TTS (مدمج)</option>
                      <option value="elevenlabs">ElevenLabs Multilingual v2</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890]">الصوت الافتراضي</span>
                    <select
                      value={settings.preferredGeminiVoice}
                      onChange={(e) =>
                        onUpdateSettings({ preferredGeminiVoice: e.target.value as VoiceName })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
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
                    <span className="font-bold text-[#2A3890]">سرعة قراءة الردود الصوتية</span>
                    <span dir="ltr" className="font-mono-tabular font-bold text-[#FF6F61]">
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
                    className="w-full accent-[#FF6F61]"
                  />
                </label>
              </div>
            )}

            {activeTab === 'media' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890]">نسبة الأبعاد الافتراضية</span>
                    <select
                      value={settings.defaultAspectRatio}
                      onChange={(e) =>
                        onUpdateSettings({ defaultAspectRatio: e.target.value as AspectRatio })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                    >
                      <option value="9:16">9:16 عمودي</option>
                      <option value="16:9">16:9 عريض</option>
                      <option value="1:1">1:1 مربع</option>
                      <option value="4:5">4:5 بوست</option>
                      <option value="21:9">21:9 سينمائي</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890]">معدل الإطارات الافتراضي (FPS)</span>
                    <select
                      value={settings.defaultFps}
                      onChange={(e) =>
                        onUpdateSettings({ defaultFps: Number(e.target.value) === 60 ? 60 : 30 })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                    >
                      <option value={30}>30 إطار/ث</option>
                      <option value={60}>60 إطار/ث</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#2A3890]">أسلوب العرض الافتراضي</span>
                    <select
                      value={settings.defaultVideoStyle}
                      onChange={(e) =>
                        onUpdateSettings({ defaultVideoStyle: e.target.value as VideoStyle })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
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
                      <span className="font-bold text-[#2A3890]">مستوى صوت الموسيقى الافتراضي</span>
                      <span className="font-mono-tabular font-bold text-[#FF6F61]">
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
                      className="w-full accent-[#FF6F61]"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl border border-[#CBD5E1]">
                  <span className="font-bold text-[#2A3890]">إظهار العلامة المائية الرسمية AFH Nexus</span>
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
                <div className="p-3.5 rounded-xl bg-[#F6F8FA] border border-[#CBD5E1] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#2A3890]">حالة المزامنة السحابية (PostgreSQL):</span>
                    <span
                      className={`font-bold ${
                        isCloudSignedIn ? 'text-[#10B981]' : 'text-slate-600'
                      }`}
                    >
                      {isCloudSignedIn ? 'متصل ومسجل الدخول' : 'وضع محلي فقط (سجّل الدخول للمزامنة)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    المحادثات المؤقتة لا يتم حفظها إطلاقاً في المتصفح أو قاعدة البيانات وتُمحى عند الإغلاق.
                  </p>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl border border-[#CBD5E1]">
                  <span className="font-bold text-[#2A3890]">بدء المحادثات الجديدة كوضع مؤقت افتراضياً</span>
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] hover:border-[#FF6F61] font-bold text-[#2A3890] cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 hover:bg-red-50 font-bold text-red-700 cursor-pointer"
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
