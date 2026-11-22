import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  GripVertical,
  LayoutList,
  Loader2,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import { getEffectiveSceneDuration } from '../engine/timeline';
import type { AIVideoCategory, Scene, SubjectMode } from '../types/studio';
import type { LayoutMode } from '../utils/layoutMode';

interface SceneListPanelProps {
  layoutMode?: LayoutMode;
  scenes: Scene[];
  activeSceneId: string;
  brandTitle: string;
  subjectMode: SubjectMode;
  onChangeSubjectMode: (mode: SubjectMode) => void;
  onSelectScene: (id: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onMoveScene: (id: string, direction: 'up' | 'down') => void;
  onReorderScenes?: (fromIdx: number, toIdx: number) => void;
  onOpenStoryboard: () => void;
  onOpenTemplates?: () => void;
  onOpenCloudProjects?: () => void;
  onGenerateStoryboard: (
    topic: string,
    sceneCount: number,
    language: 'ar' | 'en',
    mode: 'topic' | 'script',
    videoType: AIVideoCategory,
    subjectMode: SubjectMode
  ) => Promise<void>;
  isGeneratingScenes: boolean;
  aiError: string | null;
}

export const SceneListPanel: React.FC<SceneListPanelProps> = ({
  layoutMode = 'desktop',
  scenes,
  activeSceneId,
  subjectMode,
  onChangeSubjectMode,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
  onReorderScenes,
  onOpenStoryboard,
  onOpenTemplates,
  onOpenCloudProjects,
  onGenerateStoryboard,
  isGeneratingScenes,
  aiError,
}) => {
  const [mode, setMode] = useState<'script' | 'topic'>('script');
  const [topic, setTopic] = useState('');
  const [sceneCount, setSceneCount] = useState(5);
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const [videoType, setVideoType] = useState<AIVideoCategory>('general');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGeneratingScenes) return;
    await onGenerateStoryboard(
      topic.trim(),
      sceneCount,
      language,
      mode,
      videoType,
      subjectMode
    );
  };

  const wrapperClass =
    layoutMode === 'desktop'
      ? 'w-full lg:w-[320px] xl:w-[340px] bg-white dark:bg-[#0F1B2E] border-e border-[#CBD5E1] dark:border-slate-800 flex flex-col shrink-0 overflow-hidden'
      : layoutMode === 'tablet'
        ? 'w-full flex-1 min-h-0 bg-white dark:bg-[#0F1B2E] flex flex-col overflow-hidden'
        : 'w-full bg-white dark:bg-[#162033] rounded-xl border border-[#CBD5E1] dark:border-slate-700 flex flex-col overflow-hidden';

  return (
    <aside aria-label="لوحة المشاهد والسيناريو" className={wrapperClass}>
      {/* AI Free-Text / Storyboard Generator */}
      <div className="p-4 border-b border-[#CBD5E1] dark:border-slate-800 bg-[#F6F8FA] dark:bg-slate-900/50">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-bold text-[#2A3890] dark:text-white">
            مولّد المشاهد بالذكاء الاصطناعي
          </h2>
          <div className="flex items-center gap-1 p-0.5 bg-[#EDF2F7] dark:bg-slate-800 rounded-md border border-[#E2E8F0] dark:border-slate-700">
            <button
              type="button"
              onClick={() => setMode('script')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'script'
                  ? 'bg-white text-[#2A3890] shadow-xs'
                  : 'text-[#2D3748] hover:text-[#2A3890]'
              }`}
            >
              نص حر
            </button>
            <button
              type="button"
              onClick={() => setMode('topic')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'topic'
                  ? 'bg-white text-[#2A3890] shadow-xs'
                  : 'text-[#2D3748] hover:text-[#2A3890]'
              }`}
            >
              فكرة
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div>
            <label htmlFor="ai-topic-input" className="sr-only">
              {mode === 'script' ? 'اكتب النص الكامل للفيديو' : 'موضوع الفيديو'}
            </label>
            <textarea
              id="ai-topic-input"
              rows={3}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                mode === 'script'
                  ? 'اكتب أو الصق النص كامل براحتك وسيقسّمه المساعد إلى مشاهد بمدة تلقائية...'
                  : 'مثال: عرض منتج ذكاء اصطناعي، شرح تقني، أو فيديو ريلز...'
              }
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#2D3748] placeholder:text-slate-400 focus:border-[#FF6F61] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <select
              aria-label="نوع الفيديو المطلوب"
              value={videoType}
              onChange={(e) => setVideoType(e.target.value as AIVideoCategory)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-[11px] text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
            >
              <option value="general">عرض عام</option>
              <option value="promo">إعلاني</option>
              <option value="reels">ريلز</option>
              <option value="story">قصة</option>
              <option value="business">أعمال</option>
              <option value="outro">خاتمة</option>
            </select>

            <select
              aria-label="تكيّف المجال"
              value={subjectMode}
              onChange={(e) => onChangeSubjectMode(e.target.value as SubjectMode)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-[11px] text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
            >
              <option value="general">مجال: عام</option>
              <option value="math">الرياضيات</option>
              <option value="science">العلوم</option>
              <option value="social">الدراسات</option>
              <option value="arabic">العربية</option>
              <option value="english">English</option>
            </select>

            <select
              aria-label="لغة السيناريو"
              value={language}
              onChange={(e) => setLanguage(e.target.value === 'en' ? 'en' : 'ar')}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-[11px] text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
            >
              <option value="ar">عربي</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {mode === 'topic' && (
              <select
                aria-label="عدد المشاهد"
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
              >
                <option value={4}>4 مشاهد</option>
                <option value={5}>5 مشاهد</option>
                <option value={6}>6 مشاهد</option>
                <option value={7}>7 مشاهد</option>
              </select>
            )}

            <button
              type="submit"
              disabled={isGeneratingScenes || !topic.trim()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {isGeneratingScenes ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF6F61]" />
                  <span>جاري التجهيز...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5 text-[#FF6F61]" />
                  <span>{mode === 'script' ? 'تحويل النص لمشاهد' : 'توليد المشاهد'}</span>
                </>
              )}
            </button>
          </div>

          {aiError && (
            <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
              {aiError}
            </p>
          )}
        </form>
      </div>

      {/* Scenes Header */}
      <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#2D3748] dark:text-slate-200">
          قائمة المشاهد ({scenes.length})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenStoryboard}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2A3890] dark:text-sky-300 bg-[#EDF2F7] dark:bg-slate-800 hover:bg-[#E2E4F0] dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <LayoutList className="w-3 h-3 text-[#FF6F61]" />
            <span>مخطط المشاهد</span>
          </button>
          <button
            type="button"
            onClick={onAddScene}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A3890] dark:text-[#00BFB2] hover:text-[#FF6F61] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#FF6F61]" />
            <span>إضافة مشهد</span>
          </button>
        </div>
      </div>

      {/* Scenes List or Clean Empty State */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-800">
        {scenes.length === 0 ? (
          <div className="p-5 text-center space-y-3">
            <p className="text-xs font-bold text-[#2A3890] dark:text-white">
              لا توجد مشاهد بعد (0 مشاهد)
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              ابدأ بإضافة مشهد يدوياً، أو اكتب نصك/فكرتك في مساعد الذكاء الاصطناعي بالأعلى، أو اختر قالباً جاهزاً أو مشروعاً محفوظاً.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={onAddScene}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#FF6F61]" />
                <span>إضافة أول مشهد</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                {onOpenTemplates && (
                  <button
                    type="button"
                    onClick={onOpenTemplates}
                    className="rounded-lg border border-[#CBD5E1] hover:border-[#FF6F61] hover:bg-[#F6F8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                  >
                    القوالب الجاهزة
                  </button>
                )}
                {onOpenCloudProjects && (
                  <button
                    type="button"
                    onClick={onOpenCloudProjects}
                    className="rounded-lg border border-[#CBD5E1] hover:border-[#FF6F61] hover:bg-[#F6F8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#2A3890] cursor-pointer"
                  >
                    مشاريعي
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          scenes.map((scene, idx) => {
            const isSelected = scene.id === activeSceneId;
            const effDuration = getEffectiveSceneDuration(scene);
            return (
              <div
                key={scene.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx && onReorderScenes) {
                    onReorderScenes(dragIdx, idx);
                  }
                  setDragIdx(null);
                }}
                onDragEnd={() => setDragIdx(null)}
                className={`p-3.5 transition-colors ${
                  isSelected ? 'bg-[#2A3890]/8' : 'hover:bg-[#F6F8FA]'
                } ${dragIdx === idx ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    aria-hidden="true"
                    title="اسحب لإعادة الترتيب"
                    className="mt-1 text-slate-400 cursor-grab shrink-0"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </span>

                  <button
                    type="button"
                    onClick={() => onSelectScene(scene.id)}
                    className="flex-1 text-start cursor-pointer min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-600 mb-1">
                      <span className="font-mono-tabular font-bold text-[#FF6F61] whitespace-nowrap">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular whitespace-nowrap">
                        {effDuration.toFixed(1)}s{scene.autoDuration !== false ? ' (تلقائي)' : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`whitespace-nowrap ${
                          scene.audioBase64 ? 'text-[#10B981] font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {scene.audioBase64 ? 'صوت جاهز' : 'بدون صوت'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#2A3890] truncate">
                      {scene.headline || scene.subline || 'مشهد بالشعار'}
                    </p>
                    {scene.callout && (
                      <p className="text-xs text-[#2D3748] truncate mt-0.5">{scene.callout}</p>
                    )}
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`تحريك المشهد ${idx + 1} لأعلى`}
                      disabled={idx === 0}
                      onClick={() => onMoveScene(scene.id, 'up')}
                      className="p-1.5 rounded text-slate-500 hover:text-[#2A3890] hover:bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`تحريك المشهد ${idx + 1} لأسفل`}
                      disabled={idx === scenes.length - 1}
                      onClick={() => onMoveScene(scene.id, 'down')}
                      className="p-1.5 rounded text-slate-500 hover:text-[#2A3890] hover:bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`نسخ المشهد ${idx + 1}`}
                      onClick={() => onDuplicateScene(scene.id)}
                      className="p-1.5 rounded text-slate-500 hover:text-[#2A3890] hover:bg-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف المشهد ${idx + 1}`}
                      onClick={() => onDeleteScene(scene.id)}
                      className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-white cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
