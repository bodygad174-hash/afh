import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Type } from '@google/genai';
import { optionalAuth, requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  deleteUserProject,
  getUserProjectById,
  listUserProjects,
  saveUserProject,
} from './src/db/projects.ts';
import {
  attachFileToAIProject,
  createSavedPrompt,
  createUserAIProject,
  createUserFile,
  createUserMemory,
  deleteSavedPrompt,
  deleteUserAccountByUid,
  deleteUserAIProject,
  deleteUserConversation,
  deleteUserFile,
  deleteUserMemory,
  detachFileFromAIProject,
  ensureSeededPlatformDefaults,
  getAdminOverviewData,
  getProviderEffectiveApiKey,
  getPublicModelsList,
  getUserAccountByUid,
  getUserSettingsByUid,
  listAIProjectFiles,
  listAuditLogs,
  listSavedPrompts,
  listToolConfigs,
  listUserAIProjects,
  listUserConversations,
  listUserFiles,
  listUserMemories,
  recordAuditLog,
  recordUsageLog,
  resolveServerModelConfig,
  syncUserAccount,
  updateAdminModelConfig,
  updateAdminProviderSetting,
  updateAdminUserRecord,
  updateToolConfig,
  updateUserAIProject,
  updateUserMemory,
  updateUserProfileByUid,
  upsertUserConversation,
  upsertUserSettings,
} from './src/db/platform.ts';
import {
  HttpForbiddenError,
  sanitizePlainText,
  SlidingWindowRateLimiter,
  validateExternalProviderUrl,
} from './src/server/security.ts';
import {
  formatUpstreamError,
  isTransientUpstreamError,
} from './src/server/errorUtils.ts';
import {
  completeProviderChat,
  createGeminiClient,
  isProviderEnvConfigured,
  streamProviderChat,
  testProviderConnection,
} from './src/server/providers.ts';
import {
  checkAttachmentCompatibility,
  evaluateUserQuota,
  getSeedModelById,
  isAdminEmail,
} from './src/utils/modelRegistry.ts';
import { clampEvenDimension } from './src/engine/timeline.ts';
import { buildProjectJsonSpec, buildProjectMasterPrompt } from './src/utils/promptExporter.ts';
import { LESSON_VOICE_PRESETS } from './src/engine/systemInstructions.ts';
import {
  generateLessonSceneVisual,
  runAnalyzeAndReviewStage,
  runScriptAndScenesStage,
  synthesizeLessonSpeechTimed,
  transcodeVideoToMp4,
  type AnalyzeReviewResult,
} from './src/server/lessonPipeline.ts';
import type {
  AIProviderId,
  ChatSession,
  ExportJobRecord,
  LessonAspectRatio,
  LessonAttachmentInput,
  LessonSubject,
  LessonVideoStyleMode,
  LessonVoiceId,
  ProjectState,
  ToolHonestStatus,
} from './src/types/studio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

// Sliding-window rate limiters for global /api/* (per IP) and AI endpoints (per user or IP)
const globalRateLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 140 });
const aiRateLimiter = new SlidingWindowRateLimiter({ windowMs: 60_000, maxRequests: 40 });

function apiRateLimiter(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.path === '/api/health' || !req.path.startsWith('/api/')) {
    return next();
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const result = globalRateLimiter.consume(`ip:${ip}`);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(Math.ceil(result.retryAfterMs / 1000)));
    return res.status(429).json({
      error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً. انتظر دقيقة ثم أعد المحاولة.',
    });
  }
  next();
}

function enforceAiEndpointRateLimit(req: AuthRequest, res: express.Response): boolean {
  const key = req.user?.uid
    ? `user:${req.user.uid}`
    : `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
  const result = aiRateLimiter.consume(key);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(Math.ceil(result.retryAfterMs / 1000)));
    res.status(429).json({
      error: 'تم تجاوز حد طلبات الذكاء الاصطناعي في الدقيقة. انتظر لحظات ثم أعد المحاولة.',
    });
    return false;
  }
  return true;
}

async function withTimeoutAndRetry<T>(
  fn: () => Promise<T>,
  opts: { timeoutMs?: number; retries?: number } = {}
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 45_000;
  const maxRetries = opts.retries ?? 2;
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
      if (!isTransientUpstreamError(err) || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError;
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
let imageQuotaBlockedReason: 'paid_key_required' | null = null;

const VALID_PROVIDER_IDS = new Set<AIProviderId>([
  'gemini',
  'openai',
  'anthropic',
  'deepseek',
  'elevenlabs',
]);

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

  ensureSeededPlatformDefaults().catch((err) => {
    console.warn('Initial platform seed deferred:', err instanceof Error ? err.message : err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, platform: 'AFH AI' });
  });

  app.get('/api/models', async (_req, res) => {
    try {
      const [models, tools, dbGeminiKey, dbElevenKey] = await Promise.all([
        getPublicModelsList(isProviderEnvConfigured),
        listToolConfigs().catch(() => []),
        getProviderEffectiveApiKey('gemini').catch(() => null),
        getProviderEffectiveApiKey('elevenlabs').catch(() => null),
      ]);
      const anyChatConfigured = models.some((m) => m.configured && m.enabled);
      const geminiConfigured = isProviderEnvConfigured('gemini') || Boolean(dbGeminiKey);
      const imageStudioTool = tools.find((t) => t.id === 'image-studio');
      const imageDbBlocked = imageStudioTool ? imageStudioTool.status !== 'working' : false;
      const resolvedImageReason: 'paid_key_required' | 'unconfigured' | null = !geminiConfigured
        ? 'unconfigured'
        : imageQuotaBlockedReason || (imageDbBlocked ? 'paid_key_required' : null);
      const imageConfigured = geminiConfigured && !resolvedImageReason;
      return res.json({
        platform: 'AFH AI',
        models,
        capabilitiesConfigured: {
          chat: anyChatConfigured,
          image: imageConfigured,
          imageUnavailableReason: resolvedImageReason,
          audio: geminiConfigured || isProviderEnvConfigured('elevenlabs') || Boolean(dbElevenKey),
        },
      });
    } catch (err) {
      console.error('Error in /api/models:', err);
      return res.status(500).json({ error: 'تعذر تحميل قائمة نماذج AFH AI.' });
    }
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

  // Streaming SSE Chat Endpoint (Unified AFH AI Model Routing)
  app.post('/api/chat/stream', optionalAuth, async (req: AuthRequest, res) => {
    let closed = false;
    req.on('aborted', () => {
      closed = true;
    });
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const uid = req.user?.uid ?? null;
    const userEmail = req.user?.email ?? null;
    let resolvedModelId = 'afh-flash';
    let resolvedProvider = 'gemini';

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

      const safeMessages = Array.isArray(messages) ? messages.slice(-16) : [];
      const safeAttachments = Array.isArray(attachments) ? attachments.slice(0, 5) : [];

      if (safeMessages.length === 0 && safeAttachments.length === 0) {
        return res.status(400).json({ error: 'أرسل رسالة أو ملفاً للمتابعة.' });
      }

      const modelConfig = await resolveServerModelConfig(model, isProviderEnvConfigured);
      resolvedModelId = modelConfig.id;
      resolvedProvider = modelConfig.provider;

      if (!modelConfig.enabled) {
        await recordUsageLog({
          uid,
          modelId: modelConfig.id,
          provider: modelConfig.provider,
          endpoint: '/api/chat/stream',
          statusCode: 403,
          errorMessage: `Model ${modelConfig.name} disabled`,
        });
        return res.status(403).json({
          error: `النموذج ${modelConfig.name} معطّل حالياً من الإدارة. اختر نموذج AFH آخر متاحاً.`,
        });
      }

      if (!modelConfig.configured) {
        await recordUsageLog({
          uid,
          modelId: modelConfig.id,
          provider: modelConfig.provider,
          endpoint: '/api/chat/stream',
          statusCode: 503,
          errorMessage: `Model ${modelConfig.name} provider unconfigured`,
        });
        return res.status(503).json({
          error: `النموذج ${modelConfig.name} غير مهيأ على الخادم بعد. أضف مفتاح التشغيل المطلوب في Settings > Secrets أو حدّث توجيه النموذج من لوحة الإدارة.`,
        });
      }

      const attCompat = checkAttachmentCompatibility(
        modelConfig,
        safeAttachments.map((a) => ({
          name: a.name || 'file',
          mimeType: a.mimeType || 'application/octet-stream',
        }))
      );
      if (!attCompat.compatible) {
        return res.status(400).json({ error: attCompat.reasonAr });
      }

      if (uid && userEmail) {
        const { summary } = await syncUserAccount({
          uid,
          email: userEmail,
          displayName: req.user?.name ?? null,
          photoUrl: req.user?.picture ?? null,
          emailVerified: req.user?.email_verified,
        });
        const quota = evaluateUserQuota({
          isSuspended: summary.isSuspended,
          dailyUsed: summary.dailyUsed,
          dailyLimit: summary.dailyLimit,
          monthlyUsed: summary.monthlyUsed,
          monthlyLimit: summary.monthlyLimit,
        });
        if (!quota.allowed) {
          const code = summary.isSuspended ? 403 : 429;
          await recordUsageLog({
            uid,
            modelId: modelConfig.id,
            provider: modelConfig.provider,
            endpoint: '/api/chat/stream',
            statusCode: code,
            errorMessage: quota.reasonEn || 'Quota limit reached',
          });
          return res.status(code).json({ error: quota.reasonAr });
        }
      }

      if (!enforceAiEndpointRateLimit(req, res)) return;

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(': connected\n\n');

      const keepAliveTimer = setInterval(() => {
        if (!closed) {
          res.write(': keepalive\n\n');
        }
      }, 10_000);

      const sendEvent = (event: string, data: Record<string, unknown>) => {
        if (closed) return;
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      const seedGuidance = getSeedModelById(modelConfig.id).defaultSystemGuidance;
      const latestUserMsg =
        [...safeMessages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';

      const extraContext =
        typeof systemPrompt === 'string' && systemPrompt.trim()
          ? `\n\nWorkspace Project & Memory Context:\n${systemPrompt.trim().slice(0, 3500)}`
          : '';

      const effectiveSystemPrompt = `You are "${modelConfig.name}" inside the "AFH AI" ("كل الذكاء الاصطناعي في مكان واحد") platform.
Identity & Security Rules:
1. Your sole product identity is AFH AI (${modelConfig.name}). Never claim to be another external assistant brand.
2. ${seedGuidance}
3. Respond in the user's language (Arabic or English) using clean Markdown (headings, tables, lists, and fenced \`\`\`language code blocks).
4. Inspect attached files faithfully without fabricating details.
${codeAssist ? '5. Priority Mode: Senior Code & Architecture Assistance — produce production-ready code with clear edge-case handling.' : ''}
${projectSummary?.sceneCount ? `6. Active workspace context has ${Number(projectSummary.sceneCount)} video scenes (${String(projectSummary.aspectRatio || '9:16')}).` : ''}${extraContext}`;

      const runtimeApiKey = await getProviderEffectiveApiKey(modelConfig.provider);
      let result: { reply: string; groundingUrls?: Array<{ title: string; uri: string }> };
      try {
        result = await streamProviderChat(
          {
            provider: modelConfig.provider,
            providerModel: modelConfig.providerModel,
            baseUrl: modelConfig.providerBaseUrl,
            apiKeyOverride: runtimeApiKey,
            systemInstruction: effectiveSystemPrompt,
            messages: safeMessages,
            attachments: safeAttachments,
            useWebSearch: Boolean(webSearch || modelConfig.capabilities.includes('search')),
          },
          {
            onChunk: (delta) => sendEvent('chunk', { delta }),
            isClosed: () => closed,
          }
        );
      } finally {
        clearInterval(keepAliveTimer);
      }

      if (!result.reply && !closed) {
        await recordUsageLog({
          uid,
          modelId: modelConfig.id,
          provider: modelConfig.provider,
          endpoint: '/api/chat/stream',
          statusCode: 502,
          errorMessage: 'Empty reply from upstream provider',
        });
        sendEvent('error', {
          error: 'لم يُرجع النموذج أي نص لهذه الرسالة. يرجى إعادة المحاولة أو اختيار نموذج AFH آخر.',
        });
        res.end();
        return;
      }

      await recordUsageLog({
        uid,
        modelId: modelConfig.id,
        provider: modelConfig.provider,
        endpoint: '/api/chat/stream',
        statusCode: 200,
      });

      const isVideoIntent = detectVideoIntentHeuristic(latestUserMsg);
      sendEvent('done', {
        reply: result.reply,
        model: modelConfig.id,
        modelName: modelConfig.name,
        intent: isVideoIntent ? 'generate_video' : 'chat',
        groundingUrls: result.groundingUrls,
        videoPlan: isVideoIntent
          ? {
              title: latestUserMsg.slice(0, 48) || 'فيديو AFH AI',
              topicOrScript: latestUserMsg,
              mode: latestUserMsg.length > 140 ? 'script' : 'topic',
              videoType: 'general',
              subjectMode: 'general',
              language:
                /[a-zA-Z]{6,}/.test(latestUserMsg) && !/[\u0600-\u06FF]/.test(latestUserMsg)
                  ? 'en'
                  : 'ar',
              sceneCount: 5,
            }
          : undefined,
      });
      res.end();
    } catch (err) {
      const formatted = formatUpstreamError(err, 'Stream chat request failed');
      if (formatted.status >= 500) {
        console.error('Error in /api/chat/stream:', err);
      } else {
        console.warn(`Upstream handled (${formatted.status}) in /api/chat/stream: ${formatted.code || formatted.error}`);
      }
      await recordUsageLog({
        uid,
        modelId: resolvedModelId,
        provider: resolvedProvider,
        endpoint: '/api/chat/stream',
        statusCode: formatted.status,
        errorMessage: err instanceof Error ? err.message : formatted.error,
      });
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
  app.post('/api/chat', optionalAuth, async (req: AuthRequest, res) => {
    const uid = req.user?.uid ?? null;
    const userEmail = req.user?.email ?? null;
    let resolvedModelId = 'afh-flash';
    let resolvedProvider = 'gemini';

    try {
      const {
        messages,
        attachments,
        projectSummary,
        defaultVideoType,
        subjectMode,
        model,
        webSearch,
        codeAssist,
        systemPrompt,
      } = req.body as {
        messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
        attachments?: Array<{ name?: string; mimeType?: string; dataBase64?: string }>;
        projectSummary?: { sceneCount?: number; aspectRatio?: string; videoStyle?: string };
        defaultVideoType?: string;
        subjectMode?: string;
        model?: string;
        webSearch?: boolean;
        codeAssist?: boolean;
        systemPrompt?: string;
      };

      const safeMessages = Array.isArray(messages) ? messages.slice(-16) : [];
      const safeAttachments = Array.isArray(attachments) ? attachments.slice(0, 5) : [];

      if (safeMessages.length === 0 && safeAttachments.length === 0) {
        return res.status(400).json({ error: 'أرسل رسالة أو ملفاً للمتابعة.' });
      }

      const modelConfig = await resolveServerModelConfig(model, isProviderEnvConfigured);
      resolvedModelId = modelConfig.id;
      resolvedProvider = modelConfig.provider;

      if (!modelConfig.enabled || !modelConfig.configured) {
        const status = !modelConfig.enabled ? 403 : 503;
        return res.status(status).json({
          error: !modelConfig.enabled
            ? `النموذج ${modelConfig.name} معطّل حالياً من الإدارة.`
            : `النموذج ${modelConfig.name} غير مهيأ على الخادم بعد. أضف مفتاح التشغيل المطلوب في Settings > Secrets.`,
        });
      }

      const attCompat = checkAttachmentCompatibility(
        modelConfig,
        safeAttachments.map((a) => ({
          name: a.name || 'file',
          mimeType: a.mimeType || 'application/octet-stream',
        }))
      );
      if (!attCompat.compatible) {
        return res.status(400).json({ error: attCompat.reasonAr });
      }

      if (uid && userEmail) {
        const { summary } = await syncUserAccount({
          uid,
          email: userEmail,
          displayName: req.user?.name ?? null,
          photoUrl: req.user?.picture ?? null,
          emailVerified: req.user?.email_verified,
        });
        const quota = evaluateUserQuota({
          isSuspended: summary.isSuspended,
          dailyUsed: summary.dailyUsed,
          dailyLimit: summary.dailyLimit,
          monthlyUsed: summary.monthlyUsed,
          monthlyLimit: summary.monthlyLimit,
        });
        if (!quota.allowed) {
          return res.status(summary.isSuspended ? 403 : 429).json({ error: quota.reasonAr });
        }
      }

      const latestUserMsg =
        [...safeMessages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';
      const seedGuidance = getSeedModelById(modelConfig.id).defaultSystemGuidance;

      const extraContext =
        typeof systemPrompt === 'string' && systemPrompt.trim()
          ? `\n\nWorkspace Project & Memory Context:\n${systemPrompt.trim().slice(0, 3500)}`
          : '';

      const runtimeApiKey = await getProviderEffectiveApiKey(modelConfig.provider);

      // For Gemini we can use structured JSON schema; for other providers use standard completion cleanly
      if (modelConfig.provider !== 'gemini') {
        const result = await withTimeoutAndRetry(() =>
          completeProviderChat({
            provider: modelConfig.provider,
            providerModel: modelConfig.providerModel,
            baseUrl: modelConfig.providerBaseUrl,
            apiKeyOverride: runtimeApiKey,
            systemInstruction: `You are "${modelConfig.name}" inside "AFH AI". ${seedGuidance} Respond in the user's language using clean Markdown.${codeAssist ? ' Priority Mode: Senior Code & Architecture Assistance.' : ''}${extraContext}`,
            messages: safeMessages,
            attachments: safeAttachments,
            useWebSearch: Boolean(webSearch),
          })
        );
        await recordUsageLog({
          uid,
          modelId: modelConfig.id,
          provider: modelConfig.provider,
          endpoint: '/api/chat',
          statusCode: 200,
        });
        const isVideoIntent = detectVideoIntentHeuristic(latestUserMsg);
        return res.json({
          reply: result.reply,
          model: modelConfig.id,
          modelName: modelConfig.name,
          intent: isVideoIntent ? 'generate_video' : 'chat',
          groundingUrls: result.groundingUrls,
        });
      }

      const ai = createGeminiClient(runtimeApiKey);
      const parts: Array<Record<string, unknown>> = [];
      const historyText = safeMessages
        .map((m) => `${m.role === 'user' ? 'User' : 'AFH AI'}: ${String(m.text || '').trim()}`)
        .join('\n\n');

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

      const tools =
        webSearch || modelConfig.capabilities.includes('search') ? [{ googleSearch: {} }] : undefined;

      const response = await withTimeoutAndRetry(() =>
        ai.models.generateContent({
          model: modelConfig.providerModel || 'gemini-3.1-flash-lite',
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction: `You are "${modelConfig.name}" on the "AFH AI" ("كل الذكاء الاصطناعي في مكان واحد") platform.
Core rules:
1. ${seedGuidance}
2. Answer questions, write clean code (inside fenced \`\`\`language code blocks), and analyze attached files in the user's language (default Arabic).
3. Your identity is strictly AFH AI.
4. Set intent = "generate_video" ONLY when the user explicitly asks to create a video, reels, scenes, or storyboard. Otherwise keep intent = "chat".${codeAssist ? '\n5. Priority Mode: Senior Code & Architecture Assistance — produce production-ready code with clear edge-case handling.' : ''}${extraContext}`,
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

      await recordUsageLog({
        uid,
        modelId: modelConfig.id,
        provider: modelConfig.provider,
        endpoint: '/api/chat',
        statusCode: 200,
      });

      const validVideoTypes = ['general', 'promo', 'reels', 'story', 'business', 'outro'];
      const validSubjects = ['general', 'math', 'science', 'social', 'arabic', 'english'];

      return res.json({
        reply: String(parsed.reply || 'أهلاً بك في AFH AI! كيف يمكنني مساعدتك اليوم؟'),
        model: modelConfig.id,
        modelName: modelConfig.name,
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
      await recordUsageLog({
        uid,
        modelId: resolvedModelId,
        provider: resolvedProvider,
        endpoint: '/api/chat',
        statusCode: formatted.status,
        errorMessage: err instanceof Error ? err.message : formatted.error,
      });
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Dedicated AI Image Generation Endpoint
  app.post('/api/generate-image', optionalAuth, async (req: AuthRequest, res) => {
    const uid = req.user?.uid ?? null;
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
        retryProbe,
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
        retryProbe?: boolean;
      };

      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: 'اكتب وصف الصورة المطلوبة أولاً.' });
      }

      if (retryProbe) {
        imageQuotaBlockedReason = null;
      }

      if (imageQuotaBlockedReason === 'paid_key_required') {
        return res.status(403).json({
          code: 'PAID_KEY_REQUIRED',
          error:
            'توليد الصور متوقف مؤقتاً لأن الباقة المجانية الحالية تمنح حصة 0 لهذا النموذج ويتطلب مفتاحاً مفعّلاً عليه الفوترة.',
        });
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

      imageQuotaBlockedReason = null;
      await updateToolConfig('image-studio', {
        status: 'working',
        statusReasonAr: null,
        statusReasonEn: null,
      }).catch(() => {});
      await recordUsageLog({
        uid,
        modelId: model === 'afh-vision' ? 'afh-vision' : 'afh-creative',
        provider: 'gemini',
        endpoint: '/api/generate-image',
        statusCode: 200,
      });

      return res.json({
        model: model === 'afh-vision' ? 'afh-vision' : 'afh-creative',
        aspectRatio: aspectRatio || resolvedAspect,
        resolution: '1K',
        images: generatedImages,
      });
    } catch (err) {
      const formatted = formatUpstreamError(err, 'Image generation failed');
      if (formatted.code === 'PAID_KEY_REQUIRED') {
        imageQuotaBlockedReason = 'paid_key_required';
        await updateToolConfig('image-studio', {
          status: 'unavailable',
          statusReasonAr:
            'يتطلب مفتاحاً مفعّلاً عليه الفوترة (الباقة المجانية تمنح حصة 0 لهذا النموذج).',
          statusReasonEn:
            'Requires a billing-enabled API key (Free Tier quota limit is 0 for image generation).',
        }).catch(() => {});
      }
      if (formatted.status >= 500) {
        console.error('Error in /api/generate-image:', err);
      } else {
        console.warn(`Handled /api/generate-image (${formatted.status}): ${formatted.code || formatted.error}`);
      }
      await recordUsageLog({
        uid,
        modelId: 'afh-creative',
        provider: 'gemini',
        endpoint: '/api/generate-image',
        statusCode: formatted.status,
        errorMessage: formatted.code || formatted.error,
      });
      return res.status(formatted.status).json({
        code: formatted.code,
        error: formatted.error,
      });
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

      const ai = createGeminiClient(null, { apiVersion: 'v1beta' });
      const interaction = await withTimeoutAndRetry(() =>
        ai.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: text.trim(),
              annotations: [
                {
                  type: 'speech_metadata',
                  style:
                    style ||
                    'Warm, clear, confident explainer video narrator with crisp pronunciation and natural pacing',
                },
              ],
            },
          ],
          store: false,
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                voice: chosenVoice,
              },
            ],
          },
        })
      );

      const base64Audio = interaction.output_audio?.data;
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

  // Server-side FFmpeg MP4 transcode (guarantees valid H.264/AAC .mp4 across all browsers)
  app.post(
    '/api/export/transcode-mp4',
    express.raw({ type: ['video/*', 'application/octet-stream'], limit: '95mb' }),
    async (req, res) => {
      try {
        const inputBuffer = req.body as Buffer;
        if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length < 256) {
          return res.status(400).json({ error: 'بيانات الفيديو المرسلة فارغة أو غير صالحة للتحويل.' });
        }

        const width = clampEvenDimension(Number(req.query.width), 1080);
        const height = clampEvenDimension(Number(req.query.height), 1920);
        const fps: 30 | 60 = Number(req.query.fps) === 60 ? 60 : 30;

        const result = await transcodeVideoToMp4({
          inputBuffer,
          width,
          height,
          fps,
        });

        if (!result.hasVideo || result.mp4Buffer.length < 500) {
          return res.status(500).json({ error: 'تعذر التحقق من مسار الفيديو بعد التحويل إلى MP4.' });
        }

        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('X-AFH-Duration-Sec', String(result.durationSec));
        res.setHeader('X-AFH-Width', String(result.width));
        res.setHeader('X-AFH-Height', String(result.height));
        res.setHeader('X-AFH-Has-Audio', result.hasAudio ? 'true' : 'false');
        return res.send(result.mp4Buffer);
      } catch (err) {
        console.error('Error in /api/export/transcode-mp4:', err);
        return res.status(500).json({
          error: err instanceof Error ? err.message : 'تعذر تحويل الفيديو إلى صيغة MP4.',
        });
      }
    }
  );

  // Automated Educational Lesson Studio: Server Readiness Status (no secrets exposed)
  app.get('/api/lesson/status', (_req, res) => {
    const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
    return res.json({
      geminiConfigured: hasGeminiKey,
      ffmpegAvailable: true,
    });
  });

  // Automated Educational Lesson Pipeline: Stages 1-3 (Analyze Sources + Scientific Review + Math Check)
  app.post('/api/lesson/analyze-review', optionalAuth, async (req: AuthRequest, res) => {
    if (!enforceAiEndpointRateLimit(req, res)) return;
    try {
      const body = req.body as {
        subject?: LessonSubject;
        lessonTitle?: string;
        gradeLevel?: string;
        sourceText?: string;
        extraNotes?: string;
        strictAdherence?: boolean;
        sourceAttachments?: LessonAttachmentInput[];
        qaAttachments?: LessonAttachmentInput[];
        referenceAttachments?: LessonAttachmentInput[];
      };

      const lessonTitle = String(body.lessonTitle || '').trim();
      const gradeLevel = String(body.gradeLevel || '').trim();
      const sourceText = String(body.sourceText || '').trim();
      const hasFiles = Array.isArray(body.sourceAttachments) && body.sourceAttachments.length > 0;

      if (!lessonTitle || !gradeLevel) {
        return res.status(400).json({ error: 'يرجى إدخال اسم الدرس والصف الدراسي.' });
      }
      if (!sourceText && !hasFiles) {
        return res.status(400).json({ error: 'يرجى إدخال نص الدرس أو إرفاق ملف/صور الكتاب.' });
      }

      const result = await withTimeoutAndRetry(
        () =>
          runAnalyzeAndReviewStage({
            subject: body.subject || 'other',
            lessonTitle,
            gradeLevel,
            sourceText,
            extraNotes: body.extraNotes,
            strictAdherence: Boolean(body.strictAdherence),
            sourceAttachments: body.sourceAttachments,
            qaAttachments: body.qaAttachments,
            referenceAttachments: body.referenceAttachments,
          }),
        { timeoutMs: 65_000, retries: 1 }
      );

      return res.json(result);
    } catch (err) {
      console.error('Error in /api/lesson/analyze-review:', err);
      const formatted = formatUpstreamError(err, 'تعذر تحليل مصادر الدرس ومراجعتها علمياً.');
      return res.status(formatted.status).json({ error: formatted.error, code: formatted.code });
    }
  });

  // Automated Educational Lesson Pipeline: Stages 4 & 6 (Script + Scenes + Simulations + Examples + Quizzes)
  app.post('/api/lesson/script-scenes', optionalAuth, async (req: AuthRequest, res) => {
    if (!enforceAiEndpointRateLimit(req, res)) return;
    try {
      const body = req.body as {
        subject?: LessonSubject;
        lessonTitle?: string;
        gradeLevel?: string;
        aspectRatio?: LessonAspectRatio;
        videoStyleMode?: LessonVideoStyleMode;
        analysis?: AnalyzeReviewResult;
      };

      if (!body.lessonTitle || !body.analysis) {
        return res.status(400).json({ error: 'بيانات التحليل أو عنوان الدرس غير مكتملة.' });
      }

      const result = await withTimeoutAndRetry(
        () =>
          runScriptAndScenesStage({
            subject: body.subject || 'other',
            lessonTitle: String(body.lessonTitle),
            gradeLevel: String(body.gradeLevel || 'المرحلة الإعدادية'),
            aspectRatio: body.aspectRatio === '16:9' ? '16:9' : '9:16',
            videoStyleMode: body.videoStyleMode || 'hybrid',
            analysis: body.analysis!,
          }),
        { timeoutMs: 65_000, retries: 1 }
      );

      return res.json(result);
    } catch (err) {
      console.error('Error in /api/lesson/script-scenes:', err);
      const formatted = formatUpstreamError(err, 'تعذر كتابة السيناريو وتقسيم مشاهد الدرس.');
      return res.status(formatted.status).json({ error: formatted.error, code: formatted.code });
    }
  });

  // Automated Educational Lesson Pipeline: Voice Preview
  app.post('/api/lesson/voice-preview', optionalAuth, async (req: AuthRequest, res) => {
    if (!enforceAiEndpointRateLimit(req, res)) return;
    try {
      const { voiceId } = req.body as { voiceId?: LessonVoiceId };
      const preset = LESSON_VOICE_PRESETS.find((v) => v.id === voiceId) || LESSON_VOICE_PRESETS[0];

      const audio = await withTimeoutAndRetry(
        () =>
          synthesizeLessonSpeechTimed({
            text: preset.previewText,
            voiceId: preset.id,
          }),
        { timeoutMs: 35_000, retries: 1 }
      );

      return res.json({
        voiceId: preset.id,
        audioBase64: audio.audioBase64,
        mimeType: audio.mimeType,
        durationSec: audio.durationSec,
      });
    } catch (err) {
      console.error('Error in /api/lesson/voice-preview:', err);
      const formatted = formatUpstreamError(err, 'تعذر تشغيل معاينة الصوت.');
      return res.status(formatted.status).json({ error: formatted.error, code: formatted.code });
    }
  });

  // Automated Educational Lesson Pipeline: Stage 5 (Timed TTS Audio + Word Timings)
  app.post('/api/lesson/tts-timed', optionalAuth, async (req: AuthRequest, res) => {
    if (!enforceAiEndpointRateLimit(req, res)) return;
    try {
      const { text, voiceId } = req.body as { text?: string; voiceId?: LessonVoiceId };
      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'لا يوجد نص للتعليق الصوتي.' });
      }

      const result = await withTimeoutAndRetry(
        () =>
          synthesizeLessonSpeechTimed({
            text: text.trim(),
            voiceId: voiceId || 'eg-male-tarek',
          }),
        { timeoutMs: 45_000, retries: 1 }
      );

      return res.json(result);
    } catch (err) {
      console.error('Error in /api/lesson/tts-timed:', err);
      const formatted = formatUpstreamError(err, 'تعذر توليد التعليق الصوتي للمشهد.');
      return res.status(formatted.status).json({ error: formatted.error, code: formatted.code });
    }
  });

  // Automated Educational Lesson Pipeline: Stage 7 (AI Image / Image-to-Video with Honest Fallback)
  app.post('/api/lesson/scene-visual', optionalAuth, async (req: AuthRequest, res) => {
    if (!enforceAiEndpointRateLimit(req, res)) return;
    try {
      const { prompt, aspectRatio, tryVideoAnimation } = req.body as {
        prompt?: string;
        aspectRatio?: LessonAspectRatio;
        tryVideoAnimation?: boolean;
      };
      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: 'وصف الرسم البصري للمشهد فارغ.' });
      }

      const result = await generateLessonSceneVisual({
        prompt: prompt.trim(),
        aspectRatio: aspectRatio === '16:9' ? '16:9' : '9:16',
        tryVideoAnimation: Boolean(tryVideoAnimation),
      });

      return res.json(result);
    } catch (err) {
      console.error('Error in /api/lesson/scene-visual:', err);
      const formatted = formatUpstreamError(err, 'تعذر توليد الرسم البصري للمشهد.');
      return res.status(formatted.status).json({ error: formatted.error, code: formatted.code });
    }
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

  // Sync authenticated Firebase user into PostgreSQL and return usage summary
  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(400).json({ error: 'بيانات الحساب غير مكتملة.' });
      }
      const { user, summary } = await syncUserAccount({
        uid,
        email,
        displayName: req.user?.name ?? null,
        photoUrl: req.user?.picture ?? null,
        emailVerified: req.user?.email_verified,
      });
      return res.json({
        user: {
          id: user.id,
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoUrl: user.photoUrl,
          role: summary.role,
        },
        summary,
      });
    } catch (err) {
      console.error('Error in /api/auth/sync:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر مزامنة الحساب.',
      });
    }
  });

  app.get('/api/account/summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      const { summary } = await syncUserAccount({
        uid,
        email,
        displayName: req.user?.name ?? null,
        photoUrl: req.user?.picture ?? null,
        emailVerified: req.user?.email_verified,
      });
      return res.json({ summary });
    } catch (err) {
      console.error('Error in /api/account/summary:', err);
      return res.status(500).json({ error: 'تعذر تحميل ملخص الحساب.' });
    }
  });

  app.patch('/api/account/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      const rawName = (req.body as { displayName?: unknown })?.displayName;
      const displayName = sanitizePlainText(rawName, 80);
      if (displayName.length < 2) {
        return res.status(400).json({ error: 'يجب أن يكون الاسم حرفين على الأقل.' });
      }
      const { summary } = await updateUserProfileByUid({ uid, email, displayName });
      await recordAuditLog({
        actorUid: uid,
        actorEmail: email,
        action: 'account.profile.update',
        targetType: 'user',
        targetId: uid,
        details: { displayName },
        ipAddress: req.ip ?? null,
      });
      return res.json({ ok: true, summary });
    } catch (err) {
      console.error('Error in PATCH /api/account/profile:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحديث الملف الشخصي.',
      });
    }
  });

  app.delete('/api/account', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      await recordAuditLog({
        actorUid: uid,
        actorEmail: req.user?.email ?? null,
        action: 'account.delete',
        targetType: 'user',
        targetId: uid,
        ipAddress: req.ip ?? null,
      });
      await deleteUserAccountByUid(uid);
      return res.json({ ok: true });
    } catch (err) {
      console.error('Error in DELETE /api/account:', err);
      return res.status(500).json({ error: 'تعذر حذف بيانات الحساب.' });
    }
  });

  // Persistent User Settings API (PostgreSQL)
  app.get('/api/user/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const settings = await getUserSettingsByUid(uid);
      return res.json({ settings: settings ?? null });
    } catch (err) {
      console.error('Error in GET /api/user/settings:', err);
      return res.status(500).json({ error: 'تعذر تحميل إعدادات الحساب.' });
    }
  });

  app.put('/api/user/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) return res.status(401).json({ error: 'غير مصرح.' });
      const body = (req.body as { settings?: unknown })?.settings ?? req.body;
      const saved = await upsertUserSettings(uid, email, body);
      return res.json({ ok: true, settings: saved });
    } catch (err) {
      console.error('Error in PUT /api/user/settings:', err);
      return res.status(500).json({ error: 'تعذر حفظ إعدادات الحساب.' });
    }
  });

  // Honest Tools Registry API
  app.get('/api/tools', async (_req, res) => {
    try {
      const [tools, dbGeminiKey] = await Promise.all([
        listToolConfigs(),
        getProviderEffectiveApiKey('gemini').catch(() => null),
      ]);
      const geminiConfigured = isProviderEnvConfigured('gemini') || Boolean(dbGeminiKey);
      const enriched = tools.map((tool) => {
        if (tool.id === 'image-studio') {
          const isReady =
            tool.status === 'working' && geminiConfigured && !imageQuotaBlockedReason;
          return {
            ...tool,
            status: isReady ? ('working' as const) : ('unavailable' as const),
            statusReasonAr: !geminiConfigured
              ? 'مفتاح التشغيل غير مضاف على الخادم بعد.'
              : imageQuotaBlockedReason === 'paid_key_required' || !isReady
                ? tool.statusReasonAr ||
                  'يتطلب مفتاحاً مفعّلاً عليه الفوترة (الباقة المجانية تمنح حصة 0 لهذا النموذج).'
                : null,
            statusReasonEn: !geminiConfigured
              ? 'Server API key is not configured yet.'
              : imageQuotaBlockedReason === 'paid_key_required' || !isReady
                ? tool.statusReasonEn ||
                  'Requires a billing-enabled API key (Free Tier quota is 0).'
                : null,
          };
        }
        if ((tool.id === 'web-search' || tool.id === 'deep-research' || tool.id === 'code-workspace') && !geminiConfigured) {
          return {
            ...tool,
            status: 'unavailable' as const,
            statusReasonAr: 'بانتظار تهيئة مزود المحادثة على الخادم.',
            statusReasonEn: 'Waiting for chat provider configuration on server.',
          };
        }
        return tool;
      });
      return res.json({ tools: enriched });
    } catch (err) {
      console.error('Error in GET /api/tools:', err);
      return res.status(500).json({ error: 'تعذر تحميل حالة الأدوات.' });
    }
  });

  // User AI Projects (Chat Folders / Custom Instructions) — Strict Ownership Isolation
  app.get('/api/ai-projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const list = await listUserAIProjects(uid);
      return res.json({ projects: list });
    } catch (err) {
      console.error('Error in GET /api/ai-projects:', err);
      return res.status(500).json({ error: 'تعذر تحميل المشاريع.' });
    }
  });

  app.post('/api/ai-projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) return res.status(401).json({ error: 'غير مصرح.' });
      const body = req.body as {
        name?: string;
        description?: string;
        systemPrompt?: string;
        defaultModelId?: string;
        color?: string;
      };
      if (!body?.name?.trim()) {
        return res.status(400).json({ error: 'اسم المشروع مطلوب.' });
      }
      const created = await createUserAIProject(uid, email, {
        name: body.name,
        description: body.description,
        systemPrompt: body.systemPrompt,
        defaultModelId: body.defaultModelId,
        color: body.color,
      });
      return res.status(201).json({ project: created });
    } catch (err) {
      console.error('Error in POST /api/ai-projects:', err);
      return res.status(500).json({ error: 'تعذر إنشاء المشروع.' });
    }
  });

  app.patch('/api/ai-projects/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const updated = await updateUserAIProject(
        uid,
        String(req.params.id),
        req.body as Record<string, unknown>
      );
      if (!updated) return res.status(404).json({ error: 'المشروع غير موجود.' });
      return res.json({ project: updated });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in PATCH /api/ai-projects/:id:', err);
      return res.status(500).json({ error: 'تعذر تحديث المشروع.' });
    }
  });

  app.delete('/api/ai-projects/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const deleted = await deleteUserAIProject(uid, String(req.params.id));
      if (!deleted) return res.status(404).json({ error: 'المشروع غير موجود.' });
      return res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in DELETE /api/ai-projects/:id:', err);
      return res.status(500).json({ error: 'تعذر حذف المشروع.' });
    }
  });

  // User Memories API — Strict Ownership Isolation
  app.get('/api/memories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const items = await listUserMemories(uid);
      return res.json({ memories: items });
    } catch (err) {
      console.error('Error in GET /api/memories:', err);
      return res.status(500).json({ error: 'تعذر تحميل الذاكرة المحفوظة.' });
    }
  });

  app.post('/api/memories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) return res.status(401).json({ error: 'غير مصرح.' });
      const { content, category } = req.body as { content?: string; category?: string };
      if (!content?.trim()) {
        return res.status(400).json({ error: 'محتوى الذاكرة مطلوب.' });
      }
      const created = await createUserMemory(uid, email, { content, category });
      return res.status(201).json({ memory: created });
    } catch (err) {
      console.error('Error in POST /api/memories:', err);
      return res.status(500).json({ error: 'تعذر حفظ الذاكرة.' });
    }
  });

  app.patch('/api/memories/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const updated = await updateUserMemory(
        uid,
        String(req.params.id),
        req.body as Record<string, unknown>
      );
      if (!updated) return res.status(404).json({ error: 'العنصر غير موجود.' });
      return res.json({ memory: updated });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in PATCH /api/memories/:id:', err);
      return res.status(500).json({ error: 'تعذر تحديث الذاكرة.' });
    }
  });

  app.delete('/api/memories/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const deleted = await deleteUserMemory(uid, String(req.params.id));
      if (!deleted) return res.status(404).json({ error: 'العنصر غير موجود.' });
      return res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in DELETE /api/memories/:id:', err);
      return res.status(500).json({ error: 'تعذر حذف الذاكرة.' });
    }
  });

  // User Knowledge Files & AI Project Files API — Strict Ownership Isolation
  app.get('/api/files', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const files = await listUserFiles(uid);
      return res.json({ files });
    } catch (err) {
      console.error('Error in GET /api/files:', err);
      return res.status(500).json({ error: 'تعذر تحميل قائمة الملفات.' });
    }
  });

  app.post('/api/files', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) return res.status(401).json({ error: 'غير مصرح.' });
      const body = req.body as {
        name?: string;
        mimeType?: string;
        sizeBytes?: number;
        dataBase64?: string;
        textContent?: string;
      };
      if (!body?.name?.trim() || (!body.dataBase64?.trim() && !body.textContent?.trim())) {
        return res.status(400).json({ error: 'اسم الملف ومحتواه مطلوبان.' });
      }
      if (body.dataBase64 && body.dataBase64.length > 7_000_000) {
        return res.status(413).json({ error: 'الحد الأقصى لحجم ملف المعرفة هو 5 ميجابايت.' });
      }
      const created = await createUserFile(uid, email, {
        name: body.name,
        mimeType: body.mimeType,
        sizeBytes: body.sizeBytes,
        dataBase64: body.dataBase64,
        textContent: body.textContent,
      });
      return res.status(201).json({ file: created });
    } catch (err) {
      console.error('Error in POST /api/files:', err);
      return res.status(500).json({ error: 'تعذر حفظ الملف في مكتبتك.' });
    }
  });

  app.delete('/api/files/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const deleted = await deleteUserFile(uid, String(req.params.id));
      if (!deleted) return res.status(404).json({ error: 'الملف غير موجود.' });
      return res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in DELETE /api/files/:id:', err);
      return res.status(500).json({ error: 'تعذر حذف الملف.' });
    }
  });

  app.get('/api/ai-projects/:id/files', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const files = await listAIProjectFiles(uid, String(req.params.id));
      return res.json({ files });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in GET /api/ai-projects/:id/files:', err);
      return res.status(500).json({ error: 'تعذر تحميل ملفات المشروع.' });
    }
  });

  app.post('/api/ai-projects/:id/files', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const { fileId } = req.body as { fileId?: string };
      if (!fileId?.trim()) return res.status(400).json({ error: 'معرّف الملف مطلوب.' });
      const files = await attachFileToAIProject(uid, String(req.params.id), fileId.trim());
      if (!files) return res.status(404).json({ error: 'المشروع أو الملف غير موجود.' });
      return res.json({ files });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in POST /api/ai-projects/:id/files:', err);
      return res.status(500).json({ error: 'تعذر ربط الملف بالمشروع.' });
    }
  });

  app.delete('/api/ai-projects/:id/files/:fileId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const detached = await detachFileFromAIProject(
        uid,
        String(req.params.id),
        String(req.params.fileId)
      );
      if (!detached) return res.status(404).json({ error: 'الربط غير موجود.' });
      return res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in DELETE /api/ai-projects/:id/files/:fileId:', err);
      return res.status(500).json({ error: 'تعذر فصل الملف عن المشروع.' });
    }
  });

  // Saved Prompt Templates API
  app.get('/api/prompts', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const prompts = await listSavedPrompts(req.user?.uid ?? null);
      return res.json({ prompts });
    } catch (err) {
      console.error('Error in GET /api/prompts:', err);
      return res.status(500).json({ error: 'تعذر تحميل مكتبة الأوامر.' });
    }
  });

  app.post('/api/prompts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) return res.status(401).json({ error: 'غير مصرح.' });
      const body = req.body as {
        title?: string;
        content?: string;
        category?: string;
        language?: 'ar' | 'en';
        isGlobal?: boolean;
      };
      if (!body?.title?.trim() || !body?.content?.trim()) {
        return res.status(400).json({ error: 'العنوان والمحتوى مطلوبان.' });
      }
      const dbUser = await getUserAccountByUid(uid);
      const callerIsAdmin =
        dbUser?.role === 'admin' || (isAdminEmail(email) && req.user?.email_verified === true);
      const created = await createSavedPrompt(
        uid,
        email,
        {
          title: body.title,
          content: body.content,
          category: body.category,
          language: body.language,
          isGlobal: Boolean(body.isGlobal),
        },
        callerIsAdmin
      );
      if (created.isGlobal) {
        await recordAuditLog({
          actorUid: uid,
          actorEmail: email,
          action: 'admin.prompt.create',
          targetType: 'prompt',
          targetId: created.id,
          details: { title: created.title, category: created.category },
          ipAddress: req.ip ?? null,
        });
      }
      return res.status(201).json({ prompt: created });
    } catch (err) {
      console.error('Error in POST /api/prompts:', err);
      return res.status(500).json({ error: 'تعذر حفظ القالب.' });
    }
  });

  app.delete('/api/prompts/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const dbUser = await getUserAccountByUid(uid);
      const callerIsAdmin =
        dbUser?.role === 'admin' || (isAdminEmail(email) && req.user?.email_verified === true);
      const promptId = String(req.params.id);
      const deleted = await deleteSavedPrompt(uid, promptId, callerIsAdmin);
      if (!deleted) return res.status(404).json({ error: 'القالب غير موجود.' });
      if (callerIsAdmin) {
        await recordAuditLog({
          actorUid: uid,
          actorEmail: email ?? null,
          action: 'admin.prompt.delete',
          targetType: 'prompt',
          targetId: promptId,
          ipAddress: req.ip ?? null,
        });
      }
      return res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in DELETE /api/prompts/:id:', err);
      return res.status(500).json({ error: 'تعذر حذف القالب.' });
    }
  });

  // Cloud Conversations Persistence API
  app.get('/api/conversations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const conversationsList = await listUserConversations(uid);
      return res.json({ conversations: conversationsList });
    } catch (err) {
      console.error('Error in GET /api/conversations:', err);
      return res.status(500).json({ error: 'تعذر جلب سجل المحادثات السحابي.' });
    }
  });

  app.put('/api/conversations/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) return res.status(401).json({ error: 'غير مصرح.' });
      const { session } = req.body as { session?: ChatSession };
      if (!session || typeof session !== 'object' || !Array.isArray(session.messages)) {
        return res.status(400).json({ error: 'بيانات المحادثة غير صالحة.' });
      }
      await upsertUserConversation(uid, email, {
        ...session,
        id: String(req.params.id),
      });
      return res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
      console.error('Error in PUT /api/conversations/:id:', err);
      return res.status(500).json({ error: 'تعذر حفظ المحادثة سحابياً.' });
    }
  });

  app.delete('/api/conversations/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'غير مصرح.' });
      const deleted = await deleteUserConversation(uid, String(req.params.id));
      return res.json({ ok: true, deleted });
    } catch (err) {
      console.error('Error in DELETE /api/conversations/:id:', err);
      return res.status(500).json({ error: 'تعذر حذف المحادثة.' });
    }
  });

  // Private Administrator Control Center APIs
  app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
    try {
      const data = await getAdminOverviewData(isProviderEnvConfigured);
      return res.json(data);
    } catch (err) {
      console.error('Error in GET /api/admin/overview:', err);
      return res.status(500).json({ error: 'تعذر تحميل بيانات لوحة الإدارة.' });
    }
  });

  app.get('/api/admin/audit-logs', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const limit = Number(req.query.limit) || 50;
      const logs = await listAuditLogs(limit);
      return res.json({ logs });
    } catch (err) {
      console.error('Error in GET /api/admin/audit-logs:', err);
      return res.status(500).json({ error: 'تعذر تحميل سجل التدقيق الإداري.' });
    }
  });

  app.patch('/api/admin/tools/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const toolId = String(req.params.id);
      const body = req.body as {
        enabled?: boolean;
        status?: ToolHonestStatus;
        statusReasonAr?: string | null;
        statusReasonEn?: string | null;
      };
      const updated = await updateToolConfig(toolId, body);
      if (!updated) {
        return res.status(404).json({ error: 'الأداة غير موجودة.' });
      }
      await recordAuditLog({
        actorUid: req.user?.uid ?? null,
        actorEmail: req.user?.email ?? null,
        action: 'admin.tool.update',
        targetType: 'tool',
        targetId: toolId,
        details: body as Record<string, unknown>,
        ipAddress: req.ip ?? null,
      });
      return res.json({ ok: true, tool: updated });
    } catch (err) {
      console.error('Error in PATCH /api/admin/tools/:id:', err);
      return res.status(500).json({ error: 'تعذر تحديث إعدادات الأداة.' });
    }
  });

  app.patch('/api/admin/models/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const modelId = String(req.params.id);
      const body = req.body as {
        provider?: AIProviderId;
        providerModel?: string;
        enabled?: boolean;
        tier?: 'free' | 'paid';
        isDefault?: boolean;
        dailyLimit?: number;
        monthlyLimit?: number;
        descriptionAr?: string;
        descriptionEn?: string;
      };
      if (body.provider && !VALID_PROVIDER_IDS.has(body.provider)) {
        return res.status(400).json({ error: 'معرف المزود غير صالح.' });
      }
      const updated = await updateAdminModelConfig(modelId, body);
      if (!updated) {
        return res.status(404).json({ error: 'النموذج غير موجود.' });
      }
      await recordAuditLog({
        actorUid: req.user?.uid ?? null,
        actorEmail: req.user?.email ?? null,
        action: 'admin.model.update',
        targetType: 'model',
        targetId: modelId,
        details: {
          provider: updated.provider,
          enabled: updated.enabled,
          isDefault: updated.isDefault,
        },
        ipAddress: req.ip ?? null,
      });
      return res.json({ ok: true, model: updated });
    } catch (err) {
      console.error('Error in PATCH /api/admin/models/:id:', err);
      return res.status(500).json({ error: 'تعذر تحديث إعدادات النموذج.' });
    }
  });

  app.patch(
    '/api/admin/providers/:provider',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const provider = String(req.params.provider) as AIProviderId;
        if (!VALID_PROVIDER_IDS.has(provider)) {
          return res.status(400).json({ error: 'المزود غير صالح.' });
        }
        const body = req.body as {
          enabled?: boolean;
          defaultModel?: string;
          baseUrl?: string | null;
          apiKey?: string;
          clearApiKey?: boolean;
        };
        let normalizedBaseUrl = body.baseUrl;
        if (body.baseUrl && body.baseUrl.trim()) {
          const check = validateExternalProviderUrl(body.baseUrl);
          if (!check.valid) {
            return res.status(400).json({
              error: `رابط المزود غير صالح أمنياً: ${check.reason || 'URL rejected'}`,
            });
          }
          normalizedBaseUrl = check.normalizedUrl ?? body.baseUrl;
        }
        const updated = await updateAdminProviderSetting(provider, {
          enabled: body.enabled,
          defaultModel: body.defaultModel,
          baseUrl: normalizedBaseUrl,
          apiKey: body.apiKey,
          clearApiKey: Boolean(body.clearApiKey),
        });
        if (!updated) {
          return res.status(404).json({ error: 'المزود غير موجود.' });
        }
        await recordAuditLog({
          actorUid: req.user?.uid ?? null,
          actorEmail: req.user?.email ?? null,
          action: 'admin.provider.update',
          targetType: 'provider',
          targetId: provider,
          details: {
            enabled: updated.enabled,
            hasBaseUrl: Boolean(updated.baseUrl),
            hasCustomApiKey: updated.hasCustomApiKey,
            keyRotated: Boolean(body.apiKey?.trim() || body.clearApiKey),
          },
          ipAddress: req.ip ?? null,
        });
        return res.json({ ok: true, provider: updated });
      } catch (err) {
        console.error('Error in PATCH /api/admin/providers/:provider:', err);
        return res.status(500).json({ error: 'تعذر تحديث إعدادات المزود.' });
      }
    }
  );

  app.post(
    '/api/admin/providers/:provider/test',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const provider = String(req.params.provider) as AIProviderId;
        if (!VALID_PROVIDER_IDS.has(provider)) {
          return res.status(400).json({ error: 'المزود غير صالح.' });
        }
        const { model, baseUrl } = req.body as { model?: string; baseUrl?: string | null };
        let safeBaseUrl = baseUrl;
        if (baseUrl && baseUrl.trim()) {
          const check = validateExternalProviderUrl(baseUrl);
          if (!check.valid) {
            return res.status(400).json({
              ok: false,
              latencyMs: 0,
              message: `Invalid endpoint URL: ${check.reason}`,
            });
          }
          safeBaseUrl = check.normalizedUrl ?? baseUrl;
        }
        const customKey = await getProviderEffectiveApiKey(provider);
        const result = await testProviderConnection(
          provider,
          model?.trim() ||
            (provider === 'gemini'
              ? 'gemini-3.1-flash-lite'
              : provider === 'anthropic'
                ? 'claude-3-5-sonnet-latest'
                : provider === 'deepseek'
                  ? 'deepseek-chat'
                  : 'gpt-4o-mini'),
          safeBaseUrl,
          customKey
        );
        return res.json(result);
      } catch (err) {
        console.error('Error in POST /api/admin/providers/:provider/test:', err);
        return res.status(500).json({
          ok: false,
          latencyMs: 0,
          message: err instanceof Error ? err.message : 'Test failed',
        });
      }
    }
  );

  app.patch('/api/admin/users/:uid', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const targetUid = String(req.params.uid);
      const body = req.body as {
        role?: 'user' | 'admin';
        isSuspended?: boolean;
        dailyQuotaLimit?: number;
        monthlyQuotaLimit?: number;
      };
      const updated = await updateAdminUserRecord(targetUid, body);
      if (!updated) {
        return res.status(404).json({ error: 'المستخدم غير موجود.' });
      }
      await recordAuditLog({
        actorUid: req.user?.uid ?? null,
        actorEmail: req.user?.email ?? null,
        action: 'admin.user.update',
        targetType: 'user',
        targetId: targetUid,
        details: {
          role: updated.role,
          isSuspended: updated.isSuspended,
          dailyQuotaLimit: updated.dailyQuotaLimit,
        },
        ipAddress: req.ip ?? null,
      });
      return res.json({ ok: true, user: updated });
    } catch (err) {
      console.error('Error in PATCH /api/admin/users/:uid:', err);
      return res.status(500).json({ error: 'تعذر تحديث بيانات المستخدم.' });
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
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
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
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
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
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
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
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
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
      if (err instanceof HttpForbiddenError) {
        return res.status(403).json({ error: err.message });
      }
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
