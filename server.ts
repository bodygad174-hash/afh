import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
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

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/voice/config', (_req, res) => {
    res.json({
      elevenLabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // List ElevenLabs voices (live from ElevenLabs API when ELEVENLABS_API_KEY is present)
  app.get('/api/elevenlabs/voices', async (_req, res) => {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      return res.json({
        configured: false,
        voices: CURATED_ELEVENLABS_VOICES,
      });
    }

    try {
      const response = await fetch('https://api.elevenlabs.io/v1/voices', {
        headers: {
          'xi-api-key': apiKey,
        },
      });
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
      const voices = Array.isArray(data.voices) && data.voices.length > 0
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

      const response = await fetch(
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
      );

      if (!response.ok) {
        const errBody = await response.text();
        return res.status(response.status).json({
          error: `تعذر توليد الصوت من ElevenLabs: ${errBody}`,
        });
      }

      const arrayBuf = await response.arrayBuffer();
      const audioBase64 = Buffer.from(arrayBuf).toString('base64');
      return res.json({
        audioBase64,
        mimeType: 'audio/mpeg',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ElevenLabs TTS failed';
      return res.status(500).json({ error: message });
    }
  });

  // Generate structured whiteboard storyboard scenes from topic or free-form script
  app.post('/api/generate-scenes', async (req, res) => {
    try {
      const { topic, brandName, sceneCount, language, mode, videoType } = req.body as {
        topic?: string;
        brandName?: string;
        sceneCount?: number;
        language?: 'ar' | 'en';
        mode?: 'topic' | 'script';
        videoType?: 'educational' | 'promo' | 'reels' | 'story' | 'corporate' | 'outro';
      };

      if (!topic || !topic.trim()) {
        return res.status(400).json({ error: 'برجاء إدخال النص أو الموضوع أولاً.' });
      }

      const isScriptMode = mode === 'script';
      const count = isScriptMode
        ? Math.max(2, Math.min(16, topic.split(/[.!\n؟]+/).filter((s) => s.trim()).length || 4))
        : Math.max(3, Math.min(10, Number(sceneCount) || 5));
      const lang = language === 'en' ? 'en' : 'ar';
      const brand = (brandName || 'AFH Studio').trim();
      const videoTypeLabels: Record<string, string> = {
        educational: 'فيديو تعليمي / شرح درس واضح ومنظم',
        promo: 'فيديو إعلاني وتسويقي جذاب يبرز المميزات ودعوة التواصل',
        reels: 'فيديو قصير سريع الإيقاع للريلز وتيك توك وشورتس بعبارات قوية ومختصرة',
        story: 'فيديو قصصي وتوعوي متسلسل المشاعر والأحداث',
        corporate: 'فيديو تعريفي احترافي لشركة أو خدمة أو منصة',
        outro: 'فيديو خاتمة احترافية تحفّز المشاهد على التواصل والاشتراك',
      };
      const videoStyleContext = videoTypeLabels[videoType || 'educational'] || videoTypeLabels.educational;

      const ai = createGeminiClient();

      const prompt = isScriptMode
        ? `حوّل النص التالي مباشرة إلى مشاهد فيديو (${videoStyleContext}) دون تقليص النص المهم ودون فرض مدة ثابتة؛ اجعل كل فكرة أو جملة مشهداً واضحاً مع الحفاظ على تعليق صوتي كامل ومطابق لنص المستخدم:
النص:
"""
${topic.trim()}
"""
اسم العلامة: "${brand}".
القواعد:
- قسّم النص إلى مشاهد منطقية (بين 2 و16 مشهداً حسب طول النص).
- كل مشهد له: headline (عنوان قصير معبّر 2-6 كلمات)، subline (تكملة مختصرة أو فارغ)، narration (النص الفعلي الذي سيُنطق في التعليق الصوتي)، callout (اختياري لرقم هاتف أو دعوة تواصل إن وجدت في النص)، icon من القائمة: ${VALID_ICONS.join(', ')}.
- اجعل المشهد الأخير layout = "logo-top-text-bottom" و holdAtEnd = true.`
        : lang === 'ar'
          ? `أنشئ سيناريو ${videoStyleContext} مكون من ${count} مشاهد عن: "${topic.trim()}".
اسم العلامة التجارية: "${brand}".
القواعد:
- كل مشهد يحتوي على عنوان رئيسي قصير جداً (2-5 كلمات)، عنوان فرعي اختياري، وتعليق صوتي (narration) سلس وطبيعي يناسب نوع الفيديو.
- اختر أيقونة مناسبة من القائمة: ${VALID_ICONS.join(', ')}.
- اجعل المشهد الأخير تخطيطه "logo-top-text-bottom" و holdAtEnd = true.`
          : `Create a ${count}-scene explainer video script (${videoType || 'educational'}) about: "${topic.trim()}".
Brand name: "${brand}".
Rules:
- Short headline (2-5 words), optional subline, natural voiceover narration, icon from: ${VALID_ICONS.join(', ')}.
- Final scene layout = "logo-top-text-bottom" with holdAtEnd = true.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior whiteboard explainer video director. Keep visual headlines concise while keeping voiceover narration natural.',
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
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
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

      return res.json({
        title: parsed.title || topic.trim().slice(0, 48),
        scenes: sanitizedScenes,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate storyboard';
      console.error('Error in /api/generate-scenes:', err);
      return res.status(500).json({ error: message });
    }
  });

  // AI Vector Sketch Assistant: generates clean hand-drawable whiteboard strokes (0..100 coordinate space)
  app.post('/api/generate-sketch', async (req, res) => {
    try {
      const { prompt } = req.body as { prompt?: string };
      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: 'اكتب وصف الرسمة المطلوبة أولاً.' });
      }

      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Design a clean minimalist whiteboard marker line-art illustration for: "${prompt.trim()}".
Return 4 to 10 continuous polyline strokes inside a 0..100 coordinate box (leaving ~10px margin, so coordinates mostly between 12 and 88).
Each stroke has:
- color: "primary" (main dark outline) or "accent" (highlight details)
- width: number between 2.4 and 3.8
- points: array of [x, y] pairs (integers 0..100) tracing clean recognizable shapes.`,
        config: {
          systemInstruction:
            'You are a vector whiteboard illustrator. Create clean, balanced, recognizable polyline sketches with 4-10 strokes in 0..100 coordinates.',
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
      });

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
      const message = err instanceof Error ? err.message : 'Sketch generation failed';
      console.error('Error in /api/generate-sketch:', err);
      return res.status(500).json({ error: message });
    }
  });

  // Synthesize natural Arabic/English voiceover WAV audio via Gemini TTS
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

      const response = await ai.models.generateContent({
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
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'لم يُرجع نموذج الصوت أي ملف صوتي.' });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      console.error('Error in /api/tts:', err);
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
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
    console.log(`Qalam Whiteboard Studio running on http://localhost:${PORT}`);
  });
}

startServer();
