export interface FormattedUpstreamError {
  status: number;
  error: string;
  code?: string;
}

export function formatUpstreamError(
  err: unknown,
  fallbackMessage: string
): FormattedUpstreamError {
  const raw = err instanceof Error ? err.message : String(err || fallbackMessage);
  if (/PROVIDER_UNCONFIGURED|API_KEY is not configured/i.test(raw)) {
    return {
      status: 503,
      code: 'PROVIDER_UNCONFIGURED',
      error:
        'مفتاح التشغيل غير مضاف على الخادم بعد. أضف مفتاح المزود في Settings > Secrets لتفعيل هذه الخدمة.',
    };
  }
  if (/free_tier.*limit:\s*0|limit:\s*0.*free_tier/is.test(raw)) {
    return {
      status: 403,
      code: 'PAID_KEY_REQUIRED',
      error:
        'هذه الميزة غير متاحة على الباقة المجانية (الحد المتاح = 0). يتطلب تشغيلها مفتاح API مفعّل عليه الفوترة أو يمكنك إبقاء الميزة متوقفة ضمن الميزانية المجانية.',
    };
  }
  if (/403|401|PERMISSION_DENIED|API_KEY_INVALID|invalid x-api-key|Incorrect API key|billing/i.test(raw)) {
    return {
      status: 403,
      code: 'AUTH_OR_BILLING_ERROR',
      error:
        'تعذر التحقق من صلاحية مفتاح التشغيل على الخادم. يرجى مراجعة إعدادات المزود في لوحة الإدارة أو الأسرار.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      error: 'تم استنفاد حصة الطلبات المؤقتة. انتظر لحظات ثم أعد المحاولة.',
    };
  }
  if (/\b503\b|\b502\b|UNAVAILABLE|high demand|overloaded|try again later|DEADLINE_EXCEEDED|مهلة استجابة المزوّد/i.test(raw)) {
    return {
      status: 503,
      code: 'UPSTREAM_BUSY',
      error:
        'النموذج يواجه ضغطاً مرتفعاً مؤقتاً حالياً. أعد المحاولة بعد لحظات أو جرّب نموذج AFH آخر.',
    };
  }
  return { status: 500, error: raw || fallbackMessage };
}

export function isTransientUpstreamError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b(503|502|500)\b|UNAVAILABLE|DEADLINE_EXCEEDED|high demand|overloaded|try again later|fetch failed/i.test(
    msg
  );
}
