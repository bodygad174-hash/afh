import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  Shield,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type UILanguage } from '../i18n/translations';
import type { AccountUsageSummary } from '../types/studio';
import { AFHLogo } from './AFHLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: UILanguage;
  user: User | null;
  accountSummary: AccountUsageSummary | null;
  isSigningIn: boolean;
  authError: string | null;
  onClearAuthError: () => void;
  onSignInWithGoogle: () => Promise<User | null>;
  onSignInWithEmail: (email: string, password: string) => Promise<User | null>;
  onRegisterWithEmail: (name: string, email: string, password: string) => Promise<User | null>;
  onSendPasswordReset: (email: string) => Promise<boolean>;
  onUpdateDisplayName?: (displayName: string) => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onDeleteAccount: () => Promise<boolean>;
  onOpenAdminDashboard?: () => void;
}

type AuthTab = 'login' | 'register' | 'reset';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  accountSummary,
  isSigningIn,
  authError,
  onClearAuthError,
  onSignInWithGoogle,
  onSignInWithEmail,
  onRegisterWithEmail,
  onSendPasswordReset,
  onUpdateDisplayName,
  onSignOut,
  onDeleteAccount,
  onOpenAdminDashboard,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  if (!isOpen) return null;

  const effectiveDisplayName =
    accountSummary?.displayName || user?.displayName || '';

  const copy = TRANSLATIONS[language];
  const isAr = language === 'ar';

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setResetSent(false);
    onClearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearAuthError();
    if (tab === 'login') {
      const signed = await onSignInWithEmail(email, password);
      if (signed) onClose();
    } else if (tab === 'register') {
      const created = await onRegisterWithEmail(name, email, password);
      if (created) onClose();
    } else {
      const ok = await onSendPasswordReset(email);
      if (ok) setResetSent(true);
    }
  };

  const dailyPct = accountSummary?.dailyLimit
    ? Math.min(100, Math.round((accountSummary.dailyUsed / accountSummary.dailyLimit) * 100))
    : 0;
  const monthlyPct = accountSummary?.monthlyLimit
    ? Math.min(100, Math.round((accountSummary.monthlyUsed / accountSummary.monthlyLimit) * 100))
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      data-testid="auth-modal"
      className="fixed inset-0 z-50 bg-[#080D19]/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#101A30] text-[#080D19] dark:text-[#F5F8FF] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#080D19]">
          <AFHLogo variant="horizontal" size="sm" subtitle={copy.slogan} />
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#1677FF] dark:text-slate-400 dark:hover:text-[#00D5FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {user ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'AFH AI'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#1677FF] text-white font-bold text-lg flex items-center justify-center">
                    {(user.displayName || user.email || 'A').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  {isEditingName ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!onUpdateDisplayName) return;
                        const ok = await onUpdateDisplayName(editedName);
                        if (ok) {
                          setIsEditingName(false);
                          setProfileSaved(true);
                        }
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        aria-label={isAr ? 'تعديل الاسم الشخصي' : 'Edit display name'}
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] px-2.5 py-1 text-xs focus:border-[#00D5FF] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSigningIn}
                        aria-label={isAr ? 'حفظ الاسم' : 'Save name'}
                        className="p-1.5 rounded-lg bg-[#1677FF] text-white hover:bg-[#1677FF]/90 cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingName(false)}
                        aria-label={isAr ? 'إلغاء' : 'Cancel'}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h2 id="auth-modal-title" className="text-sm font-extrabold truncate">
                        {effectiveDisplayName || (isAr ? 'عضو AFH AI' : 'AFH AI Member')}
                      </h2>
                      {onUpdateDisplayName && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditedName(effectiveDisplayName);
                            setProfileSaved(false);
                            onClearAuthError();
                            setIsEditingName(true);
                          }}
                          aria-label={isAr ? 'تعديل الاسم' : 'Edit name'}
                          className="p-1 rounded-md text-slate-400 hover:text-[#1677FF] dark:hover:text-[#00D5FF] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                      {accountSummary?.isAdmin && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00E6C7]">
                          <Shield className="w-3 h-3" />
                          <span>Admin</span>
                        </span>
                      )}
                    </div>
                  )}
                  <p dir="ltr" className="text-xs text-slate-500 dark:text-slate-400 truncate text-start">
                    {user.email}
                  </p>
                  {profileSaved && !isEditingName && (
                    <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {isAr ? 'تم تحديث الاسم بنجاح.' : 'Profile name updated.'}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19]/70 p-3.5 space-y-3">
                <p className="text-xs font-bold text-[#1677FF] dark:text-[#00D5FF]">
                  {copy.auth.accountOverview}
                </p>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">
                      {isAr ? 'الاستخدام اليومي' : 'Daily Requests'}
                    </span>
                    <span dir="ltr" className="font-mono-tabular font-bold">
                      {accountSummary?.dailyUsed ?? 0} / {accountSummary?.dailyLimit ?? 250}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1677FF] transition-all"
                      style={{ width: `${dailyPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-slate-300">
                      {isAr ? 'الاستخدام الشهري' : 'Monthly Requests'}
                    </span>
                    <span dir="ltr" className="font-mono-tabular font-bold">
                      {accountSummary?.monthlyUsed ?? 0} / {accountSummary?.monthlyLimit ?? 5000}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#00E6C7] transition-all"
                      style={{ width: `${monthlyPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="flex flex-col gap-2">
                {accountSummary?.isAdmin && onOpenAdminDashboard && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminDashboard();
                    }}
                    className="w-full min-h-[40px] rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-[#00E6C7]" />
                    <span>{copy.nav.admin}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    onClose();
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{copy.auth.signOut}</span>
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="w-full py-2 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    {copy.auth.deleteAccount}
                  </button>
                ) : (
                  <div className="p-3 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 space-y-2">
                    <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                      {isAr
                        ? 'سيتم حذف حسابك ومحادثاتك نهائياً. هل أنت متأكد؟'
                        : 'This permanently deletes your account and saved cloud history. Continue?'}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={async () => {
                          const ok = await onDeleteAccount();
                          if (ok) onClose();
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تأكيد الحذف' : 'Confirm Delete'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800">
                {(
                  [
                    { id: 'login', label: copy.auth.signIn },
                    { id: 'register', label: copy.auth.signUp },
                    { id: 'reset', label: isAr ? 'استعادة' : 'Reset' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      tab === item.id
                        ? 'bg-white dark:bg-[#101A30] text-[#1677FF] dark:text-[#00D5FF] shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#080D19] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <h2 id="auth-modal-title" className="sr-only">
                {copy.auth.signIn}
              </h2>

              <button
                type="button"
                disabled={isSigningIn}
                onClick={async () => {
                  const signed = await onSignInWithGoogle();
                  if (signed) onClose();
                }}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080D19] hover:border-[#00D5FF] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00D5FF]" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-[#1677FF] text-white text-[10px] font-extrabold flex items-center justify-center">
                    G
                  </span>
                )}
                <span>{copy.auth.googleCta}</span>
              </button>

              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                <span>{isAr ? 'أو بالبريد الإلكتروني' : 'or with email'}</span>
                <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {resetSent && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{copy.auth.resetSent}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                {tab === 'register' && (
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {copy.auth.nameLabel}
                    </span>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={isAr ? 'الاسم الكامل' : 'Full Name'}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] ps-9 pe-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                      />
                    </div>
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {copy.auth.emailLabel}
                  </span>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] ps-9 pe-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                    />
                  </div>
                </label>

                {tab !== 'reset' && (
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {copy.auth.passwordLabel}
                    </span>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080D19] ps-9 pe-3 py-2 text-xs focus:border-[#00D5FF] focus:outline-none"
                      />
                    </div>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="w-full min-h-[42px] rounded-xl bg-[#1677FF] hover:bg-[#1677FF]/90 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSigningIn && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {tab === 'login'
                      ? copy.auth.signIn
                      : tab === 'register'
                        ? copy.auth.signUp
                        : copy.auth.sendReset}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
