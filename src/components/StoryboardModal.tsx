import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Film,
  GripVertical,
  Hand,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { FALLBACK_AFH_LOGO_PATH, OFFICIAL_AFH_LOGO_PATH } from '../data/presets';
import { buildStoryboardSyncPlan, formatTimecode } from '../engine/timeline';
import type { HandActionType, ProjectState, Scene, TransitionType } from '../types/studio';

interface StoryboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectState;
  activeSceneId: string;
  onSelectScene: (sceneId: string) => void;
  onUpdateScene: (sceneId: string, patch: Partial<Scene>) => void;
  onDuplicateScene?: (sceneId: string) => void;
  onDeleteScene?: (sceneId: string) => void;
  onReorderScenes?: (fromIdx: number, toIdx: number) => void;
}

const HAND_ACTION_LABELS: Record<HandActionType, string> = {
  auto: 'تلقائي حسب السياق',
  'write-and-draw': 'كتابة ورسم متواصل باليد',
  'sketch-then-color': 'رسم تخطيطي ثم تلوين (قبل/بعد)',
  'point-and-highlight': 'إشارة وتظليل العناصر',
};

const TRANSITION_LABELS: Record<TransitionType, string> = {
  fade: 'تلاشي ناعم',
  'slide-left': 'انزلاق لليسار',
  'slide-right': 'انزلاق لليمين',
  'slide-up': 'انزلاق للأعلى',
  'zoom-in': 'تكبير للداخل',
  'zoom-out': 'تصغير',
  wipe: 'مسح جانبي',
  none: 'بدون انتقال',
};

export const StoryboardModal: React.FC<StoryboardModalProps> = ({
  isOpen,
  onClose,
  project,
  activeSceneId,
  onSelectScene,
  onUpdateScene,
  onDuplicateScene,
  onDeleteScene,
  onReorderScenes,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [draftHeadline, setDraftHeadline] = useState('');
  const [draftSubline, setDraftSubline] = useState('');
  const [draftNarration, setDraftNarration] = useState('');
  const [draftDuration, setDraftDuration] = useState('4.0');
  const [draftAutoDuration, setDraftAutoDuration] = useState(true);
  const [draftError, setDraftError] = useState<string | null>(null);

  if (!isOpen) return null;

  const rows = buildStoryboardSyncPlan(project);
  const totalSec = rows.reduce((acc, r) => acc + r.durationSec, 0);

  const beginEdit = (sc: Scene) => {
    setEditingSceneId(sc.id);
    setDraftHeadline(sc.headline);
    setDraftSubline(sc.subline);
    setDraftNarration(sc.syncSegment ?? sc.narration);
    setDraftDuration(String(sc.durationSec || 4.0));
    setDraftAutoDuration(sc.autoDuration !== false);
    setDraftError(null);
  };

  const saveEdit = (sceneId: string) => {
    if (!draftHeadline.trim() && !draftNarration.trim()) {
      setDraftError('أدخل عنواناً أو نص تعليق صوتي واحداً على الأقل للمشهد.');
      return;
    }
    const parsedDur = Number(draftDuration);
    if (!draftAutoDuration && (!Number.isFinite(parsedDur) || parsedDur < 1.8 || parsedDur > 30)) {
      setDraftError('المدة اليدوية يجب أن تكون بين 1.8 و 30 ثانية.');
      return;
    }
    onUpdateScene(sceneId, {
      headline: draftHeadline.trim(),
      subline: draftSubline.trim(),
      syncSegment: draftNarration.trim(),
      narration: draftNarration.trim(),
      autoDuration: draftAutoDuration,
      ...(draftAutoDuration ? {} : { durationSec: Number(parsedDur.toFixed(1)) }),
    });
    setEditingSceneId(null);
    setDraftError(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="storyboard-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#162033] rounded-2xl border border-[#CBD5E1] dark:border-slate-700 max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 id="storyboard-modal-title" className="text-base font-bold text-[#2A3890] dark:text-white">
              مخطط المشاهد ومزامنة الكلام ({rows.length} مشاهد ·{' '}
              <span dir="ltr" className="font-mono-tabular text-[#13879A] dark:text-[#00BFB2]">
                {totalSec.toFixed(1)}s
              </span>
              )
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              رتّب المشاهد بالسحب والإفلات، عدّل النصوص والمدد، وعاين كل مشهد قبل التصدير النهائي.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق مخطط المشاهد"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] dark:hover:text-white hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F6F8FA] dark:bg-[#0B1120]">
          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-[#162033] p-8 text-center space-y-2">
              <p className="text-sm font-bold text-[#2A3890] dark:text-white">
                لا توجد مشاهد في المخطط بعد (0 مشاهد)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                أضف مشهداً يدوياً أو اطلب من AFH AI توليد المشاهد ثم راجعها ورتبها من هنا.
              </p>
            </div>
          ) : (
            rows.map((row, idx) => {
              const rawScene = project.scenes.find((s) => s.id === row.sceneId);
              if (!rawScene) return null;
              const isActive = row.sceneId === activeSceneId;
              const isEditing = editingSceneId === row.sceneId;
              const isComplete = Boolean((rawScene.headline || rawScene.subline) && rawScene.narration.trim());

              return (
                <div
                  key={row.sceneId}
                  draggable={!isEditing}
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx && onReorderScenes) {
                      onReorderScenes(dragIdx, idx);
                    }
                    setDragIdx(null);
                  }}
                  onDragEnd={() => setDragIdx(null)}
                  className={`rounded-xl border bg-white p-4 space-y-3 transition-colors ${
                    isActive ? 'border-[#FF6F61] ring-1 ring-[#FF6F61]/25' : 'border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
                      {/* Thumbnail preview */}
                      <div className="w-11 h-9 rounded-lg border border-[#CBD5E1] bg-[#EDF2F7] overflow-hidden flex items-center justify-center shrink-0">
                        {rawScene.customImageDataUrl ? (
                          <img
                            src={rawScene.customImageDataUrl}
                            alt={rawScene.headline}
                            className="w-full h-full object-cover"
                          />
                        ) : rawScene.layout === 'logo-top-text-bottom' ? (
                          <img
                            src={project.brand.logoDataUrl || OFFICIAL_AFH_LOGO_PATH}
                            alt="AFH AI"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = FALLBACK_AFH_LOGO_PATH;
                            }}
                            className="w-7 h-7 object-contain"
                          />
                        ) : (
                          <Sparkles className="w-4 h-4 text-[#FF6F61]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-tabular text-xs font-bold text-[#FF6F61]">
                            {String(row.sceneIndex + 1).padStart(2, '0')}
                          </span>
                          <span className="text-sm font-bold text-[#2A3890] truncate">
                            {row.headline || row.subline || 'مشهد بصري'}
                          </span>
                        </div>
                        <span
                          className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            isComplete
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isComplete ? 'مكتمل' : 'معلق'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        dir="ltr"
                        className="inline-flex items-center gap-1 text-[#2D3748] font-mono-tabular font-semibold"
                      >
                        <Clock className="w-3 h-3 text-[#FF6F61]" />
                        {formatTimecode(row.startSec)} → {formatTimecode(row.endSec)} ({row.durationSec.toFixed(1)}s)
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          row.hasAudio ? 'text-[#10B981]' : 'text-slate-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {row.hasAudio ? 'صوت متزامن' : 'توقيت تلقائي'}
                      </span>

                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => beginEdit(rawScene)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#CBD5E1] text-[#2A3890] hover:border-[#FF6F61] font-semibold cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3 text-[#FF6F61]" />
                          <span>تحرير</span>
                        </button>
                      )}

                      {onDuplicateScene && (
                        <button
                          type="button"
                          onClick={() => onDuplicateScene(row.sceneId)}
                          aria-label="نسخ المشهد"
                          className="p-1.5 rounded-lg border border-[#CBD5E1] text-[#2D3748] hover:text-[#2A3890] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {onDeleteScene && (
                        <button
                          type="button"
                          onClick={() => onDeleteScene(row.sceneId)}
                          aria-label="حذف المشهد"
                          className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onSelectScene(row.sceneId);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#2A3890] hover:bg-[#1F2B73] text-white font-semibold whitespace-nowrap cursor-pointer"
                      >
                        معاينة
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="rounded-xl border border-[#2A3890]/25 bg-[#F6F8FA] p-3 space-y-2.5 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <span className="font-bold text-[#2A3890]">العنوان الرئيسي</span>
                          <input
                            type="text"
                            value={draftHeadline}
                            onChange={(e) => setDraftHeadline(e.target.value)}
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="font-bold text-[#2A3890]">العنوان الفرعي</span>
                          <input
                            type="text"
                            value={draftSubline}
                            onChange={(e) => setDraftSubline(e.target.value)}
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span className="font-bold text-[#2A3890]">التعليق المنطوق المتزامن</span>
                        <textarea
                          rows={2}
                          value={draftNarration}
                          onChange={(e) => setDraftNarration(e.target.value)}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs resize-none"
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 font-semibold text-[#2A3890]">
                          <input
                            type="checkbox"
                            checked={draftAutoDuration}
                            onChange={(e) => setDraftAutoDuration(e.target.checked)}
                            className="accent-[#2A3890]"
                          />
                          <span>مدة تلقائية ذكية</span>
                        </label>
                        {!draftAutoDuration && (
                          <label className="inline-flex items-center gap-2">
                            <span className="font-bold text-[#2A3890]">المدة (ث):</span>
                            <input
                              type="number"
                              min={1.8}
                              max={30}
                              step={0.1}
                              dir="ltr"
                              value={draftDuration}
                              onChange={(e) => setDraftDuration(e.target.value)}
                              className="w-20 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-mono-tabular"
                            />
                          </label>
                        )}
                      </div>

                      {draftError && (
                        <p role="alert" className="text-xs text-red-700 font-semibold">
                          {draftError}
                        </p>
                      )}

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSceneId(null);
                            setDraftError(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#2D3748] font-semibold cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(row.sceneId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2A3890] text-white font-bold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                          <span>حفظ التعديلات</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="space-y-1">
                        <label
                          htmlFor={`sync-seg-${row.sceneId}`}
                          className="block font-bold text-[#2A3890]"
                        >
                          الجملة / التعليق المتزامن
                        </label>
                        <textarea
                          id={`sync-seg-${row.sceneId}`}
                          rows={2}
                          value={rawScene.syncSegment ?? rawScene.narration}
                          onChange={(e) =>
                            onUpdateScene(row.sceneId, {
                              syncSegment: e.target.value,
                              narration: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none resize-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1 font-bold text-[#2A3890]">
                          <Sparkles className="w-3.5 h-3.5 text-[#FF6F61]" />
                          <span>العنصر البصري</span>
                        </span>
                        <div className="p-2 rounded-lg bg-[#F6F8FA] border border-[#E2E8F0] text-[#2D3748] space-y-1">
                          <p className="font-semibold text-[#2A3890]">{row.visualSummary}</p>
                          {row.subline && (
                            <p className="text-[11px] text-slate-600 truncate">الفرعي: {row.subline}</p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="space-y-1">
                          <label
                            htmlFor={`sync-hand-${row.sceneId}`}
                            className="inline-flex items-center gap-1 font-bold text-[#2A3890]"
                          >
                            <Hand className="w-3.5 h-3.5 text-[#FF6F61]" />
                            <span>فعل اليد والحركة</span>
                          </label>
                          <select
                            id={`sync-hand-${row.sceneId}`}
                            value={rawScene.handAction || 'auto'}
                            onChange={(e) =>
                              onUpdateScene(row.sceneId, {
                                handAction: e.target.value as HandActionType,
                              })
                            }
                            className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs text-[#2D3748] focus:border-[#FF6F61] focus:outline-none"
                          >
                            {(Object.keys(HAND_ACTION_LABELS) as HandActionType[]).map((key) => (
                              <option key={key} value={key}>
                                {HAND_ACTION_LABELS[key]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-600 px-1">
                          <span className="inline-flex items-center gap-1">
                            <Film className="w-3 h-3 text-[#FF6F61]" />
                            الانتقال:
                          </span>
                          <span className="font-semibold text-[#2A3890]">
                            {TRANSITION_LABELS[row.transition]} ({row.transitionDurationSec.toFixed(2)}s)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
