import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Brain,
  Check,
  Edit3,
  FileText,
  FolderKanban,
  Link2,
  LogIn,
  Plus,
  Sparkles,
  Trash2,
  Unlink2,
  Upload,
  X,
} from 'lucide-react';
import type { UILanguage } from '../i18n/translations';
import type {
  AIModelInfo,
  AIProjectRecord,
  UserFileRecord,
  UserMemoryRecord,
} from '../types/studio';

interface ProjectsMemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: UILanguage;
  user: User | null;
  onOpenAuthModal: () => void;
  models: AIModelInfo[];
  aiProjects: AIProjectRecord[];
  activeAIProjectId: string | null;
  onSelectAIProject: (id: string | null) => void;
  onCreateAIProject: (input: {
    name: string;
    description: string;
    systemPrompt: string;
    defaultModelId: string;
  }) => Promise<void>;
  onUpdateAIProject: (
    id: string,
    patch: Partial<{ name: string; description: string; systemPrompt: string; defaultModelId: string }>
  ) => Promise<void>;
  onDeleteAIProject: (id: string) => Promise<void>;
  memories: UserMemoryRecord[];
  memoryEnabled: boolean;
  onToggleGlobalMemory: (enabled: boolean) => void;
  onCreateMemory: (content: string, category: string) => Promise<void>;
  onToggleMemoryItem: (id: string, isEnabled: boolean) => Promise<void>;
  onDeleteMemoryItem: (id: string) => Promise<void>;
  userFiles?: UserFileRecord[];
  activeProjectFiles?: UserFileRecord[];
  onUploadKnowledgeFile?: (input: {
    name: string;
    mimeType: string;
    sizeBytes: number;
    dataBase64?: string;
    textContent?: string;
  }) => Promise<void>;
  onDeleteKnowledgeFile?: (fileId: string) => Promise<void>;
  onAttachFileToProject?: (projectId: string, fileId: string) => Promise<void>;
  onDetachFileFromProject?: (projectId: string, fileId: string) => Promise<void>;
}

function formatKnowledgeBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ProjectsMemoryModal: React.FC<ProjectsMemoryModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  onOpenAuthModal,
  models,
  aiProjects,
  activeAIProjectId,
  onSelectAIProject,
  onCreateAIProject,
  onUpdateAIProject,
  onDeleteAIProject,
  memories,
  memoryEnabled,
  onToggleGlobalMemory,
  onCreateMemory,
  onToggleMemoryItem,
  onDeleteMemoryItem,
  userFiles = [],
  activeProjectFiles = [],
  onUploadKnowledgeFile,
  onDeleteKnowledgeFile,
  onAttachFileToProject,
  onDetachFileFromProject,
}) => {
  const [activeTab, setActiveTab] = useState<'projects' | 'memory' | 'files'>('projects');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Project create/edit form
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projPrompt, setProjPrompt] = useState('');
  const [projModel, setProjModel] = useState(models[0]?.id || 'afh-flash');
  const [editingProjId, setEditingProjId] = useState<string | null>(null);

  // Memory create form
  const [memoryContent, setMemoryContent] = useState('');
  const [memoryCategory, setMemoryCategory] = useState('preference');

  // Knowledge file / note form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const knowledgeFileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const isAr = language === 'ar';
  const activeProject = aiProjects.find((p) => p.id === activeAIProjectId) || null;
  const attachedFileIds = new Set(activeProjectFiles.map((f) => f.id));

  const resetProjectForm = () => {
    setEditingProjId(null);
    setProjName('');
    setProjDesc('');
    setProjPrompt('');
    setProjModel(models[0]?.id || 'afh-flash');
  };

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (editingProjId) {
        await onUpdateAIProject(editingProjId, {
          name: projName.trim(),
          description: projDesc.trim(),
          systemPrompt: projPrompt.trim(),
          defaultModelId: projModel,
        });
      } else {
        await onCreateAIProject({
          name: projName.trim(),
          description: projDesc.trim(),
          systemPrompt: projPrompt.trim(),
          defaultModelId: projModel,
        });
      }
      resetProjectForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isAr ? 'تعذر حفظ المشروع.' : 'Failed to save project.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoryContent.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onCreateMemory(memoryContent.trim(), memoryCategory);
      setMemoryContent('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isAr ? 'تعذر حفظ الذاكرة.' : 'Failed to save memory.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUploadKnowledgeFile || !noteTitle.trim() || !noteContent.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const cleanName = noteTitle.trim().endsWith('.md') || noteTitle.trim().endsWith('.txt')
        ? noteTitle.trim()
        : `${noteTitle.trim()}.md`;
      const text = noteContent.trim();
      await onUploadKnowledgeFile({
        name: cleanName,
        mimeType: 'text/markdown',
        sizeBytes: new Blob([text]).size,
        textContent: text,
      });
      setNoteTitle('');
      setNoteContent('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isAr ? 'تعذر حفظ الملاحظة.' : 'Failed to save note.');
    } finally {
      setBusy(false);
    }
  };

  const handleKnowledgeFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadKnowledgeFile) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg(
        isAr
          ? 'الحد الأقصى لحجم ملف المعرفة هو 5 ميجابايت.'
          : 'Knowledge file size must not exceed 5 MB.'
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = typeof reader.result === 'string' ? reader.result : '';
          const idx = raw.indexOf(',');
          resolve(idx >= 0 ? raw.slice(idx + 1) : '');
        };
        reader.onerror = () => reject(new Error(isAr ? 'فشل قراءة الملف.' : 'Failed to read file.'));
        reader.readAsDataURL(file);
      });
      await onUploadKnowledgeFile({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataBase64: base64,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isAr ? 'تعذر رفع الملف.' : 'Failed to upload file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'مساحات العمل الذكية والذاكرة' : 'AI Projects & Memory'}
      data-testid="projects-memory-modal"
      className="fixed inset-0 z-50 bg-[#080D19]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden text-[#080D19] dark:text-[#F5F8FF]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#101A30] border border-[#00D5FF]/35 flex items-center justify-center text-[#00D5FF] shrink-0">
              {activeTab === 'projects' ? (
                <FolderKanban className="w-4 h-4" />
              ) : activeTab === 'memory' ? (
                <Brain className="w-4 h-4 text-[#00E6C7]" />
              ) : (
                <FileText className="w-4 h-4 text-[#00D5FF]" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {isAr ? 'مشاريع الذكاء والذاكرة والملفات' : 'AI Projects, Memory & Files'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isAr
                  ? 'تخصيص تعليمات المحادثة، الذاكرة الدائمة، وملفات المعرفة المرتبطة بكل مشروع'
                  : 'Customize instructions, persistent memory, and project knowledge files'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#101A30] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            data-testid="tab-ai-projects"
            onClick={() => setActiveTab('projects')}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'projects'
                ? 'border-[#1677FF] text-[#1677FF] dark:border-[#00D5FF] dark:text-[#00D5FF]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-[#080D19] dark:hover:text-white'
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>{isAr ? `المشاريع الذكية (${aiProjects.length})` : `AI Projects (${aiProjects.length})`}</span>
          </button>

          <button
            type="button"
            data-testid="tab-ai-memory"
            onClick={() => setActiveTab('memory')}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'memory'
                ? 'border-[#00E6C7] text-[#1677FF] dark:text-[#00E6C7]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-[#080D19] dark:hover:text-white'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>{isAr ? `الذاكرة (${memories.length})` : `Memory (${memories.length})`}</span>
          </button>

          <button
            type="button"
            data-testid="tab-ai-files"
            onClick={() => setActiveTab('files')}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'files'
                ? 'border-[#875BFF] text-[#1677FF] dark:text-[#00D5FF]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-[#080D19] dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isAr ? `الملفات (${userFiles.length})` : `Files (${userFiles.length})`}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {!user ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#101A30] p-6 text-center space-y-3">
              <Sparkles className="w-7 h-7 text-[#00D5FF] mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold">
                  {isAr ? 'سجّل الدخول لحفظ مشاريعك وذاكرتك السحابية' : 'Sign in to sync AI Projects & Memory'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                  {isAr
                    ? 'يتم حفظ مساحات العمل والتعليمات المخصصة والذاكرة الدائمة بشكل معزول ومشفر لكل مستخدم على الخادم.'
                    : 'AI project instructions and persistent memories are stored privately per authenticated user account.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuthModal();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-[#00D5FF]" />
                <span>{isAr ? 'تسجيل الدخول الآن' : 'Sign In Now'}</span>
              </button>
            </div>
          ) : activeTab === 'projects' ? (
            <>
              <form
                onSubmit={handleSubmitProject}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#101A30] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-[#1677FF] dark:text-[#00D5FF]">
                    {editingProjId
                      ? isAr
                        ? 'تعديل المشروع الذكي'
                        : 'Edit AI Project'
                      : isAr
                        ? 'إنشاء مشروع ذكي جديد'
                        : 'New AI Project'}
                  </h3>
                  {editingProjId && (
                    <button
                      type="button"
                      onClick={resetProjectForm}
                      className="text-[11px] font-semibold text-slate-500 hover:text-[#1677FF] cursor-pointer"
                    >
                      {isAr ? 'إلغاء التعديل' : 'Cancel edit'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    placeholder={isAr ? 'اسم المشروع (مثلاً: تطوير متجر إلكتروني)' : 'Project name'}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                  />
                  <select
                    value={projModel}
                    onChange={(e) => setProjModel(e.target.value)}
                    aria-label={isAr ? 'النموذج الافتراضي' : 'Default model'}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder={isAr ? 'وصف مختصر للمشروع (اختياري)' : 'Short description (optional)'}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                />

                <textarea
                  rows={3}
                  value={projPrompt}
                  onChange={(e) => setProjPrompt(e.target.value)}
                  placeholder={
                    isAr
                      ? 'التعليمات المخصصة (System Prompt): أسلوب الإجابة، اللغة التقنية، القواعد الخاصة بالمشروع...'
                      : 'Custom project instructions (System Prompt)...'
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none resize-none"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy || !projName.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {editingProjId
                        ? isAr
                          ? 'حفظ التعديلات'
                          : 'Save Changes'
                        : isAr
                          ? 'إضافة المشروع'
                          : 'Create Project'}
                    </span>
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {aiProjects.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-4">
                    {isAr
                      ? 'لا توجد مشاريع ذكية بعد. أنشئ مشروعاً لتخصيص ردود المحادثة.'
                      : 'No AI projects yet. Create one to apply custom instructions to chats.'}
                  </p>
                ) : (
                  aiProjects.map((proj) => {
                    const isActive = proj.id === activeAIProjectId;
                    return (
                      <div
                        key={proj.id}
                        className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                          isActive
                            ? 'border-[#00D5FF] bg-[#1677FF]/8 dark:bg-[#101A30]'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080D19]'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-xs font-extrabold">{proj.name}</h4>
                            <span
                              dir="ltr"
                              className="text-[10px] font-mono-tabular text-[#1677FF] dark:text-[#00D5FF]"
                            >
                              {proj.defaultModelId}
                            </span>
                            {isActive && (
                              <span className="text-[10px] font-bold text-[#00E6C7]">
                                · {isAr ? 'نشط في المحادثة' : 'Active'}
                              </span>
                            )}
                          </div>
                          {proj.description && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              {proj.description}
                            </p>
                          )}
                          {proj.systemPrompt && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                              {proj.systemPrompt}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSelectAIProject(isActive ? null : proj.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                              isActive
                                ? 'bg-[#00E6C7] text-[#080D19]'
                                : 'bg-[#1677FF] text-white hover:bg-[#1677FF]/90'
                            }`}
                          >
                            {isActive
                              ? isAr
                                ? 'إلغاء التفعيل'
                                : 'Deactivate'
                              : isAr
                                ? 'تفعيل'
                                : 'Use'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProjId(proj.id);
                              setProjName(proj.name);
                              setProjDesc(proj.description);
                              setProjPrompt(proj.systemPrompt);
                              setProjModel(proj.defaultModelId || 'afh-flash');
                            }}
                            aria-label={isAr ? 'تعديل' : 'Edit'}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#1677FF] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteAIProject(proj.id)}
                            aria-label={isAr ? 'حذف' : 'Delete'}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : activeTab === 'memory' ? (
            <>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#101A30] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold">
                    {isAr ? 'تضمين الذاكرة الدائمة في المحادثات' : 'Inject enabled memories into chat'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isAr
                      ? 'يتم استخدام الحقائق المفعّلة أدناه تلقائياً لتخصيص ردود AFH AI'
                      : 'Enabled facts below automatically personalize AFH AI responses'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={memoryEnabled}
                  onClick={() => onToggleGlobalMemory(!memoryEnabled)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    memoryEnabled
                      ? 'bg-[#00E6C7] text-[#080D19]'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {memoryEnabled ? (isAr ? 'مفعّلة' : 'Enabled') : isAr ? 'معطّلة' : 'Paused'}
                </button>
              </div>

              <form onSubmit={handleSubmitMemory} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={memoryContent}
                  onChange={(e) => setMemoryContent(e.target.value)}
                  placeholder={
                    isAr
                      ? 'أضف حقيقة أو تفضيلاً ليتذكره المساعد (مثلاً: أفضّل الأمثلة بـ TypeScript)'
                      : 'Add a fact or preference (e.g., Prefer concise TypeScript examples)'
                  }
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                />
                <select
                  value={memoryCategory}
                  onChange={(e) => setMemoryCategory(e.target.value)}
                  aria-label={isAr ? 'تصنيف الذاكرة' : 'Memory category'}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-2.5 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                >
                  <option value="preference">{isAr ? 'تفضيل' : 'Preference'}</option>
                  <option value="profile">{isAr ? 'ملف شخصي' : 'Profile'}</option>
                  <option value="work">{isAr ? 'عمل ومشاريع' : 'Work'}</option>
                </select>
                <button
                  type="submit"
                  disabled={busy || !memoryContent.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ' : 'Save'}</span>
                </button>
              </form>

              <div className="space-y-2">
                {memories.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-4">
                    {isAr
                      ? 'ذاكرتك فارغة حالياً. أضف تفضيلاتك ليراعيها المساعد دائماً.'
                      : 'No memories saved yet.'}
                  </p>
                ) : (
                  memories.map((mem) => (
                    <div
                      key={mem.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080D19] px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs ${
                            mem.isEnabled
                              ? 'text-[#080D19] dark:text-[#F5F8FF] font-medium'
                              : 'text-slate-400 line-through'
                          }`}
                        >
                          {mem.content}
                        </p>
                        <span className="text-[10px] text-slate-400">{mem.category}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onToggleMemoryItem(mem.id, !mem.isEnabled)}
                          aria-pressed={mem.isEnabled}
                          aria-label={mem.isEnabled ? 'Disable memory' : 'Enable memory'}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            mem.isEnabled
                              ? 'border-[#00E6C7] bg-[#00E6C7]/15 text-[#00E6C7]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-400'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteMemoryItem(mem.id)}
                          aria-label={isAr ? 'حذف' : 'Delete'}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4" data-testid="ai-files-panel">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#101A30] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-[#1677FF] dark:text-[#00D5FF]">
                      {isAr ? 'مكتبة ملفات المعرفة السحابية' : 'Cloud Knowledge Files'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {activeProject
                        ? isAr
                          ? `المشروع النشط: ${activeProject.name} — يمكنك ربط أي ملف ليُضمّن تلقائياً في سياق المحادثة.`
                          : `Active project: ${activeProject.name} — attach files to auto-inject into chat context.`
                        : isAr
                          ? 'ارفع ملفاً نصياً/برمجياً أو احفظ ملاحظة معرفية ثم اربطها بأي مشروع نشط.'
                          : 'Upload a text/code/Markdown file or quick note and attach it to any active project.'}
                    </p>
                  </div>
                  <input
                    ref={knowledgeFileInputRef}
                    type="file"
                    accept=".txt,.md,.markdown,.json,.csv,.ts,.tsx,.js,.jsx,.py,.html,.css,.sql,.yml,.yaml,.pdf,text/*"
                    onChange={handleKnowledgeFilePicked}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={busy || !onUploadKnowledgeFile}
                    onClick={() => knowledgeFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1677FF] hover:bg-[#1677FF]/90 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#00D5FF]" />
                    <span>{isAr ? 'رفع ملف (حتى 5MB)' : 'Upload File (max 5MB)'}</span>
                  </button>
                </div>

                <form onSubmit={handleSubmitNote} className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder={
                      isAr
                        ? 'عنوان ملاحظة أو وثيقة سريعة (مثلاً: مواصفات المنتج.md)'
                        : 'Quick knowledge note title (e.g. specs.md)'
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-1.5 text-xs focus:border-[#00D5FF] focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder={
                      isAr
                        ? 'الصق نص المرجع أو قواعد المشروع لحفظه في قاعدة المعرفة...'
                        : 'Paste reference text or guidelines to store in your knowledge library...'
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] px-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy || !onUploadKnowledgeFile || !noteTitle.trim() || !noteContent.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00E6C7] hover:bg-[#00E6C7]/90 disabled:opacity-45 text-[#080D19] text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حفظ كملاحظة معرفة' : 'Save Knowledge Note'}</span>
                    </button>
                  </div>
                </form>
              </div>

              <div className="space-y-2">
                {userFiles.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-4">
                    {isAr
                      ? 'لا توجد ملفات معرفة محفوظة بعد.'
                      : 'No knowledge files saved yet.'}
                  </p>
                ) : (
                  userFiles.map((file) => {
                    const isAttached = attachedFileIds.has(file.id);
                    const isIndexed = file.extractionStatus === 'ready';
                    return (
                      <div
                        key={file.id}
                        className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${
                          isAttached
                            ? 'border-[#00E6C7] bg-[#00E6C7]/8 dark:bg-[#101A30]'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080D19]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <FileText className="w-3.5 h-3.5 text-[#00D5FF] shrink-0" />
                            <h4 dir="ltr" className="text-xs font-extrabold truncate">
                              {file.name}
                            </h4>
                            <span dir="ltr" className="text-[10px] font-mono-tabular text-slate-400">
                              {formatKnowledgeBytes(file.sizeBytes)}
                            </span>
                            {file.sha256 && (
                              <span dir="ltr" className="text-[10px] font-mono-tabular text-slate-400">
                                #{file.sha256.slice(0, 8)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px]">
                            <span className={isIndexed ? 'text-[#00E6C7] font-bold' : 'text-amber-500 font-semibold'}>
                              {isIndexed
                                ? isAr
                                  ? 'نص مستخرج ومفهرس'
                                  : 'Indexed text'
                                : isAr
                                  ? 'بيانات وصفية فقط'
                                  : 'Metadata only'}
                            </span>
                            {isAttached && activeProject && (
                              <span className="text-[#1677FF] dark:text-[#00D5FF] font-bold">
                                · {isAr ? `مرتبط بـ ${activeProject.name}` : `Attached to ${activeProject.name}`}
                              </span>
                            )}
                          </div>
                          {file.extractedText && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                              {file.extractedText}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {activeProject && onAttachFileToProject && onDetachFileFromProject && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                setErrorMsg(null);
                                try {
                                  if (isAttached) {
                                    await onDetachFileFromProject(activeProject.id, file.id);
                                  } else {
                                    await onAttachFileToProject(activeProject.id, file.id);
                                  }
                                } catch (err) {
                                  setErrorMsg(
                                    err instanceof Error
                                      ? err.message
                                      : isAr
                                        ? 'تعذر تحديث ربط الملف.'
                                        : 'Failed to update file link.'
                                  );
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                isAttached
                                  ? 'bg-[#00E6C7] text-[#080D19]'
                                  : 'bg-[#1677FF] text-white hover:bg-[#1677FF]/90'
                              }`}
                            >
                              {isAttached ? (
                                <>
                                  <Unlink2 className="w-3 h-3" />
                                  <span>{isAr ? 'فصل' : 'Detach'}</span>
                                </>
                              ) : (
                                <>
                                  <Link2 className="w-3 h-3" />
                                  <span>{isAr ? 'ربط بالمشروع' : 'Attach'}</span>
                                </>
                              )}
                            </button>
                          )}
                          {onDeleteKnowledgeFile && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await onDeleteKnowledgeFile(file.id);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              aria-label={isAr ? 'حذف الملف' : 'Delete file'}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
