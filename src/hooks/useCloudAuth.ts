import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { AccountUsageSummary } from '../types/studio';
import { safeParseJsonResponse } from '../utils/httpUtils';

export interface CloudAuthState {
  user: User | null;
  accountSummary: AccountUsageSummary | null;
  isAuthLoading: boolean;
  isSigningIn: boolean;
  authError: string | null;
  getIdToken: () => Promise<string | null>;
  refreshAccountSummary: () => Promise<AccountUsageSummary | null>;
  signInWithGoogle: () => Promise<User | null>;
  signInWithEmail: (email: string, password: string) => Promise<User | null>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<User | null>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  updateUserDisplayName: (displayName: string) => Promise<boolean>;
  deleteUserAccount: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

function mapFirebaseAuthError(err: unknown, fallback: string): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إكمال العملية.';
    case 'auth/popup-blocked':
      return 'حظر المتصفح نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة وحاول مجدداً.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول أو استعادة كلمة المرور.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة جداً (يجب أن تكون 6 أحرف على الأقل).';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صالحة.';
    case 'auth/operation-not-allowed':
      return 'طريقة الدخول هذه غير مفعّلة في إعدادات مشروع المصادقة حالياً. يمكنك المتابعة عبر Google.';
    case 'auth/requires-recent-login':
      return 'لحماية حسابك، يرجى إعادة تسجيل الدخول ثم إعادة محاولة الحذف.';
    case 'auth/too-many-requests':
      return 'تم إرسال محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.';
    default:
      return err instanceof Error ? err.message : fallback;
  }
}

export function useCloudAuth(): CloudAuthState {
  const [user, setUser] = useState<User | null>(null);
  const [accountSummary, setAccountSummary] = useState<AccountUsageSummary | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const syncUserProfile = useCallback(
    async (firebaseUser: User): Promise<AccountUsageSummary | null> => {
      try {
        const token = await firebaseUser.getIdToken();
        tokenRef.current = token;
        const res = await fetch('/api/auth/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) return null;
        const data = await safeParseJsonResponse<{ summary?: AccountUsageSummary }>(res);
        if (data.summary) {
          setAccountSummary(data.summary);
          return data.summary;
        }
        return null;
      } catch {
        return null;
      }
    },
    []
  );

  const refreshAccountSummary = useCallback(async (): Promise<AccountUsageSummary | null> => {
    const current = auth.currentUser;
    if (!current) {
      setAccountSummary(null);
      return null;
    }
    try {
      const token = await current.getIdToken();
      tokenRef.current = token;
      const res = await fetch('/api/account/summary', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const data = await safeParseJsonResponse<{ summary?: AccountUsageSummary }>(res);
      if (data.summary) {
        setAccountSummary(data.summary);
        return data.summary;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setIsAuthLoading(false);
      if (nextUser) {
        await syncUserProfile(nextUser);
      } else {
        tokenRef.current = null;
        setAccountSummary(null);
      }
    });
    return () => unsubscribe();
  }, [syncUserProfile]);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    const current = auth.currentUser;
    if (!current) {
      tokenRef.current = null;
      return null;
    }
    const freshToken = await current.getIdToken();
    tokenRef.current = freshToken;
    return freshToken;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      await syncUserProfile(credential.user);
      return credential.user;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'تعذر تسجيل الدخول بحساب Google.'));
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, [syncUserProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      setIsSigningIn(true);
      setAuthError(null);
      try {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        await syncUserProfile(credential.user);
        return credential.user;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err, 'تعذر تسجيل الدخول بالبريد الإلكتروني.'));
        return null;
      } finally {
        setIsSigningIn(false);
      }
    },
    [syncUserProfile]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<User | null> => {
      setIsSigningIn(true);
      setAuthError(null);
      try {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(credential.user, { displayName: name.trim() });
        }
        await syncUserProfile(credential.user);
        return credential.user;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err, 'تعذر إنشاء الحساب الجديد.'));
        return null;
      } finally {
        setIsSigningIn(false);
      }
    },
    [syncUserProfile]
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'تعذر إرسال رابط إعادة تعيين كلمة المرور.'));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const updateUserDisplayName = useCallback(async (displayName: string): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      setAuthError('يجب أن يكون الاسم حرفين على الأقل.');
      return false;
    }
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await updateProfile(current, { displayName: trimmed });
      const token = await current.getIdToken();
      tokenRef.current = token;
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ displayName: trimmed }),
      });
      if (!res.ok) {
        const errData = await safeParseJsonResponse<{ error?: string }>(res).catch(() => ({ error: undefined }));
        throw new Error(errData.error || 'تعذر تحديث الاسم الشخصي.');
      }
      const data = await safeParseJsonResponse<{ summary?: AccountUsageSummary }>(res);
      if (data.summary) {
        setAccountSummary(data.summary);
      }
      setUser(auth.currentUser);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'تعذر تحديث الاسم الشخصي.'));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const deleteUserAccount = useCallback(async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const token = await current.getIdToken();
      await fetch('/api/account', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      await deleteUser(current);
      setAccountSummary(null);
      tokenRef.current = null;
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'تعذر حذف الحساب نهائياً.'));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    tokenRef.current = null;
    setAccountSummary(null);
    await signOut(auth);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return {
    user,
    accountSummary,
    isAuthLoading,
    isSigningIn,
    authError,
    getIdToken,
    refreshAccountSummary,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    updateUserDisplayName,
    deleteUserAccount,
    signOutUser,
    clearAuthError,
  };
}
