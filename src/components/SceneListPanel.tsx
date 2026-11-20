import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Loader2,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import { getEffectiveSceneDuration } from '../engine/timeline';
import type { AIVideoCategory, Scene } from '../types/studio';

interface SceneListPanelProps {
  scenes: Scene[];
  activeSceneId: string;
  brandTitle: string;
  onSelectScene: (id: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onMoveScene: (id: string, direction: 'up' | 'down') => void;
  onGenerateStoryboard: (
    topic: string,
    sceneCount: number,
    language: 'ar' | 'en',
    mode: 'topic' | 'script',
    videoType: AIVideoCategory
  ) => Promise<void>;
  isGeneratingScenes: boolean;
  aiError: string | null;
}

export const SceneListPanel: React.FC<SceneListPanelProps> = ({
  scenes,
  activeSceneId,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
  onGenerateStoryboard,
  isGeneratingScenes,
  aiError,
}) => {
  const [mode, setMode] = useState<'script' | 'topic'>('script');
  const [topic, setTopic] = useState('');
  const [sceneCount, setSceneCount] = useState(5);
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const [videoType, setVideoType] = useState<AIVideoCategory>('educational');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGeneratingScenes) return;
    await onGenerateStoryboard(topic.trim(), sceneCount, language, mode, videoType);
  };

  return (
    <aside
      aria-label="لوحة المشاهد والسيناريو"
      className="w-full lg:w-[320px] xl:w-[340px] bg-white border-e border-slate-200 flex flex-col shrink-0 overflow-hidden"
    >
      {/* AI Free-Text / Storyboard Generator */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/60">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-bold text-[#0F2B46]">
            مساعد الذكاء الاصطناعي
          </h2>
          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setMode('script')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                mode === 'script'
                  ? 'bg-white text-[#0F2B46] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2B46]'
              }`}
            >
              نص حر
            </button>
            <button
              type="button"
              onClick={() => setMode('topic')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                mode === 'topic'
                  ? 'bg-white text-[#0F2B46] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2B46]'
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
                  : 'مثال: إعلان دورة برمجة، شرح درس كيمياء، أو فيديو ريلز...'
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F2B46] placeholder:text-slate-400 focus:border-[#13879A] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label="نوع الفيديو المطلوب"
              value={videoType}
              onChange={(e) => setVideoType(e.target.value as AIVideoCategory)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 focus:border-[#13879A] focus:outline-none"
            >
              <option value="educational">تعليمي / شرح</option>
              <option value="promo">إعلاني / تسويقي</option>
              <option value="reels">ريلز / تيك توك</option>
              <option value="story">قصة / توعوي</option>
              <option value="corporate">عرض شركة / خدمة</option>
              <option value="outro">خاتمة تواصل</option>
            </select>

            <select
              aria-label="لغة السيناريو"
              value={language}
              onChange={(e) => setLanguage(e.target.value === 'en' ? 'en' : 'ar')}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 focus:border-[#13879A] focus:outline-none"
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
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#13879A] focus:outline-none"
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
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#13879A] hover:bg-[#0F7282] disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {isGeneratingScenes ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري التجهيز...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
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
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-700">
          قائمة المشاهد ({scenes.length})
        </span>
        <button
          type="button"
          onClick={onAddScene}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#13879A] hover:text-[#0F2B46] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إضافة مشهد</span>
        </button>
      </div>

      {/* Scenes List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {scenes.map((scene, idx) => {
          const isSelected = scene.id === activeSceneId;
          const effDuration = getEffectiveSceneDuration(scene);
          return (
            <div
              key={scene.id}
              className={`p-3.5 transition-colors ${
                isSelected ? 'bg-[#13879A]/8' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectScene(scene.id)}
                  className="flex-1 text-start cursor-pointer min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 mb-1">
                    <span className="font-mono-tabular font-semibold text-[#13879A] whitespace-nowrap">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular whitespace-nowrap">
                      {effDuration.toFixed(1)}s{scene.autoDuration !== false ? ' (تلقائي)' : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`whitespace-nowrap ${
                        scene.audioBase64 ? 'text-emerald-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      {scene.audioBase64 ? 'صوت جاهز' : 'بدون صوت'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F2B46] truncate">
                    {scene.headline || scene.subline || 'مشهد بالشعار'}
                  </p>
                  {scene.callout && (
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {scene.callout}
                    </p>
                  )}
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`تحريك المشهد ${idx + 1} لأعلى`}
                    disabled={idx === 0}
                    onClick={() => onMoveScene(scene.id, 'up')}
                    className="p-1.5 rounded text-slate-400 hover:text-[#0F2B46] hover:bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`تحريك المشهد ${idx + 1} لأسفل`}
                    disabled={idx === scenes.length - 1}
                    onClick={() => onMoveScene(scene.id, 'down')}
                    className="p-1.5 rounded text-slate-400 hover:text-[#0F2B46] hover:bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`نسخ المشهد ${idx + 1}`}
                    onClick={() => onDuplicateScene(scene.id)}
                    className="p-1.5 rounded text-slate-400 hover:text-[#0F2B46] hover:bg-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`حذف المشهد ${idx + 1}`}
                    disabled={scenes.length <= 1}
                    onClick={() => onDeleteScene(scene.id)}
                    className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
