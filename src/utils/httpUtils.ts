export function parseJsonResponseText<T extends Record<string, unknown>>(
  rawText: string,
  status: number
): T {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      error:
        status >= 500
          ? 'انتهت مهلة الخادم أو تعذر إكمال الطلب. يرجى إعادة المحاولة.'
          : undefined,
    } as unknown as T;
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    if (trimmed.startsWith('<')) {
      if (status === 504 || status === 502 || status === 408) {
        throw new Error(
          'انتهت مهلة استجابة الخادم أثناء المعالجة. يرجى إعادة المحاولة أو تقليل حجم الطلب.'
        );
      }
      if (status === 413) {
        throw new Error('حجم البيانات المرسلة كبير جداً. استخدم صورة أصغر حجماً ثم أعد المحاولة.');
      }
      throw new Error(
        `استجاب الخادم بصفحة غير متوقعة (HTTP ${status}). يرجى إعادة المحاولة بعد لحظات.`
      );
    }
    throw new Error(`تعذر قراءة استجابة الخادم (HTTP ${status}).`);
  }
}

export async function safeParseJsonResponse<T extends Record<string, unknown>>(
  res: Response
): Promise<T> {
  const rawText = await res.text();
  return parseJsonResponseText<T>(rawText, res.status);
}
