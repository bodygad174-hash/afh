export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function decodeAudioBase64(
  ctx: AudioContext,
  base64: string
): Promise<AudioBuffer> {
  const buf = base64ToArrayBuffer(base64);
  const copy = buf.slice(0);
  return ctx.decodeAudioData(copy);
}

/**
 * Measures decoded audio duration (WAV or MP3) using AudioContext.
 */
export async function measureAudioDurationSec(base64: string): Promise<number> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const decoded = await decodeAudioBase64(ctx, base64);
      return decoded.duration;
    } finally {
      await ctx.close();
    }
  } catch {
    const bytes = Math.floor((base64.length * 3) / 4);
    return Math.max(2.0, bytes / 16000);
  }
}

export function formatTimecode(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
}
