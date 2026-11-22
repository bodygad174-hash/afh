import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  deleteUserProject,
  getOrCreateUser,
  getUserProjectById,
  listUserProjects,
  saveUserProject,
} from './src/db/projects.ts';
import { clampEvenDimension } from './src/engine/timeline.ts';
import { buildProjectJsonSpec, buildProjectMasterPrompt } from './src/utils/promptExporter.ts';
import type { AIModelInfo, ExportJobRecord, ProjectState } from './src/types/studio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Lightweight sliding-window in-memory rate limiter for /api/*
const rateWindowMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 140;

function apiRateLimiter(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.path === '/api/health' || !req.path.startsWith('/api/')) {
    return next();
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (rateWindowMap.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({
      error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً. انتظر دقيقة ثم أعد المحاولة.',
    });
  }
  recent.push(now);
  rateWindowMap.set(ip, recent);
  next();
}

async function withTimeoutAndRetry<T>(
  fn: () => Promise<T>,
  opts: { timeoutMs?: number; retries?: number } = {}
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 45_000;
  const maxRetries = opts.retries ?? 1;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await Promise.race([
        fn(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('انتهت مهلة استجابة المزوّد. حاول مرة أخرى.')), timeoutMs)
        ),
      ]);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /503|502|500|UNAVAILABLE|DEADLINE_EXCEEDED|fetch failed/i.test(msg);
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastError;
}

function formatUpstreamError(err: unknown, fallbackMessage: string): { status: number; error: string } {
  const raw = err instanceof Error ? err.message : fallbackMessage;
  if (/GEMINI_API_KEY is not configured/i.test(raw)) {
    return {
      status: 503,
      error: 'مفتاح GEMINI_API_KEY غير مضاف في إعدادات البيئة. أضفه لتفعيل الذكاء الاصطناعي.',
    };
  }
  if (/403|PERMISSION_DENIED|API_KEY_INVALID|billing/i.test(raw)) {
    return {
      status: 403,
      error:
        'تعذر الوصول لهذا النموذج بالمفتاح الحالي. جرّب النموذج القياسي السريع (AFH AI Core) أو تحقق من صلاحية المفتاح.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return {
      status: 429,
      error: 'تم استنفاد حصة الطلبات المؤقتة للمزوّد. انتظر لحظات ثم أعد المحاولة.',
    };
  }
  return { status: 500, error: raw || fallbackMessage };
}

function buildModelsCatalog(): AIModelInfo[] {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());
  const hasElevenLabs = Boolean(process.env.ELEVENLABS_API_KEY?.trim());

  const models: AIModelInfo[] = [
    {
      id: 'gemini-4-hydrogen',
      name: 'AFH AI Core (Gemini 4 Hydrogen)',
      provider: 'gemini',
      capabilities: ['chat', 'code', 'vision', 'search'],
      configured: hasGemini,
      tier: hasGemini ? 'standard' : 'unconfigured',
      isDefault: true,
      descriptionAr: 'النموذج الافتراضي السريع للمحادثة والأكواد وتحليل الملفات وإنتاج المشاهد.',
    },
    {
      id: 'gemini-3.1-flash-lite',
      name: 'AFH AI Lite (Gemini 3.1 Flash Lite)',
      provider: 'gemini',
      capabilities: ['chat', 'code'],
      configured: hasGemini,
      tier: hasGemini ? 'standard' : 'unconfigured',
      descriptionAr: 'نموذج خفيف وسريع جداً للردود المباشرة والملخصات.',
    },
    {
      id: 'gemini-3.1-flash-lite-image',
      name: 'AFH AI Image (Nano Banana Lite)',
      provider: 'gemini',
      capabilities: ['image'],
      configured: hasGemini,
      tier: hasGemini ? 'standard' : 'unconfigured',
      descriptionAr: 'توليد صور سريع بالذكاء الاصطناعي من الأوامر النصية.',
    },
    {
      id: 'gemini-3.8-flash-lite-tts',
      name: 'Gemini Speech TTS',
      provider: 'gemini',
      capabilities: ['audio'],
      configured: hasGemini,
      tier: hasGemini ? 'standard' : 'unconfigured',
      descriptionAr: 'توليد التعليق الصوتي بالعربية والإنجليزية.',
    },
    {
      id: 'eleven_multilingual_v2',
      name: 'ElevenLabs Multilingual v2',
      provider: 'elevenlabs',
      capabilities: ['audio'],
      configured: hasElevenLabs,
      tier: hasElevenLabs ? 'standard' : 'unconfigured',
      descriptionAr: 'أصوات طبيعية احترافية متعددة اللغات (يتطلب ELEVENLABS_API_KEY).',
    },
  ];

  if (hasOpenAI) {
    models.push({
      id: 'gpt-4o-mini',
      name: 'OpenAI GPT-4o Mini',
      provider: 'openai',
      capabilities: ['chat', 'code', 'vision'],
      configured: true,
      tier: 'standard',
      descriptionAr: 'نموذج OpenAI مفعّل عبر OPENAI_API_KEY.',
    });
  }

  return models;
}

const VALID_ICONS = [
  'open-book',
  'graduation-cap',
  'lightbulb',
  'magnifying-glass',
  'rocket',
  'globe',
  'atom',
  'chart-up',
  'code',
  'award',
  'play-badge',
  'check-shield',
  'none',
];

const VALID_LAYOUTS = [
  'text-top-icon-bottom',
  'icon-top-text-bottom',
  'logo-top-text-bottom',
  'text-only',
];

const CURATED_ELEVENLABS_VOICES = [
  { voice_id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam — صوت رجالي عميق وواضح (متعدد اللغات)' },
  { voice_id: 'ErXwobaYiN019PkySvjV', name: 'Antoni — صوت رجالي دافئ وهادئ' },
  { voice_id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh — صوت شبابي حماسي' },
  { voice_id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel — صوت نسائي احترافي' },
  { voice_id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah — صوت نسائي ناعم وواضح' },
];

const exportJobsStore = new Map<string, ExportJobRecord>();

const VALID_CHAT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gpt-4o-mini',
]);

function resolveChatModelId(requested?: string): string {
  if (requested && VALID_CHAT_MODELS.has(requested)) {
    if (requested.startsWith('gpt-') && !process.env.OPENAI_API_KEY?.trim()) {
      return 'gemini-4-hydrogen';
    }
    return requested;
  }
  return 'gemini-4-hydrogen';
}

function detectVideoIntentHeuristic(text: string): boolean {
  return /(أنشئ فيديو|اصنع فيديو|اعمل فيديو|توليد فيديو|توليد مشاهد|مشاهد فيديو|سيناريو فيديو|فيديو ريلز|ريلز|شورتس|تيك توك|وايت بورد|موشن جرافيك|create video|generate video|make a video|storyboard|whiteboard video|promo video|reels video)/i.test(
    text
  );
}

async function generateStoryboardScenesInternal(params: {
  topic: string;
  brandName?: string;
  sceneCount?: number;
  language?: 'ar' | 'en';
  mode?: 'topic' | 'script';
  videoType?: string;
  subjectMode?: string;
}) {
  const { topic, brandName, sceneCount, language, mode, videoType, subjectMode } = params;
  const isScriptMode = mode === 'script';
  const count = isScriptMode
    ? Math.max(2, Math.min(16, topic.split(/[.!\n؟]+/).filter((s) => s.trim()).length || 4))
    : Math.max(3, Math.min(10, Number(sceneCount) || 5));
  const lang = language === 'en' ? 'en' : 'ar';
  const brand = (brandName || 'AFH AI').trim();

  const videoTypeLabels: Record<string, string> = {
    general: 'فيديو ذكاء اصطناعي وشرح بصري واضح ومنظم',
    educational: 'فيديو شرح وعرض بصري واضح ومنظم',
    promo: 'فيديو إعلاني وتسويقي جذاب يبرز المميزات ودعوة التواصل',
    reels: 'فيديو قصير سريع الإيقاع للريلز وتيك توك وشورتس بعبارات قوية ومختصرة',
    story: 'فيديو قصصي وسردي متسلسل المشاعر والأحداث',
    business: 'فيديو تعريفي احترافي لعلامة أو خدمة أو منصة رقمية',
    corporate: 'فيديو تعريفي احترافي لشركة أو خدمة أو منصة',
    outro: 'فيديو خاتمة احترافية تحفّز المشاهد على التواصل والاشتراك',
  };
  const subjectLabels: Record<string, string> = {
    general: 'عام ومتنوع',
    math: 'الرياضيات والمنطق (مسائل، قوانين، أرقام واضحة، وخطوات منظمة)',
    science: 'العلوم والتقنية (ظواهر طبيعية، تجارب، ومفاهيم علمية دقيقة)',
    social: 'التاريخ والجغرافيا والبيانات العامة (أحداث، خرائط، وحقائق)',
    arabic: 'اللغة العربية (نصوص فصيحة واضحة، بلاغة، وتشكيل سليم)',
    english: 'اللغة الإنجليزية (قواعد ومفردات وأمثلة واضحة ثنائية الاتجاه)',
  };

  const videoStyleContext = videoTypeLabels[videoType || 'general'] || videoTypeLabels.general;
  const subjectContext = subjectLabels[subjectMode || 'general'] || subjectLabels.general;
  const ai = createGeminiClient();

  const prompt = isScriptMode
    ? `حوّل النص التالي مباشرة إلى مشاهد فيديو (${videoStyleContext}) بتكيّف مجال: ${subjectContext}، دون تقليص النص المهم ودون فرض مدة ثابتة؛ اجعل كل فكرة أو جملة مشهداً واضحاً مع الحفاظ على تعليق صوتي كامل ومطابق لنص المستخدم:
النص:
"""
${topic.trim()}
"""
اسم العلامة: "${brand}".
القواعد:
- قسّم النص إلى مشاهد منطقية (بين 2 و16 مشهداً حسب طول النص).
- كل مشهد له: headline (عنوان قصير معبّر 2-6 كلمات بخط واضح على الشاشة)، subline (تكملة مختصرة أو فارغ)، narration (النص الفعلي الذي سيُنطق في التعليق الصوتي)، callout (اختياري لرقم هاتف أو دعوة تواصل)، icon من القائمة: ${VALID_ICONS.join(', ')}.
- اجعل المشهد الأخير layout = "logo-top-text-bottom" و holdAtEnd = true.`
    : lang === 'ar'
      ? `أنشئ سيناريو ${videoStyleContext} بتكيّف مجال: ${subjectContext} مكون من ${count} مشاهد عن: "${topic.trim()}".
اسم العلامة التجارية: "${brand}".
القواعد:
- كل مشهد يحتوي على عنوان رئيسي قصير جداً (2-5 كلمات)، عنوان فرعي اختياري، وتعليق صوتي (narration) سلس وطبيعي يناسب نوع الفيديو والتخصص.
- اختر أيقونة مناسبة من القائمة: ${VALID_ICONS.join(', ')}.
- اجعل المشهد الأخير تخطيطه "logo-top-text-bottom" و holdAtEnd = true.`
      : `Create a ${count}-scene AI explainer video script (${videoType || 'general'}, domain focus: ${subjectMode || 'general'}) about: "${topic.trim()}".
Brand name: "${brand}".
Rules:
- Short headline (2-5 words), optional subline, natural voiceover narration, icon from: ${VALID_ICONS.join(', ')}.
- Final scene layout = "logo-top-text-bottom" with holdAtEnd = true.`;

  const response = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an AFH AI senior media & motion director. Keep visual headlines concise while keeping voiceover narration natural.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  subline: { type: Type.STRING },
                  callout: { type: Type.STRING },
                  narration: { type: Type.STRING },
                  icon: { type: Type.STRING },
                  layout: { type: Type.STRING },
                  showDivider: { type: Type.BOOLEAN },
                  holdAtEnd: { type: Type.BOOLEAN },
                  headlineColor: { type: Type.STRING },
                  sublineColor: { type: Type.STRING },
                },
                required: [
                  'headline',
                  'subline',
                  'narration',
                  'icon',
                  'layout',
                  'showDivider',
                  'headlineColor',
                  'sublineColor',
                ],
              },
            },
          },
          required: ['title', 'scenes'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    title?: string;
    scenes?: Array<Record<string, unknown>>;
  };

  const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
  const sanitizedScenes = rawScenes.map((item, idx) => ({
    id: `ai-scene-${Date.now()}-${idx}`,
    headline: String(item.headline || '').slice(0, 80),
    subline: String(item.subline || '').slice(0, 90),
    callout: String(item.callout || '').slice(0, 80),
    narration: String(item.narration || item.headline || '').slice(0, 400),
    icon: VALID_ICONS.includes(String(item.icon)) ? String(item.icon) : 'lightbulb',
    layout: VALID_LAYOUTS.includes(String(item.layout))
      ? String(item.layout)
      : idx === rawScenes.length - 1
        ? 'logo-top-text-bottom'
        : 'text-top-icon-bottom',
    showDivider: Boolean(item.showDivider),
    holdAtEnd: Boolean(item.holdAtEnd) || idx === rawScenes.length - 1,
    autoDuration: true,
    direction: 'auto',
    headlineColor: item.headlineColor === 'accent' ? 'accent' : 'primary',
    sublineColor: item.sublineColor === 'primary' ? 'primary' : 'accent',
    durationSec: 4.5,
  }));

  return {
    title: parsed.title || topic.trim().slice(0, 48),
    scenes: sanitizedScenes,
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '20mb' }));
  app.use(apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, platform: 'AFH AI' });
  });

  app.get('/api/models', (_req, res) => {
    const models = buildModelsCatalog();
    res.json({
      platform: 'AFH AI',
      models,
      providers: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
      },
    });
  });

  app.get('/api/voice/config', (_req, res) => {
    res.json({
      elevenLabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/voice/session', (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const elevenLabsConfigured = Boolean(process.env.ELEVENLABS_API_KEY?.trim());
    res.json({
      ready: geminiConfigured,
      mode: 'turn-based-live-voice',
      realtimeWebSocketConfigured: false,
      geminiTranscribeConfigured: geminiConfigured,
      geminiTtsConfigured: geminiConfigured,
      elevenLabsConfigured,
      supportedLanguages: ['ar-EG', 'ar-SA', 'en-US'],
    });
  });

  // List ElevenLabs voices
  app.get('/api/elevenlabs/voices', async (_req, res) => {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      return res.json({
        configured: false,
        voices: CURATED_ELEVENLABS_VOICES,
      });
    }

    try {
      const response = await withTimeoutAndRetry(() =>
        fetch('https://api.elevenlabs.io/v1/voices', {
          headers: { 'xi-api-key': apiKey },
        })
      );
      if (!response.ok) {
        const errText = await response.text();
        return res.status(response.status).json({
          configured: true,
          error: `ElevenLabs API error: ${errText}`,
          voices: CURATED_ELEVENLABS_VOICES,
        });
      }
      const data = (await response.json()) as {
        voices?: Array<{
          voice_id: string;
          name: string;
          category?: string;
          labels?: Record<string, string>;
        }>;
      };
      const voices =
        Array.isArray(data.voices) && data.voices.length > 0
          ? data.voices.map((v) => ({
              voice_id: v.voice_id,
              name: v.name,
              category: v.category,
              labels: v.labels,
            }))
          : CURATED_ELEVENLABS_VOICES;
      return res.json({ configured: true, voices });
    } catch (err) {
      return res.status(500).json({
        configured: true,
        error: err instanceof Error ? err.message : 'Failed to fetch ElevenLabs voices',
        voices: CURATED_ELEVENLABS_VOICES,
      });
    }
  });

  // Synthesize speech via ElevenLabs Multilingual v2
  app.post('/api/elevenlabs/tts', async (req, res) => {
    try {
      const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
      if (!apiKey) {
        return res.status(400).json({
          error:
            'مفتاح ELEVENLABS_API_KEY غير مضاف بعد في إعدادات Secrets. أضف المفتاح في Settings > Secrets أو اختر Gemini TTS للتوليد الفوري.',
        });
      }

      const { text, voiceId } = req.body as { text?: string; voiceId?: string };
      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'لا يوجد نص للتعليق الصوتي في هذا المشهد.' });
      }

      const targetVoice = voiceId?.trim() || CURATED_ELEVENLABS_VOICES[0].voice_id;

      const response = await withTimeoutAndRetry(() =>
        fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(targetVoice)}?output_format=mp3_44100_128`,
          {
            method: 'POST',
            headers: {
              'xi-api-key': apiKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              text: text.trim(),
              model_id: 'eleven_multilingual_v2',
              voice_settings: {
                stability: 0.5,
                similarity_boost: 0.78,
                style: 0.25,
                use_speaker_boost: true,
              },
            }),
          }
        )
      );

      if (!response.ok) {
        const errBody = await response.text();
        return res.status(response.status).json({
          error: `تعذر توليد الصوت من ElevenLabs: ${errBody}`,
        });
      }

      const arrayBuf = await response.arrayBuffer();
      const audioBase64 = Buffer.from(arrayBuf).toString('base64');
      return res.json({ audioBase64, mimeType: 'audio/mpeg' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ElevenLabs TTS failed';
      return res.status(500).json({ error: message });
    }
  });

  // Streaming SSE Chat Endpoint
  app.post('/api/chat/stream', async (req, res) => {
    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    try {
      const {
        messages,
        attachments,
        projectSummary,
        model,
        webSearch,
        codeAssist,
        systemPrompt,
      } = req.body as {
        messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
        attachments?: Array<{ name?: string; mimeType?: string; dataBase64?: string }>;
        projectSummary?: { sceneCount?: number; aspectRatio?: string; videoStyle?: string };
        model?: string;
        webSearch?: boolean;
        codeAssist?: boolean;
        systemPrompt?: string;
      };

      const safeMessages = Array.isArray(messages) ? messages.slice(-14) : [];
      const safeAttachments = Array.isArray(attachments) ? attachments.slice(0, 5) : [];

      if (safeMessages.length === 0 && safeAttachments.length === 0) {
        return res.status(400).json({ error: 'أرسل رسالة أو ملفاً للمتابعة.' });
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const sendEvent = (event: string, data: Record<string, unknown>) => {
        if (closed) return;
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      const selectedModel = resolveChatModelId(model);
      const latestUserMsg =
        [...safeMessages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';
      const historyText = safeMessages
        .map((m) => `${m.role === 'user' ? 'User' : 'AFH AI'}: ${String(m.text || '').trim()}`)
        .join('\n\n');

      // Optional OpenAI path when OPENAI_API_KEY is configured and user selected OpenAI
      if (selectedModel.startsWith('gpt-') && process.env.OPENAI_API_KEY?.trim()) {
        const oaRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.OPENAI_API_KEY.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: selectedModel,
            stream: true,
            messages: [
              {
                role: 'system',
                content:
                  systemPrompt ||
                  'You are AFH AI — a helpful, direct, accurate Arabic & English AI assistant. Format code in fenced ```lang blocks and tables in Markdown.',
              },
              ...safeMessages.map((m) => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                content: String(m.text || ''),
              })),
            ],
          }),
        });

        if (!oaRes.ok || !oaRes.body) {
          const errText = await oaRes.text();
          sendEvent('error', { error: `OpenAI API error: ${errText}` });
          return res.end();
        }

        const reader = oaRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullText = '';

        while (!closed) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (payload === '[DONE]') continue;
            try {
              const json = JSON.parse(payload) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const delta = json.choices?.[0]?.delta?.content;
              if (delta) {
                fullText += delta;
                sendEvent('chunk', { delta });
              }
            } catch {
              // ignore malformed stream line
            }
          }
        }

        sendEvent('done', {
          reply: fullText,
          model: selectedModel,
          intent: detectVideoIntentHeuristic(latestUserMsg) ? 'generate_video' : 'chat',
        });
        return res.end();
      }

      const ai = createGeminiClient();
      const parts: Array<Record<string, unknown>> = [
        {
          text: `Conversation history:
${historyText || '(No text messages; inspect attached files.)'}

Current Workspace Context:
- Active Scenes Count: ${Number(projectSummary?.sceneCount || 0)}
- Aspect Ratio: ${String(projectSummary?.aspectRatio || '9:16')}
- Visual Style: ${String(projectSummary?.videoStyle || 'whiteboard')}
${codeAssist ? '- Priority Mode: Senior Code & Architecture Assistance (provide crisp fenced code blocks and edge-case notes).' : ''}

Latest User Request: "${latestUserMsg}"`,
        },
      ];

      for (const att of safeAttachments) {
        if (att.dataBase64 && att.mimeType) {
          parts.push({
            inlineData: {
              mimeType: String(att.mimeType),
              data: String(att.dataBase64),
            },
          });
        } else if (att.name) {
          parts.push({ text: `[Attached file reference: ${att.name} (${att.mimeType || 'file'})]` });
        }
      }

      const tools = webSearch ? [{ googleSearch: {} }] : undefined;
      const stream = await ai.models.generateContentStream({
        model: selectedModel,
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction:
            systemPrompt ||
            `You are "AFH AI" ("منصة الذكاء الاصطناعي") — an advanced, honest, direct Arabic & English AI workspace assistant.
Rules:
1. Respond cleanly in the user's language (default Arabic) using structured Markdown (headings, lists, tables, math, and fenced \`\`\`language code blocks).
2. Analyze attached files (PDF, images, audio, video, documents, spreadsheets) accurately and concisely without inventing details not present in the files.
3. Never use prohibited legacy terms. Your identity is strictly "AFH AI".
4. If web search grounding is active, cite concrete verified points cleanly.`,
          ...(tools ? { tools } : {}),
        },
      });

      let fullReply = '';
      const groundingUrls: Array<{ title: string; uri: string }> = [];

      for await (const chunk of stream) {
        if (closed) break;
        const delta = chunk.text ?? '';
        if (delta) {
          fullReply += delta;
          sendEvent('chunk', { delta });
        }
        const chunksMeta = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(chunksMeta)) {
          for (const g of chunksMeta) {
            if (g.web?.uri && !groundingUrls.some((u) => u.uri === g.web?.uri)) {
              groundingUrls.push({
                title: String(g.web.title || g.web.uri),
                uri: String(g.web.uri),
              });
            }
          }
        }
      }

      const isVideoIntent = detectVideoIntentHeuristic(latestUserMsg);
      sendEvent('done', {
        reply: fullReply.trim(),
        model: selectedModel,
        intent: isVideoIntent ? 'generate_video' : 'chat',
        groundingUrls: groundingUrls.length > 0 ? groundingUrls.slice(0, 6) : undefined,
        videoPlan: isVideoIntent
          ? {
              title: latestUserMsg.slice(0, 48) || 'فيديو AFH AI',
              topicOrScript: latestUserMsg,
              mode: latestUserMsg.length > 140 ? 'script' : 'topic',
              videoType: 'general',
              subjectMode: 'general',
              language: /[a-zA-Z]{6,}/.test(latestUserMsg) && !/[\u0600-\u06FF]/.test(latestUserMsg) ? 'en' : 'ar',
              sceneCount: 5,
            }
          : undefined,
      });
      res.end();
    } catch (err) {
      const formatted = formatUpstreamError(err, 'Stream chat request failed');
      console.error('Error in /api/chat/stream:', err);
      if (!res.headersSent) {
        return res.status(formatted.status).json({ error: formatted.error });
      }
      if (!closed) {
        res.write(`event: error\ndata: ${JSON.stringify({ error: formatted.error })}\n\n`);
        res.end();
      }
    }
  });

  // Conversational AI Chat & Multimodal Analysis (JSON mode)
  app.post('/api/chat', async (req, res) => {
    try {
      const { messages, attachments, projectSummary, defaultVideoType, subjectMode, model, webSearch } =
        req.body as {
          messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
          attachments?: Array<{ name?: string; mimeType?: string; dataBase64?: string }>;
          projectSummary?: { sceneCount?: number; aspectRatio?: string; videoStyle?: string };
          defaultVideoType?: string;
          subjectMode?: string;
          model?: string;
          webSearch?: boolean;
        };

      const safeMessages = Array.isArray(messages) ? messages.slice(-14) : [];
      const safeAttachments = Array.isArray(attachments) ? attachments.slice(0, 5) : [];

      if (safeMessages.length === 0 && safeAttachments.length === 0) {
        return res.status(400).json({ error: 'أرسل رسالة أو ملفاً للمتابعة.' });
      }

      const selectedModel = resolveChatModelId(model);
      const ai = createGeminiClient();
      const parts: Array<Record<string, unknown>> = [];

      const historyText = safeMessages
        .map((m) => `${m.role === 'user' ? 'User' : 'AFH AI'}: ${String(m.text || '').trim()}`)
        .join('\n\n');

      const latestUserMsg =
        [...safeMessages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';

      parts.push({
        text: `Conversation history:
${historyText || '(No text messages; inspect attached files.)'}

Current Workspace State:
- Active Scenes Count: ${Number(projectSummary?.sceneCount || 0)}
- Aspect Ratio: ${String(projectSummary?.aspectRatio || '9:16')}
- Visual Style: ${String(projectSummary?.videoStyle || 'whiteboard')}
- Default Video Category: ${String(defaultVideoType || 'general')}
- Domain Focus: ${String(subjectMode || 'general')}

Latest User Prompt: "${latestUserMsg}"`,
      });

      for (const att of safeAttachments) {
        if (att.dataBase64 && att.mimeType) {
          parts.push({
            inlineData: {
              mimeType: String(att.mimeType),
              data: String(att.dataBase64),
            },
          });
        } else if (att.name) {
          parts.push({ text: `[Attached file reference: ${att.name} (${att.mimeType || 'file'})]` });
        }
      }

      const tools = webSearch ? [{ googleSearch: {} }] : undefined;

      const response = await withTimeoutAndRetry(() =>
        ai.models.generateContent({
          model: selectedModel.startsWith('gpt-') ? 'gemini-4-hydrogen' : selectedModel,
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction: `You are "AFH AI" ("منصة الذكاء الاصطناعي") — a helpful, direct, capable Arabic & English artificial intelligence assistant.
Core rules:
1. Answer general questions, brainstorm, write clean code (inside fenced \`\`\`language code blocks), summarize or analyze attached files (PDF, images, audio, video, docs), and respond naturally in the user's language (default Arabic).
2. NEVER mention banned legacy phrases or framing. Your identity is strictly "AFH AI".
3. Factual Verification: If the user asks to verify/fact-check something OR states an obvious factual mistake, set factCheck.hasCorrection = true and clearly provide originalText, issue, and correction. Otherwise set factCheck.hasCorrection = false.
4. Automated Video / Media Trigger: Set intent = "generate_video" ONLY when the user explicitly asks to create/generate/produce a video, reels, scenes, storyboard, motion presentation, or convert their prompt/file into video scenes. For normal questions, coding, file Q&A, or brainstorming, ALWAYS keep intent = "chat".
5. When intent = "generate_video", populate videoPlan with concise title, topicOrScript (full script or clear brief in user language), mode ("script" if detailed script provided else "topic"), videoType ("general" | "promo" | "reels" | "story" | "business" | "outro"), subjectMode ("general" | "math" | "science" | "social" | "arabic" | "english"), language ("ar" | "en"), and sceneCount (4..8).`,
            ...(tools ? { tools } : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                intent: { type: Type.STRING },
                factCheck: {
                  type: Type.OBJECT,
                  properties: {
                    hasCorrection: { type: Type.BOOLEAN },
                    originalText: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    correction: { type: Type.STRING },
                  },
                  required: ['hasCorrection', 'originalText', 'issue', 'correction'],
                },
                videoPlan: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    topicOrScript: { type: Type.STRING },
                    mode: { type: Type.STRING },
                    videoType: { type: Type.STRING },
                    subjectMode: { type: Type.STRING },
                    language: { type: Type.STRING },
                    sceneCount: { type: Type.NUMBER },
                  },
                  required: [
                    'title',
                    'topicOrScript',
                    'mode',
                    'videoType',
                    'subjectMode',
                    'language',
                    'sceneCount',
                  ],
                },
              },
              required: ['reply', 'intent'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        reply?: string;
        intent?: string;
        factCheck?: {
          hasCorrection?: boolean;
          originalText?: string;
          issue?: string;
          correction?: string;
        };
        videoPlan?: {
          title?: string;
          topicOrScript?: string;
          mode?: 'script' | 'topic';
          videoType?: string;
          subjectMode?: string;
          language?: 'ar' | 'en';
          sceneCount?: number;
        };
      };

      const validVideoTypes = ['general', 'promo', 'reels', 'story', 'business', 'outro'];
      const validSubjects = ['general', 'math', 'science', 'social', 'arabic', 'english'];

      return res.json({
        reply: String(parsed.reply || 'أهلاً بك في AFH AI! كيف يمكنني مساعدتك اليوم؟'),
        model: selectedModel,
        intent: parsed.intent === 'generate_video' ? 'generate_video' : 'chat',
        factCheck:
          parsed.factCheck?.hasCorrection && parsed.factCheck.correction
            ? {
                originalText: String(parsed.factCheck.originalText || ''),
                issue: String(parsed.factCheck.issue || ''),
                correction: String(parsed.factCheck.correction || ''),
              }
            : undefined,
        videoPlan:
          parsed.intent === 'generate_video' && parsed.videoPlan
            ? {
                title: String(
                  parsed.videoPlan.title || latestUserMsg.slice(0, 48) || 'فيديو AFH AI'
                ),
                topicOrScript: String(parsed.videoPlan.topicOrScript || latestUserMsg),
                mode: parsed.videoPlan.mode === 'script' ? 'script' : 'topic',
                videoType: validVideoTypes.includes(String(parsed.videoPlan.videoType))
                  ? String(parsed.videoPlan.videoType)
                  : 'general',
                subjectMode: validSubjects.includes(String(parsed.videoPlan.subjectMode))
                  ? String(parsed.videoPlan.subjectMode)
                  : 'general',
                language: parsed.videoPlan.language === 'en' ? 'en' : 'ar',
                sceneCount: Math.max(3, Math.min(8, Number(parsed.videoPlan.sceneCount) || 5)),
              }
            : undefined,
      });
    } catch (err) {
      console.error('Error in /api/chat:', err);
      const formatted = formatUpstreamError(err, 'Chat request failed');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Dedicated AI Image Generation Endpoint
  app.post('/api/generate-image', async (req, res) => {
    try {
      const {
        prompt,
        negativePrompt,
        style,
        aspectRatio,
        resolution,
        count,
        model,
        referenceImageBase64,
        referenceMimeType,
      } = req.body as {
        prompt?: string;
        negativePrompt?: string;
        style?: string;
        aspectRatio?: string;
        resolution?: '1K' | '2K' | '4K';
        count?: number;
        model?: string;
        referenceImageBase64?: string;
        referenceMimeType?: string;
      };

      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: 'اكتب وصف الصورة المطلوبة أولاً.' });
      }

      const ai = createGeminiClient();
      const imageModel = 'gemini-3.1-flash-lite-image';

      const safeCount = Math.max(1, Math.min(4, Number(count) || 1));
      // Supported imageConfig aspect ratios: 1:1, 3:4, 4:3, 9:16, 16:9, 3:2, 2:3
      const ratioMap: Record<string, string> = {
        '1:1': '1:1',
        '4:5': '3:4',
        '3:4': '3:4',
        '4:3': '4:3',
        '9:16': '9:16',
        '16:9': '16:9',
        '3:2': '3:2',
        '2:3': '2:3',
      };
      const resolvedAspect = ratioMap[aspectRatio || '1:1'] || '1:1';
      void resolution;

      const styleDirectives: Record<string, string> = {
        realistic: 'photorealistic high-detail photography, natural lighting, crisp focus',
        cinematic: 'cinematic film still, dramatic lighting, rich atmospheric depth',
        illustration: 'clean editorial digital illustration, harmonious color palette',
        '3d': 'polished 3D isometric render, soft studio lighting, smooth materials',
        minimal: 'ultra-minimalist clean modern graphic composition with balanced negative space',
        whiteboard: 'clean crisp whiteboard hand-drawn marker illustration on bright white background',
        corporate: 'modern refined commercial technology branding visual, indigo and coral highlights',
        anime: 'high quality modern anime visual art style, expressive lighting',
        custom: '',
      };

      const styleText = styleDirectives[style || 'realistic'] || '';
      const fullPrompt = [
        prompt.trim(),
        styleText ? `Visual style: ${styleText}.` : '',
        aspectRatio === '4:5' ? 'Compose cleanly for vertical 4:5 portrait framing.' : '',
        negativePrompt?.trim() ? `Avoid: ${negativePrompt.trim()}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const parts: Array<Record<string, unknown>> = [{ text: fullPrompt }];
      if (referenceImageBase64?.trim()) {
        parts.push({
          inlineData: {
            mimeType: referenceMimeType || 'image/png',
            data: referenceImageBase64.trim(),
          },
        });
      }

      const generateSingleImage = async () => {
        const response = await withTimeoutAndRetry(
          () =>
            ai.models.generateContent({
              model: imageModel,
              contents: { parts: parts as unknown as Array<Record<string, unknown>> },
              config: {
                imageConfig: {
                  aspectRatio: resolvedAspect,
                },
              },
            }),
          { timeoutMs: 45_000, retries: 0 }
        );

        const candidateParts = response.candidates?.[0]?.content?.parts || [];
        const imgs: Array<{ dataUrl: string; mimeType: string; promptUsed: string }> = [];
        for (const p of candidateParts) {
          if (p.inlineData?.data) {
            const mime = p.inlineData.mimeType || 'image/png';
            imgs.push({
              dataUrl: `data:${mime};base64,${p.inlineData.data}`,
              mimeType: mime,
              promptUsed: fullPrompt,
            });
          }
        }
        return imgs;
      };

      const settled = await Promise.allSettled(
        Array.from({ length: safeCount }, () => generateSingleImage())
      );
      const generatedImages: Array<{ dataUrl: string; mimeType: string; promptUsed: string }> = [];
      let firstRejection: unknown = null;
      for (const result of settled) {
        if (result.status === 'fulfilled') {
          generatedImages.push(...result.value);
        } else if (!firstRejection) {
          firstRejection = result.reason;
        }
      }

      if (generatedImages.length === 0) {
        if (firstRejection) {
          throw firstRejection;
        }
        return res.status(502).json({
          error:
            'لم يُرجع نموذج الصور أي صورة. جرّب تعديل الوصف أو استخدام أسلوب بصري أوضح.',
        });
      }

      return res.json({
        model: imageModel,
        aspectRatio: aspectRatio || resolvedAspect,
        resolution: '1K',
        images: generatedImages,
      });
    } catch (err) {
      console.error('Error in /api/generate-image:', err);
      const formatted = formatUpstreamError(err, 'Image generation failed');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Dedicated File Analysis Endpoint
  app.post('/api/analyze-file', async (req, res) => {
    try {
      const { fileName, mimeType, dataBase64, question } = req.body as {
        fileName?: string;
        mimeType?: string;
        dataBase64?: string;
        question?: string;
      };

      if (!dataBase64 || !mimeType) {
        return res.status(400).json({ error: 'برجاء رفع ملف صالح للتحليل أولاً.' });
      }

      const ai = createGeminiClient();
      const response = await withTimeoutAndRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text:
                    question?.trim() ||
                    `حلل الملف المرفق "${fileName || 'file'}" بدقة باللغة العربية: اعرض ملخصاً واضحاً، النقاط الرئيسية، وأي توصيات أو مخرجات قابلة للتنفيذ دون اختلاق معلومات غير موجودة في الملف.`,
                },
                {
                  inlineData: {
                    mimeType,
                    data: dataBase64,
                  },
                },
              ],
            },
          ],
        })
      );

      return res.json({
        fileName: fileName || 'file',
        analysis: (response.text ?? '').trim(),
      });
    } catch (err) {
      console.error('Error in /api/analyze-file:', err);
      const formatted = formatUpstreamError(err, 'File analysis failed');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Speech-to-text transcription
  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!audioBase64 || !audioBase64.trim()) {
        return res.status(400).json({ error: 'لا يوجد تسجيل صوتي للتحويل إلى نص.' });
      }

      const cleanMimeType =
        (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase() || 'audio/webm';

      const ai = createGeminiClient();
      const response = await withTimeoutAndRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMimeType.startsWith('audio/') ? cleanMimeType : 'audio/webm',
                  data: audioBase64.trim(),
                },
              },
              {
                text: 'Transcribe this spoken audio accurately in its original language (Arabic or English). Output ONLY the clean spoken transcript text without timestamps or extra commentary. If no speech is audible, return an empty string.',
              },
            ],
          },
        })
      );

      const transcript = (response.text ?? '').trim();
      return res.json({ text: transcript });
    } catch (err) {
      console.error('Error in /api/transcribe:', err);
      const formatted = formatUpstreamError(err, 'Transcription failed');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Generate structured video storyboard scenes
  app.post('/api/generate-scenes', async (req, res) => {
    try {
      const { topic, brandName, sceneCount, language, mode, videoType, subjectMode } = req.body as {
        topic?: string;
        brandName?: string;
        sceneCount?: number;
        language?: 'ar' | 'en';
        mode?: 'topic' | 'script';
        videoType?: string;
        subjectMode?: string;
      };

      if (!topic || !topic.trim()) {
        return res.status(400).json({ error: 'برجاء إدخال النص أو الموضوع أولاً.' });
      }

      const result = await generateStoryboardScenesInternal({
        topic,
        brandName,
        sceneCount,
        language,
        mode,
        videoType,
        subjectMode,
      });

      return res.json(result);
    } catch (err) {
      console.error('Error in /api/generate-scenes:', err);
      const formatted = formatUpstreamError(err, 'Failed to generate storyboard');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Unified AI Video Scene Generation Endpoint (/api/generate-video)
  app.post('/api/generate-video', async (req, res) => {
    try {
      const { prompt, topic, brandName, sceneCount, language, mode, videoType, subjectMode } =
        req.body as {
          prompt?: string;
          topic?: string;
          brandName?: string;
          sceneCount?: number;
          language?: 'ar' | 'en';
          mode?: 'topic' | 'script';
          videoType?: string;
          subjectMode?: string;
        };

      const inputTopic = (prompt || topic || '').trim();
      if (!inputTopic) {
        return res.status(400).json({ error: 'برجاء إدخال فكرة أو نص الفيديو أولاً.' });
      }

      const result = await generateStoryboardScenesInternal({
        topic: inputTopic,
        brandName,
        sceneCount,
        language,
        mode,
        videoType,
        subjectMode,
      });

      return res.json({
        ...result,
        renderEngine: 'afh-nexus-canvas-2d',
      });
    } catch (err) {
      console.error('Error in /api/generate-video:', err);
      const formatted = formatUpstreamError(err, 'Video scene generation failed');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // AI Vector Sketch Assistant
  app.post('/api/generate-sketch', async (req, res) => {
    try {
      const { prompt } = req.body as { prompt?: string };
      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: 'اكتب وصف الرسمة المطلوبة أولاً.' });
      }

      const ai = createGeminiClient();
      const response = await withTimeoutAndRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Design a clean minimalist whiteboard marker line-art illustration for: "${prompt.trim()}".
IMPORTANT: Draw ONLY pure visual shapes/icons — NEVER draw letters, Arabic text, or words inside the strokes (text is rendered separately with crisp fonts).
Return 4 to 10 continuous polyline strokes inside a 0..100 coordinate box (leaving ~10px margin, so coordinates mostly between 12 and 88).
Each stroke has:
- color: "primary" (main dark outline) or "accent" (highlight details)
- width: number between 2.4 and 3.8
- points: array of [x, y] pairs (integers 0..100) tracing clean recognizable shapes.`,
          config: {
            systemInstruction:
              'You are a vector whiteboard illustrator. Create clean, balanced, recognizable polyline sketches with 4-10 strokes in 0..100 coordinates without embedded text.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                strokes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      color: { type: Type.STRING },
                      width: { type: Type.NUMBER },
                      points: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.ARRAY,
                          items: { type: Type.NUMBER },
                        },
                      },
                    },
                    required: ['color', 'points'],
                  },
                },
              },
              required: ['label', 'strokes'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        label?: string;
        strokes?: Array<{ color?: string; width?: number; points?: number[][] }>;
      };

      const strokes = (Array.isArray(parsed.strokes) ? parsed.strokes : [])
        .map((st) => ({
          color: st.color === 'accent' ? ('accent' as const) : ('primary' as const),
          width: Math.max(2.0, Math.min(4.2, Number(st.width) || 3.0)),
          points: (Array.isArray(st.points) ? st.points : [])
            .filter((pt) => Array.isArray(pt) && pt.length >= 2)
            .map(([x, y]) => [
              Math.max(5, Math.min(95, Number(x) || 50)),
              Math.max(5, Math.min(95, Number(y) || 50)),
            ] as [number, number]),
        }))
        .filter((st) => st.points.length >= 2);

      if (strokes.length === 0) {
        return res.status(502).json({ error: 'تعذر توليد مسارات الرسم، جرّب وصفاً أبسط.' });
      }

      return res.json({
        label: parsed.label || prompt.trim(),
        strokes,
      });
    } catch (err) {
      console.error('Error in /api/generate-sketch:', err);
      const formatted = formatUpstreamError(err, 'Sketch generation failed');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Synthesize natural voiceover WAV audio via Gemini TTS
  app.post('/api/tts', async (req, res) => {
    try {
      const { text, voiceName, style } = req.body as {
        text?: string;
        voiceName?: string;
        style?: string;
      };

      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'لا يوجد نص للتعليق الصوتي في هذا المشهد.' });
      }

      const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const chosenVoice = allowedVoices.includes(voiceName || '') ? voiceName! : 'Charon';

      const ai = createGeminiClient();
      const response = await withTimeoutAndRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.trim(),
                  speechMetadata: {
                    style:
                      style ||
                      'Warm, clear, confident explainer video narrator with crisp pronunciation and natural pacing',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: chosenVoice,
                },
              },
            },
          },
        })
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'لم يُرجع نموذج الصوت أي ملف صوتي.' });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      console.error('Error in /api/tts:', err);
      const formatted = formatUpstreamError(err, 'TTS generation failed');
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Validate & record client-rendered video export metadata
  app.post('/api/export', (req, res) => {
    const { title, width, height, fps, format, sceneCount, totalDurationSec, status } = req.body as {
      title?: string;
      width?: number;
      height?: number;
      fps?: number;
      format?: 'webm' | 'mp4';
      sceneCount?: number;
      totalDurationSec?: number;
      status?: 'completed' | 'failed' | 'validated';
    };

    const count = Number(sceneCount || 0);
    if (!Number.isFinite(count) || count <= 0) {
      return res.status(400).json({ error: 'لا يمكن تصدير مشروع فارغ (0 مشاهد).' });
    }

    const validWidth = clampEvenDimension(width, 1080);
    const validHeight = clampEvenDimension(height, 1920);
    const validFps = fps === 60 ? 60 : 30;
    const validFormat = format === 'mp4' ? 'mp4' : 'webm';
    const exportId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const job: ExportJobRecord = {
      id: exportId,
      title: String(title || 'مشروع AFH AI').slice(0, 100),
      width: validWidth,
      height: validHeight,
      fps: validFps,
      format: validFormat,
      sceneCount: count,
      totalDurationSec: Number(Math.max(0.1, Number(totalDurationSec) || 0).toFixed(1)),
      status: status === 'completed' || status === 'failed' ? status : 'validated',
      createdAt: new Date().toISOString(),
    };

    exportJobsStore.set(exportId, job);
    return res.json({ exportId, job });
  });

  app.get('/api/export/:id', (req, res) => {
    const job = exportJobsStore.get(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'سجل التصدير غير موجود.' });
    }
    return res.json({ job });
  });

  // Server-side Project Prompt & JSON Specification Builder
  app.post('/api/project-prompt/export', (req, res) => {
    const { project, customNotes, targetDevice, settings } = req.body as {
      project?: ProjectState;
      customNotes?: string;
      targetDevice?: 'mobile' | 'tablet' | 'desktop' | 'all';
      settings?: Record<string, unknown>;
    };

    if (!project || !project.brand || !Array.isArray(project.scenes)) {
      return res.status(400).json({ error: 'بيانات المشروع غير صالحة لتوليد البرومبت.' });
    }

    const markdown = buildProjectMasterPrompt(
      project,
      customNotes || '',
      targetDevice || 'all',
      settings
    );
    const jsonSpec = buildProjectJsonSpec(project, settings, customNotes || '');

    return res.json({ markdown, jsonSpec });
  });

  // Sync authenticated Firebase user into PostgreSQL
  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(400).json({ error: 'بيانات الحساب غير مكتملة.' });
      }
      const userRecord = await getOrCreateUser(
        uid,
        email,
        req.user?.name ?? null,
        req.user?.picture ?? null
      );
      return res.json({
        user: {
          id: userRecord.id,
          uid: userRecord.uid,
          email: userRecord.email,
          displayName: userRecord.displayName,
          photoUrl: userRecord.photoUrl,
        },
      });
    } catch (err) {
      console.error('Error in /api/auth/sync:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر مزامنة الحساب.',
      });
    }
  });

  // List saved projects for the authenticated user
  app.get('/api/projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      const projects = await listUserProjects(uid);
      return res.json({ projects });
    } catch (err) {
      console.error('Error in GET /api/projects:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر جلب المشاريع.',
      });
    }
  });

  // Get a single saved project owned by the authenticated user
  app.get('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      const projectId = Number(req.params.id);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({ error: 'معرف المشروع غير صالح.' });
      }
      const project = await getUserProjectById(uid, projectId);
      if (!project) {
        return res.status(404).json({ error: 'المشروع غير موجود.' });
      }
      return res.json({ project });
    } catch (err) {
      console.error('Error in GET /api/projects/:id:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل المشروع.',
      });
    }
  });

  // Create or update a saved project owned by the authenticated user
  app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      const { id, project } = req.body as {
        id?: number;
        project?: ProjectState;
      };
      if (
        !project ||
        typeof project !== 'object' ||
        !project.brand ||
        !Array.isArray(project.scenes)
      ) {
        return res.status(400).json({ error: 'بيانات المشروع غير مكتملة.' });
      }
      const saved = await saveUserProject(
        uid,
        email,
        project,
        id,
        req.user?.name ?? null,
        req.user?.picture ?? null
      );
      return res.json({ project: saved });
    } catch (err) {
      console.error('Error in POST /api/projects:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حفظ المشروع.',
      });
    }
  });

  // Explicit PUT /api/projects/:id update endpoint (owner-verified)
  app.put('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      const projectId = Number(req.params.id);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({ error: 'معرف المشروع غير صالح.' });
      }
      const existing = await getUserProjectById(uid, projectId);
      if (!existing) {
        return res.status(404).json({ error: 'المشروع غير موجود أو غير مملوك لهذا الحساب.' });
      }
      const { project } = req.body as { project?: ProjectState };
      if (!project || typeof project !== 'object' || !project.brand || !Array.isArray(project.scenes)) {
        return res.status(400).json({ error: 'بيانات المشروع غير مكتملة.' });
      }
      const saved = await saveUserProject(
        uid,
        email,
        project,
        projectId,
        req.user?.name ?? null,
        req.user?.picture ?? null
      );
      return res.json({ project: saved });
    } catch (err) {
      console.error('Error in PUT /api/projects/:id:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحديث المشروع.',
      });
    }
  });

  // Delete a saved project owned by the authenticated user
  app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      const projectId = Number(req.params.id);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({ error: 'معرف المشروع غير صالح.' });
      }
      const deleted = await deleteUserProject(uid, projectId);
      if (!deleted) {
        return res.status(404).json({ error: 'المشروع غير موجود.' });
      }
      return res.json({ ok: true });
    } catch (err) {
      console.error('Error in DELETE /api/projects/:id:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر حذف المشروع.',
      });
    }
  });

  // Guarantee JSON error responses for all /api/* routes (never fall through to HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'مسار الخدمة المطلوب غير موجود.' });
  });

  app.use(
    '/api',
    (
      err: { status?: number; type?: string; message?: string },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        return res.status(413).json({
          error: 'حجم الملفات أو الصورة المرجعية كبير جداً (الحد الأقصى 20 ميجابايت).',
        });
      }
      const status = typeof err?.status === 'number' && err.status >= 400 ? err.status : 500;
      return res.status(status).json({
        error: err?.message || 'حدث خطأ غير متوقع في الخادم.',
      });
    }
  );

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AFH AI Workspace running on http://localhost:${PORT}`);
  });
}

startServer();
