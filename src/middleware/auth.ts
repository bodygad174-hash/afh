import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getUserAccountByUid } from '../db/platform.ts';
import { isAdminEmail } from '../utils/modelRegistry.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً.' });
  }

  const token = authHeader.split('Bearer ')[1];
  if (!token) {
    return res.status(401).json({ error: 'رمز التحقق غير موجود.' });
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'انتهت جلسة الدخول، يرجى إعادة تسجيل الدخول.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split('Bearer ')[1];
    if (token) {
      try {
        req.user = await adminAuth.verifyIdToken(token);
      } catch {
        // Proceed anonymously if optional token is stale/invalid
      }
    }
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user?.uid) {
    return res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً.' });
  }

  try {
    const dbUser = await getUserAccountByUid(req.user.uid);
    if (dbUser?.isSuspended) {
      return res.status(403).json({ error: 'تم تعليق هذا الحساب من الإدارة.' });
    }
    const allowedByEmail =
      isAdminEmail(req.user.email) && req.user.email_verified === true;
    const allowedByRole = dbUser?.role === 'admin';

    if (!allowedByEmail && !allowedByRole) {
      return res.status(403).json({ error: 'صلاحيات الإدارة مطلوبة للوصول إلى هذا المسار.' });
    }
    next();
  } catch (err) {
    console.error('Error verifying admin privileges:', err);
    return res.status(500).json({ error: 'تعذر التحقق من صلاحيات الإدارة.' });
  }
};
