import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Archive,
  ArchiveRestore,
  Cloud,
  Copy,
  Download,
  FolderOpen,
  LogIn,
  LogOut,
  PlusCircle,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectState, VideoStyle } from '../types/studio';
import { safeParseJsonResponse } from '../utils/httpUtils';

export interface CloudProjectSummary {
  id: number;
  title: string;
  aspectRatio: string;
  videoStyle: string;
  sceneCount: number;
  createdAt: string;
  updatedAt: string;
}

interface CloudProjectsModalProps {
  isOpen: boolean;
  inlineMode?: boolean;
  onClose: () => void;
  user: User | null;
  isAuthLoading: boolean;
  isSigningIn: boolean;
  authError: string | null;
  onSignIn: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  currentProject: ProjectState;
  activeCloudProjectId: number | null;
  onChangeProjectTitle: (title: string) => void;
  onLoadCloudProject: (id: number, projectData: ProjectState) => void;
  onSetActiveCloudProjectId: (id: number | null) => void;
  onCreateNewProject?: () => void;
  onNotify?: (title: string, message: string, type?: 'info' | 'success' | 'warning') => void;
}

const STYLE_LABELS: Record<VideoStyle, string> = {
  whiteboard: 'لوحة بيضاء',
  blackboard: 'لوحة داكنة',
  'grid-notebook': 'شبكة هندسية',
  'motion-gradient': 'موشن عصري',
  'dark-promo': 'برومو سينمائي',
  'kinetic-typography': 'تايبوجرافي حركي',
};

function formatArabicDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const CloudProjectsModal: React.FC<CloudProjectsModalProps> = ({
  isOpen,
  inlineMode = false,
  onClose,
  user,
  isAuthLoading,
  isSigningIn,
  authError,
  onSignIn,
  onSignOut,
  getIdToken,
  currentProject,
  activeCloudProjectId,
  onChangeProjectTitle,
  onLoadCloudProject,
  onSetActiveCloudProjectId,
  onCreateNewProject,
  onNotify,
}) => {
  const [projects, setProjects] = useState<CloudProjectSummary[]>([]);
  const [archivedIds, setArchivedIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem('afh_ai_archived_projects');
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'scenes'>('updated');
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'archived'>('all');

  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [busyProjectId, setBusyProjectId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const toggleArchiveId = (id: number) => {
    setArchivedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('afh_ai_archived_projects', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const fetchProjects = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setIsLoadingList(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/projects', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await safeParseJsonResponse<{
        projects?: CloudProjectSummary[];
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'تعذر تحميل المشاريع المحفوظة.');
      }
      setProjects(data.projects ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحميل المشاريع.');
    } finally {
      setIsLoadingList(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if ((isOpen || inlineMode) && user) {
      fetchProjects();
    }
  }, [isOpen, inlineMode, user, fetchProjects]);

  useEffect(() => {
    if (!isOpen && !inlineMode) {
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, inlineMode]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects
      .filter((p) => {
        const isArch = archivedIds.includes(p.id);
        if (filterTab === 'active' && isArch) return false;
        if (filterTab === 'archived' && !isArch) return false;
        if (q && !p.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title, 'ar');
        if (sortBy === 'scenes') return b.sceneCount - a.sceneCount;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [projects, archivedIds, filterTab, searchQuery, sortBy]);

  if (!isOpen && !inlineMode) return null;

  const handleSave = async (asNew: boolean) => {
    const token = await getIdToken();
    if (!token) return;
    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const serializableProject: ProjectState = {
        ...currentProject,
        updatedAt: new Date().toISOString(),
        scenes: currentProject.scenes.map((scene) => ({
          ...scene,
          audioBase64: undefined,
        })),
      };
      const usePut = !asNew && Boolean(activeCloudProjectId);
      const res = await fetch(usePut ? `/api/projects/${activeCloudProjectId}` : '/api/projects', {
        method: usePut ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: asNew ? undefined : activeCloudProjectId ?? undefined,
          project: serializableProject,
        }),
      });
      const data = await safeParseJsonResponse<{
        project?: CloudProjectSummary & { projectData: ProjectState };
        error?: string;
      }>(res);
      if (!res.ok || !data.project) {
        throw new Error(data.error || 'تعذر حفظ المشروع.');
      }
      onSetActiveCloudProjectId(data.project.id);
      const msg = asNew ? 'تم حفظ نسخة جديدة من المشروع في حسابك.' : 'تم تحديث المشروع المحفوظ بنجاح.';
      setSuccessMsg(msg);
      onNotify?.('المشاريع السحابية', msg, 'success');
      await fetchProjects();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل حفظ المشروع.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoad = async (projectId: number) => {
    const token = await getIdToken();
    if (!token) return;
    setBusyProjectId(projectId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await safeParseJsonResponse<{
        project?: { id: number; projectData: ProjectState };
        error?: string;
      }>(res);
      if (!res.ok || !data.project) {
        throw new Error(data.error || 'تعذر فتح المشروع.');
      }
      onLoadCloudProject(data.project.id, data.project.projectData);
      if (!inlineMode) onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر فتح المشروع.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleDuplicate = async (projectId: number) => {
    const token = await getIdToken();
    if (!token) return;
    setBusyProjectId(projectId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const getRes = await fetch(`/api/projects/${projectId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const getData = await safeParseJsonResponse<{
        project?: { projectData: ProjectState };
        error?: string;
      }>(getRes);
      if (!getRes.ok || !getData.project) {
        throw new Error(getData.error || 'تعذر قراءة المشروع للنسخ.');
      }
      const copyPayload: ProjectState = {
        ...getData.project.projectData,
        title: `${getData.project.projectData.title || 'مشروع'} (نسخة)`,
        updatedAt: new Date().toISOString(),
      };
      const saveRes = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ project: copyPayload }),
      });
      if (!saveRes.ok) {
        throw new Error('تعذر إنشاء نسخة المشروع.');
      }
      setSuccessMsg('تم إنشاء نسخة جديدة من المشروع.');
      await fetchProjects();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر نسخ المشروع.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleDelete = async (projectId: number) => {
    const token = await getIdToken();
    if (!token) return;
    setBusyProjectId(projectId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await safeParseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'تعذر حذف المشروع.');
      }
      if (activeCloudProjectId === projectId) {
        onSetActiveCloudProjectId(null);
      }
      setProjects((prev) => prev.filter((item) => item.id !== projectId));
      setSuccessMsg('تم حذف المشروع من حسابك.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حذف المشروع.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleExportProjectJson = () => {
    const cleanProject: ProjectState = {
      ...currentProject,
      scenes: currentProject.scenes.map((sc) => ({ ...sc, audioBase64: undefined })),
    };
    const blob = new Blob([JSON.stringify(cleanProject, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(currentProject.title || 'afh-ai-project').replace(/[^a-zA-Z0-9\u0600-\u06FF-_]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const panelInner = (
    <div
      className={
        inlineMode
          ? 'bg-white dark:bg-[#162033] rounded-2xl border border-[#CBD5E1] dark:border-slate-700 w-full flex flex-col overflow-hidden'
          : 'bg-white dark:bg-[#162033] rounded-2xl border border-[#CBD5E1] dark:border-slate-700 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden'
      }
    >
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#2A3890]/10 text-[#2A3890] dark:text-[#00BFB2] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5 text-[#13879A]" />
          </div>
          <div>
            <h2 id="cloud-projects-title" className="text-sm sm:text-base font-bold text-[#2A3890] dark:text-white">
              إدارة المشاريع السحابية — <span dir="ltr">AFH AI</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              إنشاء، حفظ، بحث، أرشفة، وتصدير ملفات مشاريعك عبر السحابة.
            </p>
          </div>
        </div>
        {!inlineMode && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة المشاريع"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2A3890] dark:hover:text-white hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {(errorMsg || authError) && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {errorMsg || authError}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {successMsg}
          </div>
        )}

        {/* Local Project Quick Controls */}
        <div className="rounded-xl border border-[#CBD5E1] dark:border-slate-700 p-4 space-y-3 bg-[#F6F8FA] dark:bg-slate-800/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex-1 min-w-[200px] space-y-1">
              <span className="text-xs font-bold text-[#2A3890] dark:text-sky-300">اسم المشروع الحالي</span>
              <input
                type="text"
                value={currentProject.title}
                onChange={(e) => onChangeProjectTitle(e.target.value)}
                placeholder="مثال: مشروع ذكاء اصطناعي AFH AI"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#2D3748] dark:text-slate-100 focus:outline-none focus:border-[#13879A]"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-5">
              {onCreateNewProject && (
                <button
                  type="button"
                  onClick={() => {
                    onCreateNewProject();
                    setSuccessMsg('تم بدء مشروع جديد فارغ (0 مشاهد).');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#13879A] text-[#2A3890] dark:text-sky-300 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-[#13879A]" />
                  <span>مشروع جديد (0 مشاهد)</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportProjectJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#13879A] text-[#2D3748] dark:text-slate-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2A3890] dark:text-[#00BFB2]" />
                <span>تصدير JSON</span>
              </button>
            </div>
          </div>
        </div>

        {isAuthLoading ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            جاري التحقق من حالة الحساب...
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/50 p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#2A3890] text-white flex items-center justify-center mx-auto">
              <FolderOpen className="w-6 h-6 text-[#00BFB2]" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-sm font-bold text-[#2A3890] dark:text-white">
                سجّل الدخول لحفظ مشاريعك سحابياً
              </h3>
              <p className="text-xs text-[#2D3748] dark:text-slate-300 leading-relaxed">
                بمجرد تسجيل الدخول بحساب Google، يمكنك حفظ مشاريعك ومزامنتها وتنظيمها والوصول إليها من أي جهاز.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#2A3890] hover:bg-[#1746D1] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#00BFB2]" />
              {isSigningIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب Google'}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700">
              <div className="flex items-center gap-3 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || user.email || 'صورة الحساب'}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full border border-[#CBD5E1] object-cover shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#2A3890] text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#2A3890] dark:text-white truncate">
                    {user.displayName || 'مستخدم مسجل'}
                  </div>
                  <div dir="ltr" className="text-[11px] text-slate-600 dark:text-slate-400 truncate text-right">
                    {user.email}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeCloudProjectId ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSave(false)}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#2A3890] hover:bg-[#1746D1] disabled:opacity-60 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-[#00BFB2]" />
                      {isSaving ? 'جاري التحديث...' : 'تحديث السحابة'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(true)}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#2A3890] dark:text-sky-300 bg-[#EDF2F7] dark:bg-slate-800 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-[#13879A]" />
                      نسخة جديدة
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSave(true)}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#2A3890] hover:bg-[#1746D1] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 text-[#00BFB2]" />
                    {isSaving ? 'جاري الحفظ...' : 'حفظ المشروع سحابياً'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#2D3748] dark:text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  خروج
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[180px] relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث في المشاريع المحفوظة..."
                    className="w-full pr-8 pl-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:border-[#13879A] focus:outline-none"
                  />
                </div>

                <select
                  aria-label="ترتيب المشاريع"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'updated' | 'title' | 'scenes')}
                  className="rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#2D3748] dark:text-slate-200"
                >
                  <option value="updated">الأحدث تعديلاً</option>
                  <option value="title">الاسم</option>
                  <option value="scenes">عدد المشاهد</option>
                </select>

                <div className="flex items-center gap-1 p-0.5 bg-[#EDF2F7] dark:bg-slate-800 rounded-lg border border-[#E2E8F0] dark:border-slate-700">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'active', label: 'النشطة' },
                    { id: 'archived', label: 'المؤرشفة' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id as 'all' | 'active' | 'archived')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                        filterTab === tab.id
                          ? 'bg-white dark:bg-slate-900 text-[#2A3890] dark:text-[#00BFB2] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={fetchProjects}
                  disabled={isLoadingList}
                  aria-label="تحديث القائمة"
                  className="p-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2A3890] dark:text-sky-300 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingList ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {isLoadingList && projects.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">جاري تحميل مشاريعك...</div>
              ) : filteredProjects.length === 0 ? (
                <div className="py-8 text-center rounded-xl border border-dashed border-[#CBD5E1] dark:border-slate-700 text-xs text-slate-500">
                  لا توجد مشاريع مطابقة حالياً.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredProjects.map((item) => {
                    const isCurrent = item.id === activeCloudProjectId;
                    const isBusy = busyProjectId === item.id;
                    const isArch = archivedIds.includes(item.id);
                    const styleLabel = STYLE_LABELS[item.videoStyle as VideoStyle] || item.videoStyle;

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isCurrent
                            ? 'border-[#13879A] bg-[#13879A]/5'
                            : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#2A3890] dark:text-white truncate">
                              {item.title}
                            </span>
                            {isCurrent && (
                              <span className="text-[11px] font-semibold text-[#10B981] shrink-0">
                                · مفتوح
                              </span>
                            )}
                            {isArch && (
                              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded shrink-0">
                                مؤرشف
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                            <span dir="ltr" className="font-mono-tabular">
                              {item.aspectRatio}
                            </span>
                            <span>·</span>
                            <span>{styleLabel}</span>
                            <span>·</span>
                            <span>{item.sceneCount} مشاهد</span>
                            <span>·</span>
                            <span>{formatArabicDate(item.updatedAt)}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoad(item.id)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#2A3890] hover:bg-[#1746D1] disabled:opacity-60 cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            فتح
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(item.id)}
                            disabled={isBusy}
                            aria-label={`تكرار ${item.title}`}
                            className="p-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2A3890] dark:text-sky-300 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleArchiveId(item.id)}
                            aria-label={isArch ? 'إلغاء الأرشفة' : 'أرشفة المشروع'}
                            className="p-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-[#2D3748] dark:text-slate-300 hover:bg-[#F6F8FA] dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {isArch ? (
                              <ArchiveRestore className="w-3.5 h-3.5 text-[#10B981]" />
                            ) : (
                              <Archive className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            disabled={isBusy}
                            aria-label={`حذف مشروع ${item.title}`}
                            className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (inlineMode) {
    return (
      <div data-testid="mobile-projects-inline" className="flex-1 min-h-0 overflow-y-auto p-3 pb-24">
        {panelInner}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-projects-title"
    >
      {panelInner}
    </div>
  );
};
