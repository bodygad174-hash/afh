import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceName, VoiceProvider } from '../types/studio';
import {
  blobToBase64,
  computeRmsLevel,
  formatMicrophoneError,
  normalizeAudioMimeType,
  pickSupportedAudioRecorderMime,
} from '../utils/audioUtils';
import { safeParseJsonResponse } from '../utils/httpUtils';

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
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [liveState, setLiveState] = useState<LiveVoiceState>('idle');
  const [isLiveMuted, setIsLiveMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const liveActiveRef = useRef(false);
  const isMutedRef = useRef(false);
  isMutedRef.current = isLiveMuted;

  const stopAudioMonitor = useCallback(() => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close();
      } catch {
        // ignore
      }
      audioContextRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopMediaCapture = useCallback(() => {
    stopAudioMonitor();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      mediaRecorderRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
  }, [stopAudioMonitor]);

  const releaseTracksAndMonitor = useCallback(() => {
    stopAudioMonitor();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, [stopAudioMonitor]);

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

  const startAudioMonitor = useCallback(
    (
      stream: MediaStream,
      onSample?: (rms: number) => void
    ) => {
      stopAudioMonitor();
      const AudioCtx =
        typeof window !== 'undefined'
          ? window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        audioContextRef.current = ctx;

        const buffer = new Uint8Array(analyser.fftSize);
        vadTimerRef.current = window.setInterval(() => {
          analyser.getByteTimeDomainData(buffer);
          const rms = computeRmsLevel(buffer);
          setMicLevel(Math.min(1, rms * 6));
          onSample?.(rms);
        }, 120);
      } catch {
        // AudioContext monitoring is optional enhancement
      }
    },
    [stopAudioMonitor]
  );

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

      const callTts = async (provider: VoiceProvider) => {
        const endpoint = provider === 'elevenlabs' ? '/api/elevenlabs/tts' : '/api/tts';
        const body =
          provider === 'elevenlabs'
            ? { text: cleanForSpeech, voiceId: elevenLabsVoiceId }
            : { text: cleanForSpeech, voiceName: defaultVoice };

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await safeParseJsonResponse<{
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        }>(res);
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || 'تعذر توليد الصوت.');
        }
        return {
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || (provider === 'elevenlabs' ? 'audio/mpeg' : 'audio/wav'),
        };
      };

      try {
        let payload: { audioBase64: string; mimeType: string };
        try {
          payload = await callTts(voiceProvider);
        } catch (err) {
          if (voiceProvider === 'elevenlabs') {
            payload = await callTts('gemini');
          } else {
            throw err;
          }
        }

        const audio = new Audio(`data:${payload.mimeType};base64,${payload.audioBase64}`);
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
        mimeType: normalizeAudioMimeType(blob.type),
      }),
    });
    const data = await safeParseJsonResponse<{ text?: string; error?: string }>(res);
    if (!res.ok) {
      throw new Error(data.error || 'تعذر تحويل الصوت إلى نص.');
    }
    return (data.text || '').trim();
  }, []);

  const openMicStream = useCallback(async (): Promise<MediaStream> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('المتصفح الحالي لا يدعم الوصول إلى الميكروفون (getUserMedia).');
    }
    return navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  }, []);

  const startLiveListeningCycle = useCallback(async () => {
    if (!liveActiveRef.current) return;
    setVoiceError(null);
    setLiveState('listening');
    setLiveTranscript('أستمع إليك الآن... تحدّث بحرية');

    // Primary cross-browser & iframe-safe capture via MediaRecorder + VAD + Gemini Transcribe
    if (
      typeof MediaRecorder !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function'
    ) {
      try {
        const stream = await openMicStream();
        if (!liveActiveRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;
        const mime = pickSupportedAudioRecorderMime();
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        recordedChunksRef.current = [];

        const cycleStartedAt = Date.now();
        let speechDetected = false;
        let lastSpeechAt = cycleStartedAt;
        let stopped = false;

        const stopRecorderSafely = () => {
          if (stopped) return;
          stopped = true;
          stopAudioMonitor();
          try {
            if (recorder.state !== 'inactive') {
              recorder.stop();
            }
          } catch {
            // ignore
          }
        };

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) {
            recordedChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          const rawMime = recorder.mimeType || mime || 'audio/webm';
          const blob = new Blob(recordedChunksRef.current, { type: rawMime });
          releaseTracksAndMonitor();

          if (!liveActiveRef.current) {
            setLiveState('idle');
            setLiveTranscript('');
            return;
          }

          if (blob.size < 400) {
            startLiveListeningCycle();
            return;
          }

          setLiveState('thinking');
          setLiveTranscript('جاري فهم كلامك...');
          try {
            const text = await transcribeAudioBlob(blob);
            if (!liveActiveRef.current) {
              setLiveState('idle');
              return;
            }
            if (!text) {
              startLiveListeningCycle();
              return;
            }
            setLiveTranscript(text);
            const replyText = await onLiveVoiceTurn(text);
            if (!liveActiveRef.current) {
              setLiveState('idle');
              return;
            }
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
        recorder.start(250);

        startAudioMonitor(stream, (rms) => {
          const now = Date.now();
          if (rms > 0.016) {
            speechDetected = true;
            lastSpeechAt = now;
            setLiveTranscript('أسمعك الآن... توقف لحظة للإرسال التلقائي أو اضغط إرسال الصوت');
          } else if (speechDetected && now - lastSpeechAt >= 1450) {
            stopRecorderSafely();
          } else if (now - cycleStartedAt >= 20000) {
            stopRecorderSafely();
          }
        });
        return;
      } catch (err) {
        liveActiveRef.current = false;
        setLiveState('idle');
        setLiveTranscript('');
        setVoiceError(formatMicrophoneError(err));
        return;
      }
    }

    // Legacy fallback if MediaRecorder is unavailable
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
        rec.onerror = (ev) => {
          if (liveActiveRef.current) {
            liveActiveRef.current = false;
            setLiveState('idle');
            setVoiceError(formatMicrophoneError(ev.error || 'not-allowed'));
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
      } catch (err) {
        liveActiveRef.current = false;
        setLiveState('idle');
        setVoiceError(formatMicrophoneError(err));
        return;
      }
    }

    liveActiveRef.current = false;
    setLiveState('idle');
    setVoiceError('المتصفح الحالي لا يدعم المحادثة الصوتية المباشرة.');
  }, [
    onLiveVoiceTurn,
    openMicStream,
    releaseTracksAndMonitor,
    speakText,
    startAudioMonitor,
    stopAudioMonitor,
    transcribeAudioBlob,
  ]);

  const stopLiveVoice = useCallback(() => {
    liveActiveRef.current = false;
    stopMediaCapture();
    stopAudioPlayback();
    setLiveState('idle');
    setLiveTranscript('');
  }, [stopAudioPlayback, stopMediaCapture]);

  const toggleDictation = useCallback(async () => {
    setVoiceError(null);
    if (isTranscribing) return;

    if (liveActiveRef.current) {
      stopLiveVoice();
    }

    if (isDictating) {
      setIsDictating(false);
      setLiveTranscript('');
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          releaseTracksAndMonitor();
        }
      } else {
        stopMediaCapture();
      }
      return;
    }

    if (
      typeof MediaRecorder !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function'
    ) {
      try {
        const stream = await openMicStream();
        mediaStreamRef.current = stream;
        const mime = pickSupportedAudioRecorderMime();
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        recordedChunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const rawMime = recorder.mimeType || mime || 'audio/webm';
          const blob = new Blob(recordedChunksRef.current, { type: rawMime });
          releaseTracksAndMonitor();
          setIsDictating(false);
          setLiveTranscript('');

          if (blob.size < 300) {
            setVoiceError('لم يتم تسجيل صوت كافٍ. اضغط المايك وتحدّث ثم أوقف التسجيل.');
            return;
          }

          setIsTranscribing(true);
          try {
            const text = await transcribeAudioBlob(blob);
            if (text) {
              onDictationResult(text);
            } else {
              setVoiceError('لم يُلتقط كلام واضح في التسجيل. حاول التحدث بصوت أوضح.');
            }
          } catch (err) {
            setVoiceError(err instanceof Error ? err.message : 'فشل تحويل الصوت إلى نص.');
          } finally {
            setIsTranscribing(false);
          }
        };

        mediaRecorderRef.current = recorder;
        setIsDictating(true);
        setLiveTranscript('جاري التسجيل... اضغط إيقاف المايك للتحويل إلى نص');
        recorder.start(250);
        startAudioMonitor(stream);
        return;
      } catch (err) {
        setIsDictating(false);
        setLiveTranscript('');
        releaseTracksAndMonitor();
        setVoiceError(formatMicrophoneError(err));
        return;
      }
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
            if (item.isFinal) finalBuffer += `${item[0].transcript} `;
            else interim += item[0].transcript;
          }
          if (finalBuffer.trim()) {
            onDictationResult(finalBuffer.trim());
            finalBuffer = '';
          } else if (interim.trim()) {
            setLiveTranscript(interim.trim());
          }
        };
        rec.onerror = (ev) => {
          setIsDictating(false);
          setVoiceError(formatMicrophoneError(ev.error || 'not-allowed'));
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
      } catch (err) {
        setIsDictating(false);
        setVoiceError(formatMicrophoneError(err));
        return;
      }
    }

    setVoiceError('المتصفح الحالي لا يدعم تسجيل الصوت من الميكروفون.');
  }, [
    isDictating,
    isTranscribing,
    onDictationResult,
    openMicStream,
    releaseTracksAndMonitor,
    startAudioMonitor,
    stopLiveVoice,
    stopMediaCapture,
    transcribeAudioBlob,
  ]);

  const startLiveVoice = useCallback(() => {
    stopMediaCapture();
    stopAudioPlayback();
    setIsDictating(false);
    liveActiveRef.current = true;
    void startLiveListeningCycle();
  }, [startLiveListeningCycle, stopAudioPlayback, stopMediaCapture]);

  const interruptAndReplyNow = useCallback(() => {
    if (!liveActiveRef.current) return;
    if (liveState === 'speaking') {
      stopAudioPlayback();
      void startLiveListeningCycle();
      return;
    }
    if (liveState === 'listening') {
      stopAudioMonitor();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      } else if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    }
  }, [liveState, startLiveListeningCycle, stopAudioMonitor, stopAudioPlayback]);

  return {
    isDictating,
    isTranscribing,
    micLevel,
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
