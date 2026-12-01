import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Ban,
  Bookmark,
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  Sliders,
  Trash2,
  Users,
  Wifi,
  Wrench,
} from 'lucide-react';
import type { UILanguage } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type {
  AccountUsageSummary,
  AdminAIModelConfig,
  AdminOverviewData,
  AdminProviderStatus,
  AdminUserRecord,
  AIProviderId,
  AuditLogRecord,
  SavedPromptRecord,
  ToolConfigRecord,
  ToolHonestStatus,
} from '../types/studio';
import { safeParseJsonResponse } from '../utils/httpUtils';
import { AFHModelBadgeIcon } from './AFHLogo';

interface AdminDashboardProps {
  language: UILanguage;
  accountSummary: AccountUsageSummary | null;
  getIdToken: () => Promise<string | null>;
  onOpenAuthModal: () => void;
  onRefreshPublicModels: () => Promise<void>;
  onRefreshToolsAndPrompts?: () => Promise<void>;
}

type AdminTab = 'overview' | 'models' | 'providers' | 'tools' | 'users' | 'logs';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  language,
  accountSummary,
  getIdToken,
  onOpenAuthModal,
  onRefreshPublicModels,
  onRefreshToolsAndPrompts,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [globalPrompts, setGlobalPrompts] = useState<SavedPromptRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modelDrafts, setModelDrafts] = useState<Record<string, Partial<AdminAIModelConfig>>>({});
  const [providerDrafts, setProviderDrafts] = useState<Record<string, Partial<AdminProviderStatus>>>({});
  const [providerKeyInputs, setProviderKeyInputs] = useState<Record<string, string>>({});
  const [toolDrafts, setToolDrafts] = useState<Record<string, Partial<ToolConfigRecord>>>({});
  const [userDrafts, setUserDrafts] = useState<Record<string, Partial<AdminUserRecord>>>({});
  const [newPromptTitle, setNewPromptTitle] = useState('');
  const [newPromptContent, setNewPromptContent] = useState('');
  const [newPromptCategory, setNewPromptCategory] = useState('general');
  const [newPromptLang, setNewPromptLang] = useState<'ar' | 'en'>(language);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; latencyMs: number; message: string }>
  >({});

  const isAr = language === 'ar';
  const copy = TRANSLATIONS[language];

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error(copy.admin.accessDenied);
      }
      const [overviewRes, auditRes, promptsRes] = await Promise.all([
        fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/admin/audit-logs?limit=50', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/prompts', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const json = await safeParseJsonResponse<AdminOverviewData & { error?: string }>(overviewRes);
      if (!overviewRes.ok) {
        throw new Error(json.error || copy.admin.accessDenied);
      }
      setData(json);
      if (auditRes.ok) {
        const auditJson = await safeParseJsonResponse<{ logs?: AuditLogRecord[] }>(auditRes);
        setAuditLogs(auditJson.logs || json.auditLogs || []);
      } else {
        setAuditLogs(json.auditLogs || []);
      }
      if (promptsRes.ok) {
        const promptsJson = await safeParseJsonResponse<{ prompts?: SavedPromptRecord[] }>(promptsRes);
        setGlobalPrompts((promptsJson.prompts || []).filter((pr) => pr.isGlobal));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.admin.accessDenied);
    } finally {
      setLoading(false);
    }
  }, [copy.admin.accessDenied, getIdToken]);

  useEffect(() => {
    if (accountSummary?.isAdmin) {
      loadOverview();
    }
  }, [accountSummary?.isAdmin, loadOverview]);

  if (!accountSummary?.isAdmin) {
    return (
      <div
        data-testid="admin-access-denied"
        className="flex-1 flex items-center justify-center p-6 bg-[#F5F8FF] dark:bg-[#080D19]"
      >
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-6 text-center space-y-4 shadow-lg">
          <span className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </span>
          <h2 className="text-base font-extrabold text-[#080D19] dark:text-[#F5F8FF]">
            {copy.admin.title}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.admin.accessDenied}
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1677FF] text-white text-xs font-bold cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span>{copy.auth.signIn}</span>
          </button>
        </div>
      </div>
    );
  }

  const handleSaveModel = async (m: AdminAIModelConfig) => {
    const patch = modelDrafts[m.id] || {};
    setSavingId(`model-${m.id}`);
    setNotice(null);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/models/${encodeURIComponent(m.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          provider: patch.provider ?? m.provider,
          providerModel: patch.providerModel ?? m.providerModel,
          enabled: patch.enabled ?? m.enabled,
          tier: (patch.tier ?? m.tier) === 'paid' ? 'paid' : 'free',
          isDefault: patch.isDefault ?? m.isDefault,
          dailyLimit: patch.dailyLimit ?? m.dailyLimit,
          monthlyLimit: patch.monthlyLimit ?? m.monthlyLimit,
          descriptionAr: patch.descriptionAr ?? m.descriptionAr,
          descriptionEn: patch.descriptionEn ?? m.descriptionEn,
        }),
      });
      const json = await safeParseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) throw new Error(json.error || 'Failed to save model');
      setNotice(isAr ? `تم حفظ إعدادات ${m.name}` : `Saved settings for ${m.name}`);
      await loadOverview();
      await onRefreshPublicModels();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveProvider = async (p: AdminProviderStatus, clearApiKey = false) => {
    const patch = providerDrafts[p.provider] || {};
    const pendingKey = (providerKeyInputs[p.provider] || '').trim();
    setSavingId(`prov-${p.provider}`);
    setNotice(null);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/providers/${encodeURIComponent(p.provider)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled: patch.enabled ?? p.enabled,
          defaultModel: patch.defaultModel ?? p.defaultModel,
          baseUrl: patch.baseUrl !== undefined ? patch.baseUrl : p.baseUrl,
          ...(clearApiKey ? { clearApiKey: true } : pendingKey ? { apiKey: pendingKey } : {}),
        }),
      });
      const json = await safeParseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) throw new Error(json.error || 'Failed to update provider');
      setProviderKeyInputs((prev) => ({ ...prev, [p.provider]: '' }));
      setNotice(
        clearApiKey
          ? isAr
            ? `تم مسح المفتاح المخصص لمزود ${p.displayName}`
            : `Cleared custom API key for ${p.displayName}`
          : isAr
            ? `تم تحديث مزود ${p.displayName}`
            : `Updated ${p.displayName}`
      );
      await loadOverview();
      await onRefreshPublicModels();
      await onRefreshToolsAndPrompts?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveTool = async (t: ToolConfigRecord) => {
    const patch = toolDrafts[t.id] || {};
    setSavingId(`tool-${t.id}`);
    setNotice(null);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/tools/${encodeURIComponent(t.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled: patch.enabled ?? t.enabled,
          status: patch.status ?? t.status,
          statusReasonAr: patch.statusReasonAr !== undefined ? patch.statusReasonAr : t.statusReasonAr,
          statusReasonEn: patch.statusReasonEn !== undefined ? patch.statusReasonEn : t.statusReasonEn,
        }),
      });
      const json = await safeParseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) throw new Error(json.error || 'Failed to save tool config');
      setNotice(isAr ? `تم حفظ حالة أداة ${t.nameAr}` : `Saved tool ${t.nameEn}`);
      await loadOverview();
      await onRefreshToolsAndPrompts?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateGlobalPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromptTitle.trim() || !newPromptContent.trim()) return;
    setSavingId('global-prompt-create');
    setNotice(null);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/prompts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newPromptTitle.trim(),
          content: newPromptContent.trim(),
          category: newPromptCategory,
          language: newPromptLang,
          isGlobal: true,
        }),
      });
      const json = await safeParseJsonResponse<{ prompt?: SavedPromptRecord; error?: string }>(res);
      if (!res.ok) throw new Error(json.error || 'Failed to create prompt');
      setNewPromptTitle('');
      setNewPromptContent('');
      setNotice(isAr ? 'تمت إضافة القالب العام للمكتبة.' : 'Added global prompt template.');
      await loadOverview();
      await onRefreshToolsAndPrompts?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteGlobalPrompt = async (promptId: string) => {
    setSavingId(`global-prompt-del-${promptId}`);
    setNotice(null);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/prompts/${encodeURIComponent(promptId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await safeParseJsonResponse<{ error?: string }>(res);
        throw new Error(json.error || 'Delete failed');
      }
      setNotice(isAr ? 'تم حذف القالب العام.' : 'Deleted global prompt.');
      await loadOverview();
      await onRefreshToolsAndPrompts?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setSavingId(null);
    }
  };

  const handleTestProvider = async (p: AdminProviderStatus) => {
    const patch = providerDrafts[p.provider] || {};
    setSavingId(`test-${p.provider}`);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/providers/${encodeURIComponent(p.provider)}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          model: patch.defaultModel ?? p.defaultModel,
          baseUrl: patch.baseUrl !== undefined ? patch.baseUrl : p.baseUrl,
        }),
      });
      const result = await safeParseJsonResponse<{ ok: boolean; latencyMs: number; message: string }>(res);
      setTestResults((prev) => ({ ...prev, [p.provider]: result }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [p.provider]: {
          ok: false,
          latencyMs: 0,
          message: err instanceof Error ? err.message : 'Connection failed',
        },
      }));
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveUser = async (u: AdminUserRecord) => {
    const patch = userDrafts[u.uid] || {};
    setSavingId(`user-${u.uid}`);
    setNotice(null);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/admin/users/${encodeURIComponent(u.uid)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          role: patch.role ?? u.role,
          isSuspended: patch.isSuspended ?? u.isSuspended,
          dailyQuotaLimit: patch.dailyQuotaLimit ?? u.dailyQuotaLimit,
          monthlyQuotaLimit: patch.monthlyQuotaLimit ?? u.monthlyQuotaLimit,
        }),
      });
      const json = await safeParseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) throw new Error(json.error || 'Failed to update user');
      setNotice(isAr ? `تم تحديث حساب ${u.email}` : `Updated ${u.email}`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingId(null);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: copy.admin.overviewTab, icon: Activity },
    { id: 'models', label: copy.admin.modelsTab, icon: Cpu },
    { id: 'providers', label: copy.admin.providersTab, icon: KeyRound },
    { id: 'tools', label: isAr ? 'الأدوات والقوالب' : 'Tools & Prompts', icon: Wrench },
    { id: 'users', label: copy.admin.usersTab, icon: Users },
    { id: 'logs', label: copy.admin.logsTab, icon: AlertCircle },
  ];

  return (
    <div
      data-testid="afh-admin-dashboard"
      className="flex-1 overflow-y-auto bg-[#F5F8FF] dark:bg-[#080D19] text-[#080D19] dark:text-[#F5F8FF] p-4 sm:p-6"
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#1677FF] text-white flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-[#00E6C7]" />
            </span>
            <div>
              <h1 className="text-lg font-extrabold">{copy.admin.title}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{copy.admin.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] text-xs font-bold hover:border-[#00D5FF] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#00D5FF] ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث البيانات' : 'Refresh'}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#101A30] border border-slate-200 dark:border-slate-800 w-fit">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1677FF] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && !data ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#00D5FF]" />
            <span>{isAr ? 'جاري تحميل بيانات لوحة التحكم...' : 'Loading admin telemetry...'}</span>
          </div>
        ) : (
          data && (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      {
                        label: isAr ? 'إجمالي المستخدمين' : 'Total Users',
                        value: data.stats.totalUsers,
                        sub: isAr
                          ? `نشط اليوم: ${data.stats.activeUsersToday}`
                          : `Active today: ${data.stats.activeUsersToday}`,
                        icon: Users,
                        color: '#1677FF',
                      },
                      {
                        label: isAr ? 'المحادثات المحفوظة' : 'Conversations',
                        value: data.stats.totalConversations,
                        sub: isAr
                          ? `${data.stats.totalMessages} رسالة`
                          : `${data.stats.totalMessages} messages`,
                        icon: MessageSquare,
                        color: '#00D5FF',
                      },
                      {
                        label: isAr ? 'طلبات اليوم / الشهر' : 'Requests Today / Month',
                        value: `${data.stats.totalRequestsToday} / ${data.stats.totalRequestsMonth}`,
                        sub: isAr ? 'عبر جميع نماذج AFH' : 'Across all AFH models',
                        icon: Activity,
                        color: '#00E6C7',
                      },
                      {
                        label: isAr ? 'أخطاء اليوم' : 'Errors Today',
                        value: data.stats.totalErrorsToday,
                        sub: isAr ? 'تتطلب مراجعة أو مفتاح تشغيل' : 'HTTP >= 400 responses',
                        icon: AlertCircle,
                        color: '#875BFF',
                      },
                    ].map((kpi) => {
                      const Icon = kpi.icon;
                      return (
                        <div
                          key={kpi.label}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                              {kpi.label}
                            </span>
                            <Icon className="w-4 h-4" style={{ color: kpi.color }} />
                          </div>
                          <p dir="ltr" className="text-2xl font-extrabold font-mono-tabular text-start">
                            {kpi.value}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{kpi.sub}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Quick Model Usage Distribution */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-5 space-y-3">
                    <h2 className="text-sm font-extrabold flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#00D5FF]" />
                      <span>{isAr ? 'ملخص توجيه النماذج السبعة' : '7-Model Internal Routing Map'}</span>
                    </h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-start border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                            <th className="py-2 pe-3 font-bold text-start">{isAr ? 'نموذج AFH' : 'AFH Model'}</th>
                            <th className="py-2 px-3 font-bold text-start">{isAr ? 'المزود الداخلي' : 'Provider'}</th>
                            <th className="py-2 px-3 font-bold text-start">{isAr ? 'معرّف المزود' : 'Provider Model'}</th>
                            <th className="py-2 px-3 font-bold text-start">{isAr ? 'الطلبات' : 'Requests'}</th>
                            <th className="py-2 ps-3 font-bold text-start">{isAr ? 'الحالة' : 'Status'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {data.models.map((m) => (
                            <tr key={m.id}>
                              <td className="py-2.5 pe-3 font-bold">
                                <span className="inline-flex items-center gap-2">
                                  <AFHModelBadgeIcon modelId={m.id} className="w-4 h-4" />
                                  <span dir="ltr">{m.name}</span>
                                </span>
                              </td>
                              <td dir="ltr" className="py-2.5 px-3 font-mono-tabular text-start">
                                {m.provider}
                              </td>
                              <td dir="ltr" className="py-2.5 px-3 font-mono-tabular text-start text-slate-500 dark:text-slate-300">
                                {m.providerModel}
                              </td>
                              <td dir="ltr" className="py-2.5 px-3 font-mono-tabular text-start">
                                {m.requestsCount ?? 0}
                              </td>
                              <td className="py-2.5 ps-3 font-bold">
                                <span
                                  className={
                                    m.enabled && m.configured ? 'text-[#00E6C7]' : 'text-amber-500'
                                  }
                                >
                                  {m.enabled && m.configured
                                    ? isAr
                                      ? 'مفعّل'
                                      : 'Active'
                                    : !m.enabled
                                      ? isAr
                                        ? 'معطّل'
                                        : 'Disabled'
                                      : isAr
                                        ? 'بدون مفتاح'
                                        : 'Unconfigured'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'models' && (
                <div className="space-y-3">
                  {data.models.map((m) => {
                    const draft = modelDrafts[m.id] || {};
                    const currentProvider = (draft.provider ?? m.provider) as AIProviderId;
                    const currentProviderModel = draft.providerModel ?? m.providerModel;
                    const currentEnabled = draft.enabled ?? m.enabled;
                    const currentTier = draft.tier ?? (m.tier === 'paid' ? 'paid' : 'free');
                    const currentDefault = draft.isDefault ?? Boolean(m.isDefault);
                    const currentDaily = draft.dailyLimit ?? m.dailyLimit;
                    const currentMonthly = draft.monthlyLimit ?? m.monthlyLimit;
                    const currentDescAr = draft.descriptionAr ?? m.descriptionAr;
                    const currentDescEn = draft.descriptionEn ?? m.descriptionEn;

                    return (
                      <div
                        key={m.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <AFHModelBadgeIcon modelId={m.id} className="w-5 h-5" />
                            <div>
                              <h3 dir="ltr" className="text-sm font-extrabold text-start">
                                {m.name}
                              </h3>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {isAr ? m.descriptionAr : m.descriptionEn}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-xs">
                            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={currentEnabled}
                                onChange={(e) =>
                                  setModelDrafts((prev) => ({
                                    ...prev,
                                    [m.id]: { ...prev[m.id], enabled: e.target.checked },
                                  }))
                                }
                                className="accent-[#1677FF]"
                              />
                              <span>{isAr ? 'مفعّل' : 'Enabled'}</span>
                            </label>

                            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={currentDefault}
                                onChange={(e) =>
                                  setModelDrafts((prev) => ({
                                    ...prev,
                                    [m.id]: { ...prev[m.id], isDefault: e.target.checked },
                                  }))
                                }
                                className="accent-[#00E6C7]"
                              />
                              <span>{isAr ? 'افتراضي' : 'Default'}</span>
                            </label>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                          <label className="space-y-1">
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              {isAr ? 'المزود الداخلي' : 'Internal Provider'}
                            </span>
                            <select
                              value={currentProvider}
                              onChange={(e) =>
                                setModelDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: {
                                    ...prev[m.id],
                                    provider: e.target.value as AIProviderId,
                                  },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2"
                            >
                              <option value="gemini">Google Gemini</option>
                              <option value="anthropic">Anthropic Claude</option>
                              <option value="openai">OpenAI</option>
                              <option value="deepseek">DeepSeek</option>
                            </select>
                          </label>

                          <label className="space-y-1 lg:col-span-2">
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              {isAr ? 'معرّف النموذج عند المزود' : 'Internal Provider Model ID'}
                            </span>
                            <input
                              type="text"
                              dir="ltr"
                              value={currentProviderModel}
                              onChange={(e) =>
                                setModelDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: { ...prev[m.id], providerModel: e.target.value },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 font-mono-tabular"
                            />
                          </label>

                          <label className="space-y-1">
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              {isAr ? 'الحد اليومي' : 'Daily Limit'}
                            </span>
                            <input
                              type="number"
                              min={0}
                              dir="ltr"
                              value={currentDaily}
                              onChange={(e) =>
                                setModelDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: { ...prev[m.id], dailyLimit: Number(e.target.value) },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 font-mono-tabular"
                            />
                          </label>

                          <label className="space-y-1">
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              {isAr ? 'الحد الشهري' : 'Monthly Limit'}
                            </span>
                            <input
                              type="number"
                              min={0}
                              dir="ltr"
                              value={currentMonthly}
                              onChange={(e) =>
                                setModelDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: { ...prev[m.id], monthlyLimit: Number(e.target.value) },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 font-mono-tabular"
                            />
                          </label>

                          <div className="flex items-end gap-2">
                            <label className="flex-1 space-y-1">
                              <span className="font-bold text-slate-500 dark:text-slate-400">
                                {isAr ? 'الباقة' : 'Tier'}
                              </span>
                              <select
                                value={currentTier}
                                onChange={(e) =>
                                  setModelDrafts((prev) => ({
                                    ...prev,
                                    [m.id]: {
                                      ...prev[m.id],
                                      tier: e.target.value === 'paid' ? 'paid' : 'free',
                                    },
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2 py-2"
                              >
                                <option value="free">Free</option>
                                <option value="paid">Paid</option>
                              </select>
                            </label>

                            <button
                              type="button"
                              disabled={savingId === `model-${m.id}`}
                              onClick={() => handleSaveModel(m)}
                              className="min-h-[38px] px-3.5 rounded-lg bg-[#1677FF] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {savingId === `model-${m.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              <span>{isAr ? 'حفظ' : 'Save'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <label className="space-y-1">
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              {isAr ? 'الوصف بالعربية' : 'Arabic Description'}
                            </span>
                            <input
                              type="text"
                              value={currentDescAr}
                              onChange={(e) =>
                                setModelDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: { ...prev[m.id], descriptionAr: e.target.value },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-slate-500 dark:text-slate-400">
                              {isAr ? 'الوصف بالإنجليزية' : 'English Description'}
                            </span>
                            <input
                              type="text"
                              dir="ltr"
                              value={currentDescEn}
                              onChange={(e) =>
                                setModelDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: { ...prev[m.id], descriptionEn: e.target.value },
                                }))
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'providers' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.providers
                    .filter((p) => p.provider !== 'openai_compat')
                    .map((p) => {
                      const draft = providerDrafts[p.provider] || {};
                      const enabled = draft.enabled ?? p.enabled;
                      const defaultModel = draft.defaultModel ?? p.defaultModel;
                      const baseUrl = draft.baseUrl !== undefined ? draft.baseUrl : p.baseUrl || '';
                      const keyInput = providerKeyInputs[p.provider] || '';
                      const testRes = testResults[p.provider];

                      return (
                        <div
                          key={p.provider}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h3 dir="ltr" className="text-sm font-extrabold text-start">
                                {p.displayName}
                              </h3>
                              <p className="text-[11px] font-bold mt-0.5">
                                <span className={p.configured ? 'text-[#00E6C7]' : 'text-amber-500'}>
                                  {p.hasCustomApiKey
                                    ? isAr
                                      ? `مفتاح مشفر محفوظ (••••${p.keyLast4 || '****'})`
                                      : `Encrypted Key Saved (••••${p.keyLast4 || '****'})`
                                    : p.configured
                                      ? isAr
                                        ? 'مفتاح البيئة مضبوط على الخادم'
                                        : 'Server Env Secret Ready'
                                      : isAr
                                        ? 'غير مهيأ — أضف مفتاحاً مشفراً أدناه أو في Settings > Secrets'
                                        : 'Missing Key — Save encrypted key below or in Secrets'}
                                </span>
                              </p>
                            </div>

                            <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={(e) =>
                                  setProviderDrafts((prev) => ({
                                    ...prev,
                                    [p.provider]: { ...prev[p.provider], enabled: e.target.checked },
                                  }))
                                }
                                className="accent-[#1677FF]"
                              />
                              <span>{isAr ? 'مفعّل' : 'Enabled'}</span>
                            </label>
                          </div>

                          <div className="space-y-2 text-xs">
                            <label className="block space-y-1">
                              <span className="font-bold text-slate-500 dark:text-slate-400">
                                {isAr ? 'النموذج الافتراضي' : 'Default Provider Model'}
                              </span>
                              <input
                                type="text"
                                dir="ltr"
                                value={defaultModel}
                                onChange={(e) =>
                                  setProviderDrafts((prev) => ({
                                    ...prev,
                                    [p.provider]: { ...prev[p.provider], defaultModel: e.target.value },
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 font-mono-tabular"
                              />
                            </label>

                            <label className="block space-y-1">
                              <span className="font-bold text-slate-500 dark:text-slate-400">
                                {isAr
                                  ? 'مفتاح API مشفّر في قاعدة البيانات (اختياري — يُخفى بعد الحفظ)'
                                  : 'Encrypted DB API Key (Optional — masked after save)'}
                              </span>
                              <input
                                type="password"
                                autoComplete="off"
                                dir="ltr"
                                value={keyInput}
                                placeholder={
                                  p.hasCustomApiKey
                                    ? `••••${p.keyLast4 || '****'} (${isAr ? 'أدخل مفتاحاً جديداً للاستبدال' : 'enter new key to rotate'})`
                                    : isAr
                                      ? 'أدخل مفتاح المزود للتشفير على الخادم...'
                                      : 'Enter provider API key to encrypt at rest...'
                                }
                                onChange={(e) =>
                                  setProviderKeyInputs((prev) => ({
                                    ...prev,
                                    [p.provider]: e.target.value,
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 font-mono-tabular"
                              />
                            </label>

                            {p.provider === 'anthropic' && (
                              <label className="block space-y-1">
                                <span className="font-bold text-slate-500 dark:text-slate-400">
                                  {isAr ? 'رابط نقطة النهاية المخصص (Base URL)' : 'Custom Base URL (Optional)'}
                                </span>
                                <input
                                  type="url"
                                  dir="ltr"
                                  value={baseUrl || ''}
                                  placeholder="https://api.anthropic.com"
                                  onChange={(e) =>
                                    setProviderDrafts((prev) => ({
                                      ...prev,
                                      [p.provider]: { ...prev[p.provider], baseUrl: e.target.value },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-2 font-mono-tabular"
                                />
                              </label>
                            )}
                          </div>

                          {testRes && (
                            <div
                              className={`p-2.5 rounded-lg border text-[11px] font-semibold ${
                                testRes.ok
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                              }`}
                            >
                              <span dir="ltr">
                                {testRes.ok ? 'OK' : 'Failed'} ({testRes.latencyMs}ms): {testRes.message}
                              </span>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={savingId === `prov-${p.provider}`}
                              onClick={() => handleSaveProvider(p, false)}
                              className="flex-1 min-h-[38px] rounded-lg bg-[#1677FF] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{isAr ? 'حفظ' : 'Save'}</span>
                            </button>
                            {p.hasCustomApiKey && (
                              <button
                                type="button"
                                disabled={savingId === `prov-${p.provider}`}
                                onClick={() => handleSaveProvider(p, true)}
                                className="min-h-[38px] px-3 rounded-lg border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold cursor-pointer"
                              >
                                {isAr ? 'مسح المفتاح' : 'Clear Key'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={savingId === `test-${p.provider}`}
                              onClick={() => handleTestProvider(p)}
                              className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00D5FF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {savingId === `test-${p.provider}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00D5FF]" />
                              ) : (
                                <Wifi className="w-3.5 h-3.5 text-[#00E6C7]" />
                              )}
                              <span>{isAr ? 'اختبار الاتصال' : 'Test'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}

              {activeTab === 'tools' && (
                <div className="space-y-5" data-testid="admin-tools-prompts-panel">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-5 space-y-3">
                    <h2 className="text-sm font-extrabold flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-[#00D5FF]" />
                      <span>{isAr ? 'سجل حالات الأدوات (Honest States)' : 'Tools Registry & Honest States'}</span>
                    </h2>
                    <div className="space-y-3">
                      {(data.tools || []).map((t) => {
                        const draft = toolDrafts[t.id] || {};
                        const enabled = draft.enabled ?? t.enabled;
                        const status = (draft.status ?? t.status) as ToolHonestStatus;
                        const reasonAr =
                          draft.statusReasonAr !== undefined ? draft.statusReasonAr || '' : t.statusReasonAr || '';
                        const reasonEn =
                          draft.statusReasonEn !== undefined ? draft.statusReasonEn || '' : t.statusReasonEn || '';

                        return (
                          <div
                            key={t.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] p-3.5 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-xs font-extrabold">
                                  {isAr ? t.nameAr : t.nameEn}{' '}
                                  <span dir="ltr" className="text-[11px] font-mono-tabular text-slate-500">
                                    ({t.id})
                                  </span>
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {isAr ? t.descriptionAr : t.descriptionEn}
                                </p>
                              </div>
                              <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={enabled}
                                  onChange={(e) =>
                                    setToolDrafts((prev) => ({
                                      ...prev,
                                      [t.id]: { ...prev[t.id], enabled: e.target.checked },
                                    }))
                                  }
                                  className="accent-[#1677FF]"
                                />
                                <span>{isAr ? 'مفعّلة' : 'Enabled'}</span>
                              </label>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                              <select
                                value={status}
                                onChange={(e) =>
                                  setToolDrafts((prev) => ({
                                    ...prev,
                                    [t.id]: {
                                      ...prev[t.id],
                                      status: e.target.value as ToolHonestStatus,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] px-2.5 py-2 font-bold"
                              >
                                <option value="working">{isAr ? 'تعمل (Working)' : 'Working'}</option>
                                <option value="unavailable">{isAr ? 'غير متاحة (Unavailable)' : 'Unavailable'}</option>
                                <option value="coming_soon">{isAr ? 'قريباً (Coming Soon)' : 'Coming Soon'}</option>
                              </select>
                              <input
                                type="text"
                                value={reasonAr}
                                onChange={(e) =>
                                  setToolDrafts((prev) => ({
                                    ...prev,
                                    [t.id]: { ...prev[t.id], statusReasonAr: e.target.value },
                                  }))
                                }
                                placeholder={isAr ? 'سبب الحالة بالعربية (اختياري)' : 'Arabic status note'}
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] px-2.5 py-2"
                              />
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={reasonEn}
                                  onChange={(e) =>
                                    setToolDrafts((prev) => ({
                                      ...prev,
                                      [t.id]: { ...prev[t.id], statusReasonEn: e.target.value },
                                    }))
                                  }
                                  placeholder="English status note"
                                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101A30] px-2.5 py-2"
                                />
                                <button
                                  type="button"
                                  disabled={savingId === `tool-${t.id}`}
                                  onClick={() => handleSaveTool(t)}
                                  className="min-h-[38px] px-3 rounded-lg bg-[#1677FF] text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'حفظ' : 'Save'}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Global Prompt Templates Management */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-5 space-y-4">
                    <h2 className="text-sm font-extrabold flex items-center gap-2">
                      <Bookmark className="w-4 h-4 text-[#00E6C7]" />
                      <span>{isAr ? 'القوالب العامة لمكتبة الأوامر' : 'Global Prompt Library Templates'}</span>
                    </h2>

                    <form onSubmit={handleCreateGlobalPrompt} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <input
                        type="text"
                        required
                        value={newPromptTitle}
                        onChange={(e) => setNewPromptTitle(e.target.value)}
                        placeholder={isAr ? 'عنوان القالب العام' : 'Global prompt title'}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2"
                      />
                      <select
                        value={newPromptCategory}
                        onChange={(e) => setNewPromptCategory(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2"
                      >
                        <option value="general">{isAr ? 'عام' : 'General'}</option>
                        <option value="coding">{isAr ? 'برمجة' : 'Coding'}</option>
                        <option value="productivity">{isAr ? 'إنتاجية' : 'Productivity'}</option>
                        <option value="study">{isAr ? 'تعليم وبحث' : 'Study & Research'}</option>
                      </select>
                      <select
                        value={newPromptLang}
                        onChange={(e) => setNewPromptLang(e.target.value === 'en' ? 'en' : 'ar')}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2"
                      >
                        <option value="ar">العربية</option>
                        <option value="en">English</option>
                      </select>
                      <textarea
                        rows={2}
                        required
                        value={newPromptContent}
                        onChange={(e) => setNewPromptContent(e.target.value)}
                        placeholder={isAr ? 'نص الأمر الجاهز للمستخدمين...' : 'Prompt template instruction...'}
                        className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-3 py-2 resize-none"
                      />
                      <button
                        type="submit"
                        disabled={savingId === 'global-prompt-create'}
                        className="min-h-[40px] rounded-lg bg-[#1677FF] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isAr ? 'إضافة للمكتبة العامة' : 'Publish Global Prompt'}</span>
                      </button>
                    </form>

                    <div className="space-y-2">
                      {globalPrompts.map((gp) => (
                        <div
                          key={gp.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold truncate">
                              {gp.title}{' '}
                              <span className="text-[11px] font-normal text-slate-500">
                                ({gp.category} · {gp.language.toUpperCase()})
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {gp.content}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={savingId === `global-prompt-del-${gp.id}`}
                            onClick={() => handleDeleteGlobalPrompt(gp.id)}
                            aria-label={isAr ? 'حذف القالب' : 'Delete prompt'}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'users' && (
                <div className="space-y-3">
                  {data.users.map((u) => {
                    const draft = userDrafts[u.uid] || {};
                    const dailyLimit = draft.dailyQuotaLimit ?? u.dailyQuotaLimit;
                    const monthlyLimit = draft.monthlyQuotaLimit ?? u.monthlyQuotaLimit;
                    const isSuspended = draft.isSuspended ?? u.isSuspended;
                    const role = draft.role ?? u.role;

                    return (
                      <div
                        key={u.uid}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-extrabold truncate">
                              {u.displayName || u.email}
                            </p>
                            {role === 'admin' && (
                              <span className="text-[10px] font-bold text-[#00E6C7]">· Admin</span>
                            )}
                            {isSuspended && (
                              <span className="text-[10px] font-bold text-red-500">
                                · {isAr ? 'معلق' : 'Suspended'}
                              </span>
                            )}
                          </div>
                          <p dir="ltr" className="text-xs text-slate-500 dark:text-slate-400 text-start">
                            {u.email}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                            {isAr ? 'اليوم:' : 'Today:'} {u.usageToday}/{u.dailyQuotaLimit} ·{' '}
                            {isAr ? 'الشهر:' : 'Month:'} {u.usageMonth}/{u.monthlyQuotaLimit} ·{' '}
                            {isAr ? 'المحادثات:' : 'Chats:'} {u.conversationsCount}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                          <label className="space-y-0.5">
                            <span className="block text-[10px] text-slate-500">
                              {isAr ? 'يومي' : 'Daily'}
                            </span>
                            <input
                              type="number"
                              min={1}
                              dir="ltr"
                              value={dailyLimit}
                              onChange={(e) =>
                                setUserDrafts((prev) => ({
                                  ...prev,
                                  [u.uid]: {
                                    ...prev[u.uid],
                                    dailyQuotaLimit: Number(e.target.value),
                                  },
                                }))
                              }
                              className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2 py-1.5 font-mono-tabular"
                            />
                          </label>

                          <label className="space-y-0.5">
                            <span className="block text-[10px] text-slate-500">
                              {isAr ? 'شهري' : 'Monthly'}
                            </span>
                            <input
                              type="number"
                              min={1}
                              dir="ltr"
                              value={monthlyLimit}
                              onChange={(e) =>
                                setUserDrafts((prev) => ({
                                  ...prev,
                                  [u.uid]: {
                                    ...prev[u.uid],
                                    monthlyQuotaLimit: Number(e.target.value),
                                  },
                                }))
                              }
                              className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2 py-1.5 font-mono-tabular"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() =>
                              setUserDrafts((prev) => ({
                                ...prev,
                                [u.uid]: { ...prev[u.uid], isSuspended: !isSuspended },
                              }))
                            }
                            className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer mt-3 ${
                              isSuspended
                                ? 'border-emerald-500/40 text-emerald-500'
                                : 'border-red-500/40 text-red-500'
                            }`}
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>
                              {isSuspended
                                ? isAr
                                  ? 'إلغاء التعليق'
                                  : 'Unsuspend'
                                : isAr
                                  ? 'تعليق'
                                  : 'Suspend'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={savingId === `user-${u.uid}`}
                            onClick={() => handleSaveUser(u)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#1677FF] text-white font-bold inline-flex items-center gap-1 cursor-pointer mt-3"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{isAr ? 'حفظ' : 'Save'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'logs' && (
                <div className="space-y-5" data-testid="admin-logs-panel">
                  {/* Admin Audit Logs */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-5 space-y-3">
                    <h2 className="text-sm font-extrabold flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#00E6C7]" />
                      <span>{isAr ? 'سجل التدقيق الإداري (Audit Logs)' : 'Admin Audit Trail'}</span>
                    </h2>
                    {auditLogs.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                        {isAr ? 'لا توجد إجراءات إدارية مسجلة بعد.' : 'No admin audit actions recorded yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {auditLogs.map((log) => (
                          <div
                            key={log.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
                              <span dir="ltr" className="font-bold text-[#1677FF] dark:text-[#00D5FF]">
                                {log.action} · {log.targetType}
                                {log.targetId ? ` (${log.targetId})` : ''}
                              </span>
                              <span dir="ltr" className="text-[11px] text-slate-500">
                                {new Date(log.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p dir="ltr" className="text-[11px] text-slate-600 dark:text-slate-300 text-start">
                              {log.actorEmail || log.actorUid || 'system'}
                              {log.details ? ` — ${JSON.stringify(log.details)}` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* API Error Telemetry */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101A30] p-5 space-y-3">
                    <h2 className="text-sm font-extrabold">
                      {isAr ? 'سجل الأخطاء والمراقبة الفنية' : 'Recent API Error Telemetry'}
                    </h2>
                    {data.recentErrors.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                        {isAr ? 'لا توجد أخطاء مسجلة حديثاً.' : 'No recent API errors recorded.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {data.recentErrors.map((errRow) => (
                          <div
                            key={errRow.id}
                            className="p-3 rounded-xl border border-red-500/20 bg-red-500/5 text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
                              <span dir="ltr" className="font-bold text-red-500">
                                HTTP {errRow.statusCode} · {errRow.modelId} ({errRow.provider})
                              </span>
                              <span dir="ltr" className="text-[11px] text-slate-500">
                                {new Date(errRow.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p dir="ltr" className="text-[11px] text-slate-600 dark:text-slate-300 text-start">
                              {errRow.endpoint} — {errRow.errorMessage || 'Error'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )
        )}
      </div>
    </div>
  );
};
