import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Clapperboard,
  Code2,
  Cpu,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { UILanguage } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type { AIModelInfo, WorkspaceSection } from '../types/studio';
import { CAPABILITY_LABELS, DEFAULT_PUBLIC_MODELS } from '../utils/modelRegistry';
import { AFHLogo, AFHModelBadgeIcon } from './AFHLogo';

interface HomePageProps {
  language: UILanguage;
  models: AIModelInfo[];
  onStartChatting: (modelId?: string) => void;
  onNavigateSection: (section: WorkspaceSection) => void;
}

const HERO_IMAGE_URL = '/src/assets/images/hero_afh_platform_1795436162148.jpg';

export const HomePage: React.FC<HomePageProps> = ({
  language,
  models,
  onStartChatting,
  onNavigateSection,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const isAr = language === 'ar';
  const copy = TRANSLATIONS[language];
  const displayModels = models.length > 0 ? models : DEFAULT_PUBLIC_MODELS;
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const features = [
    {
      icon: MessageSquare,
      accent: '#1677FF',
      title: isAr ? 'محادثة وبث حي لحظي' : 'Real-Time Streaming Chat',
      body: isAr
        ? 'استجابات متدفقة كلمة بكلمة مع إيقاف فوري، إعادة التوليد، تعديل الرسائل السابقة، وتنسيق الأكواد والجداول.'
        : 'Token-by-token SSE streaming with instant stop, edit & resend, regenerate, and rich Markdown/code blocks.',
      wide: true,
    },
    {
      icon: Code2,
      accent: '#00E6C7',
      title: isAr ? 'هندسة برمجيات متقدمة' : 'Engineering & Code Mode',
      body: isAr
        ? 'نموذج AFH Code المخصص لبناء الأنظمة، تصحيح الأخطاء، وشرح البنية البرمجية بوضوح.'
        : 'Dedicated AFH Code intelligence for architecture, debugging, SQL, and production TypeScript.',
      wide: false,
    },
    {
      icon: AudioLines,
      accent: '#00D5FF',
      title: isAr ? 'صوت مباشر وإملاء ذكي' : 'Live Voice & Transcription',
      body: isAr
        ? 'تحدث مع المنصة صوتياً بالعربية والإنجليزية أو حوّل تسجيلاتك إلى نصوص وتعليق صوتي متزامن.'
        : 'Two-way Arabic and English voice dialogue plus instant speech-to-text and voiceover synthesis.',
      wide: false,
    },
    {
      icon: ImageIcon,
      accent: '#875BFF',
      title: isAr ? 'استوديو الصور والفيديو' : 'AI Images & Video Studio',
      body: isAr
        ? 'أنشئ صوراً مرجعية عالية الدقة أو حوّل فكرتك إلى مشاهد فيديو متزامنة وجاهزة للتصدير.'
        : 'Generate custom visuals and multi-scene Canvas 2D video storyboards ready for WebM/MP4 export.',
      wide: true,
    },
  ];

  const steps = [
    {
      num: '01',
      title: isAr ? 'اختر نموذج AFH المناسب' : 'Select Your AFH Model',
      desc: isAr
        ? 'تنقّل بين 7 نماذج متخصصة للمحادثة السريعة، التحليل العميق، البرمجة، الدراسة، الإبداع، الرؤية، أو البحث.'
        : 'Pick from 7 specialized AFH models for speed, deep logic, coding, study, creativity, vision, or web research.',
    },
    {
      num: '02',
      title: isAr ? 'أدخل سؤالك أو أرفق ملفاتك' : 'Prompt or Attach Context',
      desc: isAr
        ? 'ارفع صوراً أو مستندات PDF أو أكواد أو صوتيات وتابع التحليل بدقة عبر واجهة واحدة متصلة.'
        : 'Attach images, PDFs, code, or audio directly in the unified composer with automatic capability validation.',
    },
    {
      num: '03',
      title: isAr ? 'احصل على نتائج قابلة للتنفيذ' : 'Ship & Sync Anywhere',
      desc: isAr
        ? 'انسخ الأكواد، ثبّت محادثاتك في السحابة، أو حوّل أفكارك فوراً إلى صور ومشاهد فيديو قابلة للتصدير.'
        : 'Copy structured outputs, sync conversations across devices, or launch directly into image and video export.',
    },
  ];

  return (
    <div
      data-testid="afh-homepage"
      className="flex-1 overflow-y-auto bg-[#F5F8FF] dark:bg-[#080D19] text-[#080D19] dark:text-[#F5F8FF]"
    >
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-3">
                <AFHLogo variant="animated" size="md" />
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  · {copy.slogan}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15] text-[#080D19] dark:text-[#F5F8FF]">
                {copy.home.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {copy.home.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  data-testid="hero-start-chatting-btn"
                  onClick={() => onStartChatting()}
                  className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-sm font-bold transition-colors shadow-sm cursor-pointer"
                >
                  <span>{copy.home.primaryCta}</span>
                  <ArrowIcon className="w-4 h-4 text-[#00D5FF]" />
                </button>

                <a
                  href="#afh-models"
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101A30] hover:border-[#00D5FF] text-sm font-bold text-[#080D19] dark:text-[#F5F8FF] transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#00E6C7]" />
                  <span>{copy.home.secondaryCta}</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#00D5FF]" />
                  <span>{isAr ? '7 نماذج متخصصة' : '7 Specialized Models'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00E6C7]" />
                  <span>{isAr ? 'مفاتيح تشغيل معزولة' : 'Server-Isolated Keys'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#875BFF]" />
                  <span>{isAr ? 'صور وفيديو وصوت' : 'Vision, Image & Video'}</span>
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-[#101A30] overflow-hidden shadow-2xl aspect-[16/10]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_URL}
                    alt={isAr ? 'منصة AFH AI الموحدة للذكاء الاصطناعي' : 'AFH AI Unified Intelligence Platform'}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-8 bg-gradient-to-br from-[#080D19] via-[#101A30] to-[#1677FF]/40">
                    <AFHLogo variant="animated" size="xl" tone="dark" />
                    <p className="text-sm font-bold text-[#F5F8FF] text-center">{copy.slogan}</p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#080D19]/95 via-[#080D19]/70 to-transparent flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p dir="ltr" className="text-xs font-bold text-[#00D5FF] text-start">
                      AFH AI Workspace
                    </p>
                    <p className="text-[11px] text-slate-200 truncate">
                      {isAr
                        ? 'محادثة متدفقة · برمجة · رؤية بصرية · إنتاج وسائط'
                        : 'Streaming Chat · Code · Vision · Media Production'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartChatting('afh-pro')}
                    className="px-3 py-1.5 rounded-lg bg-[#00D5FF] text-[#080D19] text-xs font-extrabold shrink-0 hover:brightness-105 cursor-pointer"
                  >
                    {copy.home.openWorkspace}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7 Branded AFH Models Showcase */}
      <section
        id="afh-models"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8"
      >
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#1677FF] dark:text-[#00D5FF]">
            {isAr ? 'منظومة النماذج الحصرية' : 'Exclusive AFH Model System'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold">{copy.home.modelsTitle}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.home.modelsSubtitle}
          </p>
        </div>

        <div
          data-testid="homepage-models-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          {displayModels.map((model) => {
            const isAvailable = model.enabled && model.configured;
            return (
              <div
                key={model.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-5 flex flex-col justify-between gap-4 hover:border-[#00D5FF]/60 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                      <AFHModelBadgeIcon modelId={model.id} className="w-5 h-5" />
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        isAvailable ? 'text-[#00E6C7]' : 'text-amber-500'
                      }`}
                    >
                      {isAvailable
                        ? isAr
                          ? 'متاح الآن'
                          : 'Available'
                        : isAr
                          ? 'بانتظار التهيئة'
                          : 'Needs Setup'}
                    </span>
                  </div>

                  <div>
                    <h3 dir="ltr" className="text-base font-extrabold text-start">
                      {model.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#1677FF] dark:text-[#00D5FF] mt-0.5">
                      {isAr ? model.badgeAr : model.badgeEn}
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isAr ? model.descriptionAr : model.descriptionEn}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {model.capabilities.slice(0, 3).map((cap, i) => (
                      <React.Fragment key={cap}>
                        {i > 0 && <span aria-hidden="true">·</span>}
                        <span>{isAr ? CAPABILITY_LABELS[cap].ar : CAPABILITY_LABELS[cap].en}</span>
                      </React.Fragment>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartChatting(model.id)}
                    className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] hover:bg-[#1677FF] hover:text-white hover:border-[#1677FF] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>{isAr ? `ابدأ مع ${model.name}` : `Launch ${model.name}`}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Platform Features Bento */}
      <section className="border-y border-slate-200 dark:border-slate-800/80 bg-white/60 dark:bg-[#101A30]/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold">{copy.home.featuresTitle}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{copy.home.featuresSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className={`${
                    feat.wide ? 'md:col-span-4' : 'md:col-span-2'
                  } rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-6 space-y-3`}
                >
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
                    style={{ backgroundColor: feat.accent }}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <h3 className="text-base font-extrabold">{feat.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {feat.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3-Step How It Works & Quick Workspace Links */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold">{copy.home.howTitle}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{copy.home.howSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {steps.map((st) => (
            <div
              key={st.num}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-6 space-y-3"
            >
              <span dir="ltr" className="font-mono-tabular text-xs font-extrabold text-[#00D5FF]">
                {st.num}
              </span>
              <h3 className="text-base font-extrabold">{st.title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {st.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Privacy & Security Banner */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-[#080D19] text-[#F5F8FF] p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <span className="w-11 h-11 rounded-xl bg-[#1677FF]/20 border border-[#00D5FF]/30 text-[#00E6C7] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </span>
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold">{copy.home.privacyTitle}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {copy.home.privacySubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateSection('images')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700 bg-[#101A30] hover:border-[#00D5FF] text-xs font-bold cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 text-[#00D5FF]" />
              <span>{copy.nav.images}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('production')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700 bg-[#101A30] hover:border-[#00E6C7] text-xs font-bold cursor-pointer"
            >
              <Clapperboard className="w-4 h-4 text-[#00E6C7]" />
              <span>{copy.nav.video}</span>
            </button>
            <button
              type="button"
              onClick={() => onStartChatting()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 text-xs font-bold text-white cursor-pointer"
            >
              <Cpu className="w-4 h-4" />
              <span>{copy.nav.startChatting}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#080D19]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <AFHLogo variant="horizontal" size="sm" subtitle={copy.slogan} />
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <button type="button" onClick={() => onStartChatting()} className="hover:text-[#00D5FF] cursor-pointer">
              {copy.nav.chat}
            </button>
            <a href="#afh-models" className="hover:text-[#00D5FF]">
              {copy.nav.models}
            </a>
            <button type="button" onClick={() => onNavigateSection('images')} className="hover:text-[#00D5FF] cursor-pointer">
              {copy.nav.images}
            </button>
            <button type="button" onClick={() => onNavigateSection('production')} className="hover:text-[#00D5FF] cursor-pointer">
              {copy.nav.video}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{copy.home.footerNote}</p>
        </div>
      </footer>
    </div>
  );
};
