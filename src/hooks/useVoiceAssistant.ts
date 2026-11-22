import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceName, VoiceProvider } from '../types/studio';

export type LiveVoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

interface UseVoiceAssistantOptions {
  voiceProvider: VoiceProvider;
  defaultVoice: VoiceName;
  elevenLabsVoiceId: string;
  onDictationResult: (text: string) => void;
  onLiveVoiceTurn: (spokenText: string) => Promise<string | null>;
}

export function useVoiceAssistant({
  voiceProvider,
  defaultVoice,
  elevenLabsVoiceId,
  onDictationResult,
  onLiveVoiceTurn,
}: UseVoiceAssistantOptions) {
  const [isDictating, setIsDictating] = useState(false);
  const [liveState, setLiveState] = useState<LiveVoiceState>('idle');
  const [isLiveMuted, setIsLiveMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const liveActiveRef = useRef(false);
  const isMutedRef = useRef(false);
  isMutedRef.current = isLiveMuted;

  const stopMediaCapture = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopAudioPlayback = useCallback(() => {
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      activeAudioRef.current = null;
    }
    setSpeakingMessageId(null);
  }, []);

  useEffect(() => {
    return () => {
      liveActiveRef.current = false;
      stopMediaCapture();
      stopAudioPlayback();
    };
  }, [stopMediaCapture, stopAudioPlayback]);

  const speakText = useCallback(
    async (text: string, messageId?: string): Promise<void> => {
      const trimmed = text.trim();
      if (!trimmed || isMutedRef.current) return;
      stopAudioPlayback();

      const cleanForSpeech = trimmed
        .replace(/```[\s\S]*?```/g, ' تم عرض الكود البرمجي على الشاشة. ')
        .replace(/[*_`>#]/g, ' ')
        .slice(0, 750);

      if (messageId) setSpeakingMessageId(messageId);

      const endpoint = voiceProvider === 'elevenlabs' ? '/api/elevenlabs/tts' : '/api/tts';
      const body =
        voiceProvider === 'elevenlabs'
          ? { text: cleanForSpeech, voiceId: elevenLabsVoiceId }
          : { text: cleanForSpeech, voiceName: defaultVoice };

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || 'تعذر توليد الصوت.');
        }

        const audio = new Audio(
          `data:${data.mimeType || (voiceProvider === 'elevenlabs' ? 'audio/mpeg' : 'audio/wav')};base64,${data.audioBase64}`
        );
        activeAudioRef.current = audio;

        await new Promise<void>((resolve) => {
          audio.onended = () => resolve();
          audio.onerror = () => resolve();
          audio.play().catch(() => resolve());
        });
      } finally {
        if (messageId) setSpeakingMessageId(null);
      }
    },
    [voiceProvider, elevenLabsVoiceId, defaultVoice, stopAudioPlayback]
  );

  const transcribeAudioBlob = useCallback(async (blob: Blob): Promise<string> => {
    const audioBase64 = await blobToBase64(blob);
    const res = await fetch('/api/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType: blob.type || 'audio/webm',
      }),
    });
    const data = (await res.json()) as { text?: string; error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'تعذر تحويل الصوت إلى نص.');
    }
    return (data.text || '').trim();
  }, []);

  const toggleDictation = useCallback(async () => {
    setVoiceError(null);
    if (isDictating) {
      setIsDictating(false);
      if (recognitionRef.current) {
        stopMediaCapture();
      } else if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    const RecognitionCtor = getSpeechRecognitionCtor();
    if (RecognitionCtor) {
      try {
        const rec = new RecognitionCtor();
        rec.lang = 'ar-EG';
        rec.continuous = false;
        rec.interimResults = true;
        let finalBuffer = '';

        rec.onresult = (ev) => {
          let interim = '';
          for (let i = 0; i < ev.results.length; i++) {
            const item = ev.results[i];
            if (item.isFinal) {
              finalBuffer += `${item[0].transcript} `;
            } else {
              interim += item[0].transcript;
            }
          }
          if (finalBuffer.trim()) {
            onDictationResult(finalBuffer.trim());
            finalBuffer = '';
          } else if (interim.trim()) {
            setLiveTranscript(interim.trim());
          }
        };
        rec.onerror = () => {
          setIsDictating(false);
          setVoiceError('تعذر الوصول للميكروفون أو تم إلغاء الإذن.');
          stopMediaCapture();
        };
        rec.onend = () => {
          setIsDictating(false);
          setLiveTranscript('');
          recognitionRef.current = null;
        };
        recognitionRef.current = rec;
        setIsDictating(true);
        rec.start();
        return;
      } catch {
        // fall back to MediaRecorder + /api/transcribe below
      }
    }

    // Fallback: record audio clip and transcribe with /api/transcribe
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setVoiceError('المتصفح لا يدعم تسجيل الصوت من الميكروفون.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        stopMediaCapture();
        setIsDictating(false);
        if (blob.size > 0) {
          try {
            const text = await transcribeAudioBlob(blob);
            if (text) onDictationResult(text);
          } catch (err) {
            setVoiceError(err instanceof Error ? err.message : 'فشل تحويل الصوت إلى نص.');
          }
        }
      };
      mediaRecorderRef.current = recorder;
      setIsDictating(true);
      recorder.start();
    } catch {
      setIsDictating(false);
      setVoiceError('يرجى السماح بالوصول إلى الميكروفون لاستخدام الإملاء الصوتي.');
    }
  }, [isDictating, onDictationResult, stopMediaCapture, transcribeAudioBlob]);

  const startLiveListeningCycle = useCallback(async () => {
    if (!liveActiveRef.current) return;
    setVoiceError(null);
    setLiveState('listening');
    setLiveTranscript('');

    const RecognitionCtor = getSpeechRecognitionCtor();
    if (RecognitionCtor) {
      try {
        const rec = new RecognitionCtor();
        rec.lang = 'ar-EG';
        rec.continuous = false;
        rec.interimResults = true;
        let captured = '';

        rec.onresult = (ev) => {
          let interim = '';
          for (let i = 0; i < ev.results.length; i++) {
            const r = ev.results[i];
            if (r.isFinal) captured += `${r[0].transcript} `;
            else interim += r[0].transcript;
          }
          setLiveTranscript((captured + interim).trim());
        };
        rec.onerror = () => {
          if (liveActiveRef.current) {
            liveActiveRef.current = false;
            setLiveState('idle');
            setVoiceError('تعذر متابعة الاستماع من الميكروفون.');
          }
        };
        rec.onend = async () => {
          recognitionRef.current = null;
          if (!liveActiveRef.current) return;
          const finalText = captured.trim();
          if (!finalText) {
            startLiveListeningCycle();
            return;
          }
          setLiveState('thinking');
          try {
            const replyText = await onLiveVoiceTurn(finalText);
            if (!liveActiveRef.current) return;
            if (replyText && !isMutedRef.current) {
              setLiveState('speaking');
              await speakText(replyText);
            }
          } catch (err) {
            setVoiceError(err instanceof Error ? err.message : 'تعذر معالجة الرد الصوتي.');
          } finally {
            if (liveActiveRef.current) {
              startLiveListeningCycle();
            } else {
              setLiveState('idle');
            }
          }
        };

        recognitionRef.current = rec;
        rec.start();
        return;
      } catch {
        // fallback below
      }
    }

    // Fallback recording cycle (user clicks "إرسال الصوت" / interrupt)
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        liveActiveRef.current = false;
        setLiveState('idle');
        setVoiceError('المتصفح لا يدعم التحدث الصوتي المباشر.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        stopMediaCapture();
        if (!liveActiveRef.current) {
          setLiveState('idle');
          return;
        }
        if (blob.size === 0) {
          setLiveState('idle');
          return;
        }
        setLiveState('thinking');
        try {
          const text = await transcribeAudioBlob(blob);
          if (!text || !liveActiveRef.current) {
            if (liveActiveRef.current) startLiveListeningCycle();
            return;
          }
          setLiveTranscript(text);
          const replyText = await onLiveVoiceTurn(text);
          if (!liveActiveRef.current) return;
          if (replyText && !isMutedRef.current) {
            setLiveState('speaking');
            await speakText(replyText);
          }
        } catch (err) {
          setVoiceError(err instanceof Error ? err.message : 'تعذر معالجة الصوت المباشر.');
        } finally {
          if (liveActiveRef.current) {
            startLiveListeningCycle();
          } else {
            setLiveState('idle');
          }
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
    } catch {
      liveActiveRef.current = false;
      setLiveState('idle');
      setVoiceError('يرجى السماح بالوصول إلى الميكروفون لتفعيل المحادثة الصوتية المباشرة.');
    }
  }, [onLiveVoiceTurn, speakText, stopMediaCapture, transcribeAudioBlob]);

  const startLiveVoice = useCallback(() => {
    stopMediaCapture();
    stopAudioPlayback();
    setIsDictating(false);
    liveActiveRef.current = true;
    startLiveListeningCycle();
  }, [startLiveListeningCycle, stopAudioPlayback, stopMediaCapture]);

  const stopLiveVoice = useCallback(() => {
    liveActiveRef.current = false;
    stopMediaCapture();
    stopAudioPlayback();
    setLiveState('idle');
    setLiveTranscript('');
  }, [stopAudioPlayback, stopMediaCapture]);

  const interruptAndReplyNow = useCallback(() => {
    if (!liveActiveRef.current) return;
    if (liveState === 'speaking') {
      stopAudioPlayback();
      startLiveListeningCycle();
      return;
    }
    if (liveState === 'listening') {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      } else if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    }
  }, [liveState, startLiveListeningCycle, stopAudioPlayback]);

  return {
    isDictating,
    liveState,
    isLiveMuted,
    liveTranscript,
    voiceError,
    speakingMessageId,
    setVoiceError,
    toggleDictation,
    startLiveVoice,
    stopLiveVoice,
    interruptAndReplyNow,
    toggleLiveMute: () => setIsLiveMuted((m) => !m),
    speakMessage: async (messageId: string, text: string) => {
      if (speakingMessageId === messageId) {
        stopAudioPlayback();
        return;
      }
      try {
        await speakText(text, messageId);
      } catch (err) {
        setVoiceError(err instanceof Error ? err.message : 'تعذر تشغيل الرد الصوتي.');
      }
    },
  };
}
