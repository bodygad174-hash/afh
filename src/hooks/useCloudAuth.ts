import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';

export interface CloudAuthState {
  user: User | null;
  isAuthLoading: boolean;
  isSigningIn: boolean;
  authError: string | null;
  getIdToken: () => Promise<string | null>;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

export function useCloudAuth(): CloudAuthState {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const syncUserProfile = useCallback(async (firebaseUser: User) => {
    try {
      const token = await firebaseUser.getIdToken();
      tokenRef.current = token;
      await fetch('/api/auth/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      // Non-fatal background profile sync; explicit API calls will report errors if needed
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
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('تم إغلاق نافذة تسجيل الدخول قبل إكمال العملية.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('حظر المتصفح نافذة تسجيل الدخول. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب Google.'
        );
      }
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, [syncUserProfile]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    tokenRef.current = null;
    await signOut(auth);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return {
    user,
    isAuthLoading,
    isSigningIn,
    authError,
    getIdToken,
    signInWithGoogle,
    signOutUser,
    clearAuthError,
  };
}
