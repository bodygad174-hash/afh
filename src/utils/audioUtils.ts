export function normalizeAudioMimeType(rawMime?: string): string {
  const base = (rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (!base || !base.startsWith('audio/')) {
    return 'audio/webm';
  }
  return base;
}

export function pickSupportedAudioRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((mime) => {
    try {
      return MediaRecorder.isTypeSupported(mime);
    } catch {
      return false;
    }
  });
}

export function formatMicrophoneError(err: unknown): string {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  const combined = `${name} ${msg}`.toLowerCase();

  if (
    combined.includes('notallowederror') ||
    combined.includes('permissiondeniederror') ||
    combined.includes('permission denied') ||
    combined.includes('not-allowed')
  ) {
    return 'تم حظر الوصول إلى الميكروفون. يرجى الضغط على أيقونة القفل/الإعدادات بجانب رابط المتصفح والسماح بالميكروفون لهذا الموقع ثم المحاولة مجدداً.';
  }
  if (combined.includes('notfounderror') || combined.includes('devicesnotfounderror')) {
    return 'لم يتم العثور على ميكروفون متصل بالجهاز. تأكد من توصيل الميكروفون أو تفعيله في إعدادات النظام.';
  }
  if (combined.includes('notreadableerror') || combined.includes('trackstarterror')) {
    return 'الميكروفون قيد الاستخدام حالياً من تطبيق أو تبويب آخر. أغلقه وحاول مجدداً.';
  }
  if (combined.includes('securityerror') || combined.includes('insecure')) {
    return 'الوصول إلى الميكروفون يتطلب اتصالاً آمناً (HTTPS) أو إذناً مفعّلاً في المتصفح.';
  }
  return msg && msg !== '[object Object]'
    ? msg
    : 'تعذر تشغيل الميكروفون. تأكد من السماح بإذن الميكروفون في المتصفح.';
}

export function computeRmsLevel(timeDomainBytes: Uint8Array): number {
  if (timeDomainBytes.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < timeDomainBytes.length; i++) {
    const centered = (timeDomainBytes[i] - 128) / 128;
    sumSq += centered * centered;
  }
  return Math.sqrt(sumSq / timeDomainBytes.length);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة التسجيل الصوتي.'));
    reader.readAsDataURL(blob);
  });
}

export async function computeAudioBlobDurationSec(blob: Blob): Promise<number | undefined> {
  if (typeof Audio === 'undefined' || typeof URL === 'undefined') return undefined;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    const cleanup = () => {
      URL.revokeObjectURL(url);
    };
    audio.onloadedmetadata = () => {
      const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : undefined;
      cleanup();
      resolve(d);
    };
    audio.onerror = () => {
      cleanup();
      resolve(undefined);
    };
  });
}
