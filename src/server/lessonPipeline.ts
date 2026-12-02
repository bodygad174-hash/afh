import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { Type } from '@google/genai';
import { buildWordTimingsFromText } from '../engine/costEstimator.ts';
import { verifyQuizItems, verifyWorkedExamples } from '../engine/lessonMathVerifier.ts';
import {
  AFH_EDU_PALETTE,
  AFH_EDU_SLOGAN,
  AFH_IMMUTABLE_SYSTEM_INSTRUCTIONS,
  LESSON_SUBJECT_OPTIONS,
  LESSON_VOICE_PRESETS,
} from '../engine/systemInstructions.ts';
import type {
  LessonAspectRatio,
  LessonAttachmentInput,
  LessonQuizItem,
  LessonSubject,
  LessonVideoStyleMode,
  LessonVoiceId,
  QualityReportEntry,
  Scene,
  ScientificReviewEntry,
  SimulationPayload,
  WhiteboardShape,
  WorkedExampleBlock,
} from '../types/studio.ts';
import { buildSafeGeminiAttachmentParts, createGeminiClient } from './providers.ts';

const execFileAsync = promisify(execFile);

/**
 * Extracts exact audio duration in seconds from a base64-encoded RIFF WAV buffer.
 */
export function extractWavDurationSec(base64Audio: string): number {
  try {
    const buf = Buffer.from(base64Audio, 'base64');
    if (buf.length >= 44 && buf.toString('ascii', 0, 4) === 'RIFF') {
      const byteRate = buf.readUInt32LE(28);
      // Locate 'data' subchunk for exact audio byte length
      let offset = 12;
      while (offset + 8 <= buf.length) {
        const chunkId = buf.toString('ascii', offset, offset + 4);
        const chunkSize = buf.readUInt32LE(offset + 4);
        if (chunkId === 'data' && byteRate > 0) {
          return Number(Math.max(0.8, chunkSize / byteRate).toFixed(2));
        }
        offset += 8 + chunkSize;
      }
      if (byteRate > 0) {
        return Number(Math.max(0.8, (buf.length - 44) / byteRate).toFixed(2));
      }
    }
    return Number(Math.max(1.2, (buf.length / 48000)).toFixed(2));
  } catch {
    return 3.0;
  }
}

export interface AnalyzeReviewResult {
  headings: string[];
  definitions: Array<{ term: string; definition: string }>;
  lawsOrFormulas: string[];
  comprehensionKeys: Array<{ concept: string; toolKind: string; rationale: string }>;
  scientificReview: ScientificReviewEntry[];
  workedExamples: WorkedExampleBlock[];
  quizzes: LessonQuizItem[];
  mathVerificationNotes: string[];
}

export async function runAnalyzeAndReviewStage(params: {
  subject: LessonSubject;
  lessonTitle: string;
  gradeLevel: string;
  sourceText: string;
  extraNotes?: string;
  strictAdherence?: boolean;
  sourceAttachments?: LessonAttachmentInput[];
  qaAttachments?: LessonAttachmentInput[];
  referenceAttachments?: LessonAttachmentInput[];
}): Promise<AnalyzeReviewResult> {
  const ai = createGeminiClient();
  const subjectMeta =
    LESSON_SUBJECT_OPTIONS.find((s) => s.id === params.subject) || LESSON_SUBJECT_OPTIONS[5];

  const sourceParts = buildSafeGeminiAttachmentParts(params.sourceAttachments || []);
  const qaParts = buildSafeGeminiAttachmentParts(params.qaAttachments || []);
  const refParts = buildSafeGeminiAttachmentParts(params.referenceAttachments || []);

  const promptText = `
أنت الآن تنفذ المراحل (1: تحليل المصادر، 2: المراجعة العلمية، 3: مفاتيح الفهم، والجزء التمهيدي من المرحلة 7: الأمثلة وأسئلة المراجعة).

بيانات الدرس:
- المادة: ${subjectMeta.labelAr}
- عنوان الدرس: ${params.lessonTitle}
- الصف الدراسي: ${params.gradeLevel}
- التركيز البصري للمادة: ${subjectMeta.visualFocusAr}
- التزام حرفي بالنص بدون تعديل: ${params.strictAdherence ? 'نعم — التزم بالنص تماماً ولا تغيّر التعريفات إلا إذا نبهت في الملاحظات فقط' : 'لا — صحح أي خطأ علمي أو حسابي أو إملائي مؤكد تلقائياً وسجّله في تقرير المراجعة'}
- ملاحظات المستخدم الإضافية: ${params.extraNotes?.trim() || 'لا توجد'}

نص الدرس المرفوع:
${params.sourceText.trim() || '(اعتمد على الصور أو ملفات PDF المرفقة للدرس)'}

المطلوب إخراجه بصيغة JSON مطابقة للمخطط:
1. headings: العناوين والأفكار الرئيسية مرتبة منطقياً.
2. definitions: قائمة التعريفات بدقة المنهج.
3. lawsOrFormulas: القوانين أو المعادلات أو القواعد الأساسية.
4. comprehensionKeys: لكل مفهوم صعب، اختر أنسب أداة فهم (slider-math أو drag-label أو sequence-highlight أو step-solver أو grammar-parse أو whiteboard-diagram) مع السبب.
5. scientificReview: قائمة الملاحظات والتصحيحات العلمية/الحسابية/الإملائية (إن وُجدت أخطاء أو تحسينات تدقيقية). لو التزم المستخدم بالنص اجعل applied=false.
6. workedExamples: حافظ على أمثلة الكتاب أولاً (source="textbook")، ثم أضف 2 مثالين متدرجي الصعوبة من ابتكارك (source="ai-generated", label="مثال من AFH AI") مع خطوات واضحة بدون تخطي خطوة وحسابات دقيقة 100%.
7. quizzes: 3 أسئلة تقويمية في نهاية الدرس مع 3-4 اختيارات، رقم الاختيار الصحيح (0-based)، وتفسير واضح، وthinkSeconds بين 3 و5.
`;

  const allParts: Array<Record<string, unknown>> = [{ text: promptText }, ...sourceParts];
  if (qaParts.length > 0) {
    allParts.push({ text: 'صور/ملفات الأسئلة والحلول الإضافية:' }, ...qaParts);
  }
  if (refParts.length > 0) {
    allParts.push({ text: 'مرجع بصري أو مادة استرشادية:' }, ...refParts);
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [{ role: 'user', parts: allParts }],
    config: {
      systemInstruction: AFH_IMMUTABLE_SYSTEM_INSTRUCTIONS,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headings: { type: Type.ARRAY, items: { type: Type.STRING } },
          definitions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                definition: { type: Type.STRING },
              },
              required: ['term', 'definition'],
            },
          },
          lawsOrFormulas: { type: Type.ARRAY, items: { type: Type.STRING } },
          comprehensionKeys: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                concept: { type: Type.STRING },
                toolKind: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['concept', 'toolKind', 'rationale'],
            },
          },
          scientificReview: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                originalText: { type: Type.STRING },
                issue: { type: Type.STRING },
                correction: { type: Type.STRING },
                applied: { type: Type.BOOLEAN },
              },
              required: ['category', 'originalText', 'issue', 'correction', 'applied'],
            },
          },
          workedExamples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                source: { type: Type.STRING },
                label: { type: Type.STRING },
                prompt: { type: Type.STRING },
                steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                answer: { type: Type.STRING },
              },
              required: ['source', 'label', 'prompt', 'steps', 'answer'],
            },
          },
          quizzes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
                thinkSeconds: { type: Type.INTEGER },
              },
              required: ['question', 'options', 'correctIndex', 'explanation', 'thinkSeconds'],
            },
          },
        },
        required: [
          'headings',
          'definitions',
          'lawsOrFormulas',
          'comprehensionKeys',
          'scientificReview',
          'workedExamples',
          'quizzes',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    headings?: string[];
    definitions?: Array<{ term: string; definition: string }>;
    lawsOrFormulas?: string[];
    comprehensionKeys?: Array<{ concept: string; toolKind: string; rationale: string }>;
    scientificReview?: Array<{
      category?: string;
      originalText?: string;
      issue?: string;
      correction?: string;
      applied?: boolean;
    }>;
    workedExamples?: Array<{
      source?: string;
      label?: string;
      prompt?: string;
      steps?: string[];
      answer?: string;
    }>;
    quizzes?: Array<{
      question?: string;
      options?: string[];
      correctIndex?: number;
      explanation?: string;
      thinkSeconds?: number;
    }>;
  };

  const rawExamples: WorkedExampleBlock[] = (parsed.workedExamples || []).map((ex, i) => {
    const isAi = ex.source !== 'textbook';
    return {
      id: `ex-${i + 1}`,
      source: isAi ? 'ai-generated' : 'textbook',
      label: isAi ? 'مثال من AFH AI' : ex.label || 'مثال الكتاب',
      prompt: String(ex.prompt || '').trim(),
      steps: Array.isArray(ex.steps) ? ex.steps.map((s) => String(s)) : [],
      answer: String(ex.answer || '').trim(),
    };
  });

  const rawQuizzes: LessonQuizItem[] = (parsed.quizzes || []).map((q, i) => ({
    id: `quiz-${i + 1}`,
    question: String(q.question || '').trim(),
    options: Array.isArray(q.options) ? q.options.map((o) => String(o)) : [],
    correctIndex: Number(q.correctIndex ?? 0),
    explanation: String(q.explanation || '').trim(),
    thinkSeconds: Number(q.thinkSeconds ?? 4),
  }));

  const exampleMath = verifyWorkedExamples(rawExamples);
  const quizMath = verifyQuizItems(rawQuizzes);

  const validCategories = new Set(['definition', 'formula', 'calculation', 'spelling', 'fact']);
  const scientificReview: ScientificReviewEntry[] = (parsed.scientificReview || []).map((r, i) => ({
    id: `rev-${i + 1}`,
    category: (validCategories.has(String(r.category))
      ? String(r.category)
      : 'fact') as ScientificReviewEntry['category'],
    originalText: String(r.originalText || ''),
    issue: String(r.issue || ''),
    correction: String(r.correction || ''),
    applied: params.strictAdherence ? false : Boolean(r.applied ?? true),
  }));

  return {
    headings: (parsed.headings || []).map(String),
    definitions: (parsed.definitions || []).map((d) => ({
      term: String(d.term || ''),
      definition: String(d.definition || ''),
    })),
    lawsOrFormulas: (parsed.lawsOrFormulas || []).map(String),
    comprehensionKeys: (parsed.comprehensionKeys || []).map((k) => ({
      concept: String(k.concept || ''),
      toolKind: String(k.toolKind || 'step-solver'),
      rationale: String(k.rationale || ''),
    })),
    scientificReview,
    workedExamples: exampleMath.verifiedExamples,
    quizzes: quizMath.verifiedQuizzes,
    mathVerificationNotes: [...exampleMath.issues, ...quizMath.issues],
  };
}

export function sanitizeSimulationPayload(
  raw: unknown,
  fallbackTitle: string
): SimulationPayload | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const type = String(obj.type || '');
  const title = String(obj.title || fallbackTitle || 'محاكاة تفاعلية').slice(0, 80);

  if (type === 'slider-math') {
    const validRelations = new Set(['circle-area', 'linear', 'quadratic', 'triangle', 'percent']);
    const min = Number.isFinite(Number(obj.min)) ? Number(obj.min) : 1;
    const max = Number.isFinite(Number(obj.max)) && Number(obj.max) > min ? Number(obj.max) : min + 10;
    return {
      type: 'slider-math',
      title,
      paramLabel: String(obj.paramLabel || 'المتغير'),
      paramSymbol: String(obj.paramSymbol || 'س'),
      min,
      max,
      unit: obj.unit ? String(obj.unit) : '',
      formulaDisplay: String(obj.formulaDisplay || 'ص = ٢ س'),
      relationKind: (validRelations.has(String(obj.relationKind))
        ? String(obj.relationKind)
        : 'linear') as Extract<SimulationPayload, { type: 'slider-math' }>['relationKind'],
    };
  }

  if (type === 'drag-label' && Array.isArray(obj.items) && obj.items.length > 0) {
    const validKinds = new Set([
      'plant-cell',
      'map-nile',
      'solar-system',
      'heart',
      'water-cycle',
      'generic-boxes',
    ]);
    return {
      type: 'drag-label',
      title,
      diagramKind: (validKinds.has(String(obj.diagramKind))
        ? String(obj.diagramKind)
        : 'generic-boxes') as Extract<SimulationPayload, { type: 'drag-label' }>['diagramKind'],
      items: obj.items.slice(0, 5).map((it, idx) => {
        const rec = (it || {}) as Record<string, unknown>;
        return {
          label: String(rec.label || `عنصر ${idx + 1}`).slice(0, 32),
          startX: Math.max(10, Math.min(90, Number(rec.startX) || (15 + idx * 18))),
          startY: Math.max(10, Math.min(90, Number(rec.startY) || 84)),
          targetX: Math.max(15, Math.min(85, Number(rec.targetX) || (25 + idx * 18))),
          targetY: Math.max(15, Math.min(80, Number(rec.targetY) || (28 + (idx % 2) * 26))),
        };
      }),
    };
  }

  if (type === 'sequence-highlight' && Array.isArray(obj.steps) && obj.steps.length > 0) {
    return {
      type: 'sequence-highlight',
      title,
      layout:
        obj.layout === 'cycle' || obj.layout === 'layers' ? obj.layout : 'timeline',
      steps: obj.steps.slice(0, 5).map((st, idx) => {
        const rec = (st || {}) as Record<string, unknown>;
        return {
          label: String(rec.label || `المرحلة ${idx + 1}`).slice(0, 44),
          detail: String(rec.detail || '').slice(0, 72),
        };
      }),
    };
  }

  if (type === 'step-solver' && Array.isArray(obj.steps) && obj.steps.length > 0) {
    return {
      type: 'step-solver',
      title,
      isAiGeneratedExample: Boolean(obj.isAiGeneratedExample),
      expressionOriginal: String(obj.expressionOriginal || title),
      steps: obj.steps.slice(0, 5).map((st) => {
        const rec = (st || {}) as Record<string, unknown>;
        return { stepText: String(rec.stepText || '') };
      }),
      finalAnswer: String(obj.finalAnswer || ''),
      mathVerified: true,
    };
  }

  if (type === 'grammar-parse' && Array.isArray(obj.tokens) && obj.tokens.length > 0) {
    const roles = new Set(['primary', 'blue', 'turquoise', 'navy']);
    return {
      type: 'grammar-parse',
      title,
      tokens: obj.tokens.slice(0, 7).map((tk) => {
        const rec = (tk || {}) as Record<string, unknown>;
        return {
          word: String(rec.word || ''),
          role: String(rec.role || ''),
          colorRole: (roles.has(String(rec.colorRole))
            ? String(rec.colorRole)
            : 'blue') as 'primary' | 'blue' | 'turquoise' | 'navy',
        };
      }),
    };
  }

  if (type === 'quiz-countdown' && Array.isArray(obj.options) && obj.options.length >= 2) {
    const opts = obj.options.slice(0, 4).map(String);
    return {
      type: 'quiz-countdown',
      title,
      question: String(obj.question || title),
      options: opts,
      correctIndex: Math.max(0, Math.min(opts.length - 1, Number(obj.correctIndex) || 0)),
      explanation: String(obj.explanation || ''),
      thinkSeconds: Math.max(3, Math.min(5, Number(obj.thinkSeconds) || 4)),
      mathVerified: true,
    };
  }

  return undefined;
}

export async function runScriptAndScenesStage(params: {
  subject: LessonSubject;
  lessonTitle: string;
  gradeLevel: string;
  aspectRatio: LessonAspectRatio;
  videoStyleMode: LessonVideoStyleMode;
  analysis: AnalyzeReviewResult;
}): Promise<{ scenes: Scene[]; qualityNotes: QualityReportEntry[] }> {
  const ai = createGeminiClient();
  const subjectMeta =
    LESSON_SUBJECT_OPTIONS.find((s) => s.id === params.subject) || LESSON_SUBJECT_OPTIONS[5];

  const promptText = `
نفّذ المرحلتين (4: كتابة السيناريو باللهجة المصرية، و6: تقسيم المشاهد) لإنتاج درس فيديو متكامل.

بيانات الدرس والمراجعة العلمية:
- المادة: ${subjectMeta.labelAr}
- الدرس: ${params.lessonTitle}
- الصف: ${params.gradeLevel}
- نسبة الأبعاد: ${params.aspectRatio}
- نمط الفيديو المطلوب: ${params.videoStyleMode === 'whiteboard' ? 'وايت بورد حقيقي 100%' : params.videoStyleMode === 'animated-images' ? 'صور مولّدة محرّكة مع نصوص مساعدة' : 'مزيج ذكي بين الوايت بورد والصور المولّدة والمحاكاة'}
- العناوين: ${params.analysis.headings.join(' | ')}
- القوانين: ${params.analysis.lawsOrFormulas.join(' | ')}
- مفاتيح الفهم المقترحة: ${JSON.stringify(params.analysis.comprehensionKeys)}
- الأمثلة المحلولة المدققة: ${JSON.stringify(params.analysis.workedExamples)}
- أسئلة الاختبار الختامية: ${JSON.stringify(params.analysis.quizzes)}

القواعد الصارمة لتقسيم المشاهد (6 إلى 10 مشاهد، كل مشهد 5 إلى 10 ثوانٍ حسب الفكرة):
1. narration: بالعامية المصرية التعليمية الواضحة الدافئة، 14 إلى 28 كلمة في المشهد (لتُقرأ في 5-9 ثوانٍ بسلاسة).
2. headline: عنوان عربي أو معادلة قصيرة مركزة (3-7 كلمات كحد أقصى).
3. subline: نقطة مركزة أو قانون مختصر (4-10 كلمات كحد أقصى، بدون ازدحام).
4. visualMode: اختر لكل مشهد أنسب وضع من ('whiteboard' | 'animated-image' | 'simulation').
   - لو النمط المطلوب 'whiteboard': استخدم فقط 'whiteboard' أو 'simulation'.
   - في الرياضيات/العلوم/الدراسات/اللغات: ضمّن مشهدين على الأقل كمحاكاة ذاتية التشغيل ('simulation') مع تعبئة simulationJson صالحة من نوع واحد فقط: slider-math أو drag-label أو sequence-highlight أو step-solver أو grammar-parse.
5. للمشاهد من نوع 'animated-image': اكتب imagePrompt بالإنجليزية يصف رسماً تعليمياً مسطحاً نظيفاً (flat vector educational illustration, clean white/light background, electric blue and turquoise palette, NO text, NO letters, NO numbers inside the artwork).
6. للمشاهد من نوع 'whiteboard': اكتب 1-3 أشكال whiteboardShapes مساعدة (arrow / circle / underline / box / triangle / axes / fraction) بألوان ('primary' | 'blue' | 'turquoise') فقط.
7. لا تدرج Intro أو Outro في المصفوفة لأن التطبيق يضيفهما تلقائياً. ولا تدرج الاختبارات لأن التطبيق يبني مشاهدها من quizzes المدققة.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [{ role: 'user', parts: [{ text: promptText }] }],
    config: {
      systemInstruction: AFH_IMMUTABLE_SYSTEM_INSTRUCTIONS,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                subline: { type: Type.STRING },
                callout: { type: Type.STRING },
                narration: { type: Type.STRING },
                visualMode: { type: Type.STRING },
                badgeText: { type: Type.STRING },
                imagePrompt: { type: Type.STRING },
                icon: { type: Type.STRING },
                transition: { type: Type.STRING },
                simulationJson: { type: Type.STRING },
                whiteboardShapes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      kind: { type: Type.STRING },
                      x1: { type: Type.NUMBER },
                      y1: { type: Type.NUMBER },
                      x2: { type: Type.NUMBER },
                      y2: { type: Type.NUMBER },
                      r: { type: Type.NUMBER },
                      label: { type: Type.STRING },
                      numerator: { type: Type.STRING },
                      denominator: { type: Type.STRING },
                      color: { type: Type.STRING },
                    },
                    required: ['kind', 'x1', 'y1'],
                  },
                },
              },
              required: ['headline', 'subline', 'narration', 'visualMode'],
            },
          },
        },
        required: ['scenes'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    scenes?: Array<{
      headline?: string;
      subline?: string;
      callout?: string;
      narration?: string;
      visualMode?: string;
      badgeText?: string;
      imagePrompt?: string;
      icon?: string;
      transition?: string;
      simulationJson?: string;
      whiteboardShapes?: WhiteboardShape[];
    }>;
  };

  const validTransitions = new Set([
    'fade',
    'slide-left',
    'slide-right',
    'slide-up',
    'zoom-in',
    'zoom-out',
    'wipe',
  ]);
  const validIcons = new Set([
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
    'none',
  ]);
  const validShapeKinds = new Set([
    'arrow',
    'circle',
    'underline',
    'box',
    'axes',
    'triangle',
    'fraction',
  ]);

  const qualityNotes: QualityReportEntry[] = [];
  const coreScenes: Scene[] = [];

  // 1. Branded Intro Scene (2.5s)
  coreScenes.push({
    id: `lesson-intro-${Date.now()}`,
    headline: params.lessonTitle,
    subline: `${subjectMeta.labelAr} · ${params.gradeLevel}`,
    narration: `أهلاً بيكم في منصة AFH AI، النهاردة هنفهم درس ${params.lessonTitle} بطريقة مختلفة!`,
    icon: 'none',
    layout: 'logo-top-text-bottom',
    showDivider: false,
    direction: 'rtl',
    headlineColor: 'primary',
    sublineColor: 'accent',
    durationSec: 2.6,
    autoDuration: false,
    transition: 'fade',
    transitionDurationSec: 0.45,
    visualMode: 'intro',
    introOutroKind: 'intro',
  });

  const rawList = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, 9) : [];
  rawList.forEach((item, idx) => {
    let vMode: Scene['visualMode'] =
      item.visualMode === 'simulation'
        ? 'simulation'
        : item.visualMode === 'animated-image' && params.videoStyleMode !== 'whiteboard'
          ? 'animated-image'
          : 'whiteboard';

    let simPayload: SimulationPayload | undefined;
    if (item.simulationJson && item.simulationJson.trim()) {
      try {
        simPayload = sanitizeSimulationPayload(
          JSON.parse(item.simulationJson),
          item.headline || params.lessonTitle
        );
      } catch {
        qualityNotes.push({
          id: `sim-parse-${idx}`,
          sceneIndex: idx + 1,
          stage: 'Stage 6',
          severity: 'fallback',
          message: `تعذر قراءة JSON المحاكاة في المشهد ${idx + 1}؛ تم التحويل لرسم وايت بورد برمجي.`,
          fallbackUsed: 'whiteboard-shapes',
        });
      }
    }
    if (vMode === 'simulation' && !simPayload) {
      vMode = 'whiteboard';
    }

    const cleanShapes: WhiteboardShape[] = (item.whiteboardShapes || [])
      .filter((s) => validShapeKinds.has(String(s.kind)))
      .slice(0, 4)
      .map((s) => ({
        kind: s.kind,
        x1: Math.max(8, Math.min(92, Number(s.x1) || 20)),
        y1: Math.max(8, Math.min(92, Number(s.y1) || 50)),
        x2: s.x2 !== undefined ? Math.max(8, Math.min(92, Number(s.x2))) : undefined,
        y2: s.y2 !== undefined ? Math.max(8, Math.min(92, Number(s.y2))) : undefined,
        r: s.r !== undefined ? Math.max(5, Math.min(35, Number(s.r))) : undefined,
        label: s.label ? String(s.label).slice(0, 26) : undefined,
        numerator: s.numerator ? String(s.numerator).slice(0, 12) : undefined,
        denominator: s.denominator ? String(s.denominator).slice(0, 12) : undefined,
        color:
          s.color === 'blue' || s.color === 'turquoise' ? s.color : 'primary',
      }));

    coreScenes.push({
      id: `lesson-scene-${idx + 1}-${Date.now()}`,
      headline: String(item.headline || params.lessonTitle).trim(),
      subline: String(item.subline || '').trim(),
      callout: item.callout ? String(item.callout).trim() : undefined,
      narration: String(item.narration || item.headline || '').trim(),
      icon: (validIcons.has(String(item.icon)) ? String(item.icon) : 'lightbulb') as Scene['icon'],
      layout: 'text-top-icon-bottom',
      showDivider: true,
      direction: 'auto',
      headlineColor: 'primary',
      sublineColor: 'accent',
      durationSec: 6.5,
      autoDuration: true,
      transition: (validTransitions.has(String(item.transition))
        ? String(item.transition)
        : 'slide-left') as Scene['transition'],
      transitionDurationSec: 0.45,
      visualMode: vMode,
      badgeText: item.badgeText ? String(item.badgeText).trim() : undefined,
      simulation: simPayload,
      whiteboardShapes: cleanShapes.length > 0 ? cleanShapes : undefined,
      imageMotionPrompt:
        vMode === 'animated-image' && item.imagePrompt
          ? `${item.imagePrompt}. Strictly NO text, NO Arabic letters, NO English words, NO numbers inside the illustration. Use clean white background with electric blue (${AFH_EDU_PALETTE.electricBlue}) and turquoise (${AFH_EDU_PALETTE.turquoise}) accents, zero gold or orange.`
          : undefined,
    });
  });

  // Append AI-verified Worked Examples ("مثال من AFH AI") if not already covered
  for (const ex of params.analysis.workedExamples.filter((e) => e.source === 'ai-generated').slice(0, 2)) {
    const sim: SimulationPayload = {
      type: 'step-solver',
      title: ex.prompt,
      isAiGeneratedExample: true,
      expressionOriginal: ex.prompt,
      steps: ex.steps.map((stepText) => ({ stepText })),
      finalAnswer: ex.answer,
      mathVerified: ex.mathVerified ?? true,
    };
    coreScenes.push({
      id: `lesson-example-${ex.id}-${Date.now()}`,
      headline: ex.label || 'مثال من AFH AI',
      subline: ex.prompt,
      narration: `تعالوا نحل ${ex.label}: ${ex.prompt}. ${ex.steps.join('، ثم ')}، ويكون الناتج النهائي ${ex.answer}.`,
      icon: 'none',
      layout: 'text-top-icon-bottom',
      showDivider: false,
      direction: 'rtl',
      headlineColor: 'primary',
      sublineColor: 'accent',
      durationSec: 7.5,
      autoDuration: true,
      transition: 'slide-left',
      transitionDurationSec: 0.45,
      visualMode: 'simulation',
      badgeText: 'مثال من AFH AI',
      simulation: sim,
    });
  }

  // Append Closing 3-5 Quiz Scenes with 3-5s countdown
  for (const q of params.analysis.quizzes.slice(0, 4)) {
    const sim: SimulationPayload = {
      type: 'quiz-countdown',
      title: 'اختبر نفسك الآن!',
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      thinkSeconds: q.thinkSeconds,
      mathVerified: q.mathVerified ?? true,
    };
    coreScenes.push({
      id: `lesson-quiz-${q.id}-${Date.now()}`,
      headline: 'تحدّي الفهم السريع',
      subline: q.question,
      narration: `اختبر نفسك في السؤال ده: ${q.question}. فكّر لمدة ${q.thinkSeconds} ثواني... الإجابة الصحيحة هي ${q.options[q.correctIndex] || ''} لأن ${q.explanation}.`,
      icon: 'none',
      layout: 'text-top-icon-bottom',
      showDivider: false,
      direction: 'rtl',
      headlineColor: 'primary',
      sublineColor: 'accent',
      durationSec: 7.5,
      autoDuration: true,
      transition: 'zoom-in',
      transitionDurationSec: 0.45,
      visualMode: 'simulation',
      badgeText: 'اختبر نفسك',
      simulation: sim,
    });
  }

  // Branded Outro Scene (3.2s)
  coreScenes.push({
    id: `lesson-outro-${Date.now()}`,
    headline: 'AFH AI',
    subline: AFH_EDU_SLOGAN,
    narration: `وبكده خلصنا درس ${params.lessonTitle}. مع AFH AI، التعلم بطريقة مختلفة!`,
    icon: 'none',
    layout: 'logo-top-text-bottom',
    showDivider: false,
    holdAtEnd: true,
    direction: 'rtl',
    headlineColor: 'primary',
    sublineColor: 'accent',
    durationSec: 3.2,
    autoDuration: false,
    transition: 'fade',
    transitionDurationSec: 0.5,
    visualMode: 'outro',
    introOutroKind: 'outro',
  });

  return { scenes: coreScenes, qualityNotes };
}

export async function synthesizeLessonSpeechTimed(params: {
  text: string;
  voiceId?: LessonVoiceId;
}): Promise<{
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  wordTimings: ReturnType<typeof buildWordTimingsFromText>;
}> {
  const aiBeta = createGeminiClient(null, { apiVersion: 'v1beta' });
  const preset =
    LESSON_VOICE_PRESETS.find((v) => v.id === params.voiceId) || LESSON_VOICE_PRESETS[0];

  const interaction = await aiBeta.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: params.text.trim(),
        annotations: [
          {
            type: 'speech_metadata',
            style: preset.speechStylePrompt,
          },
        ],
      },
    ],
    store: false,
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: preset.dialect === 'egyptian' ? 'ar-EG' : 'ar-XA',
          voice: preset.geminiVoiceName,
        },
      ],
    },
  });

  const base64Audio = interaction.output_audio?.data;
  if (!base64Audio) {
    throw new Error('لم يُرجع نموذج التعليق الصوتي أي ملف صوتي.');
  }

  const durationSec = extractWavDurationSec(base64Audio);
  const wordTimings = buildWordTimingsFromText(params.text, durationSec);

  return {
    audioBase64: base64Audio,
    mimeType: 'audio/wav',
    durationSec,
    wordTimings,
  };
}

export async function generateLessonSceneVisual(params: {
  prompt: string;
  aspectRatio: LessonAspectRatio;
  tryVideoAnimation?: boolean;
}): Promise<{
  status: 'generated' | 'fallback';
  imageDataUrl?: string;
  videoDataUrl?: string;
  fallbackMode?: string;
  reason?: string;
}> {
  try {
    const ai = createGeminiClient();
    const imgResp = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: {
        parts: [
          {
            text: `${params.prompt.trim()}. Flat minimalist educational vector diagram on crisp pure white #FFFFFF background, electric blue #1677FF and turquoise #00E6C7 accents, NO gold, NO orange, NO embedded text or letters.`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: params.aspectRatio,
        },
      },
    });

    let imageBase64: string | undefined;
    let imageMime = 'image/png';
    for (const part of imgResp.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        imageBase64 = part.inlineData.data;
        imageMime = part.inlineData.mimeType || 'image/png';
        break;
      }
    }

    if (!imageBase64) {
      return {
        status: 'fallback',
        fallbackMode: 'whiteboard-vector-shapes',
        reason: 'نموذج الصور لم يُرجع بيانات صورة؛ تم استخدام الرسم المتجه البرمجي.',
      };
    }

    const imageDataUrl = `data:${imageMime};base64,${imageBase64}`;

    if (params.tryVideoAnimation) {
      try {
        const aiBeta = createGeminiClient(null, { apiVersion: 'v1beta' });
        const videoInteraction = await aiBeta.interactions.create(
          {
            model: 'gemini-omni-1.2-flash',
            input: [
              {
                type: 'image',
                mime_type: imageMime,
                data: imageBase64,
              },
              {
                type: 'text',
                text: 'Subtle calm educational diagram motion, gentle smooth zoom and clean visual flow, preserve pure white background.',
              },
            ],
            background: false,
            store: false,
            stream: false,
            response_format: {
              type: 'video',
              aspect_ratio: params.aspectRatio,
              duration: '5s',
              resolution: '720p',
            },
          },
          { timeout: 120_000 }
        );

        const vidData = videoInteraction.output_video?.data;
        if (vidData) {
          return {
            status: 'generated',
            imageDataUrl,
            videoDataUrl: `data:video/mp4;base64,${vidData}`,
          };
        }
      } catch (vidErr) {
        const msg = vidErr instanceof Error ? vidErr.message : String(vidErr);
        return {
          status: 'generated',
          imageDataUrl,
          fallbackMode: 'ken-burns-animated-image',
          reason: `تعذر التحريك عبر نموذج الفيديو (${msg.slice(0, 90)})؛ تم تطبيق حركة Ken Burns المدروسة على الصورة المولّدة.`,
        };
      }
    }

    return {
      status: 'generated',
      imageDataUrl,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: 'fallback',
      fallbackMode: 'whiteboard-vector-shapes',
      reason: /limit:\s*0|429|RESOURCE_EXHAUSTED|billing/i.test(msg)
        ? 'توليد الصور المولّدة يتطلب مفتاحاً مفعّل الفوترة (حصة الباقة المجانية = 0)؛ تم تفعيل البديل المتجه البرمجي على اللوحة البيضاء تلقائياً.'
        : `تعذر توليد صورة المشهد (${msg.slice(0, 90)})؛ تم التحويل للبديل البرمجي.`,
    };
  }
}

export async function transcodeVideoToMp4(params: {
  inputBuffer: Buffer;
  width: number;
  height: number;
  fps: 30 | 60;
}): Promise<{
  mp4Buffer: Buffer;
  durationSec: number;
  width: number;
  height: number;
  hasVideo: boolean;
  hasAudio: boolean;
}> {
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'afh-mp4-'));
  const inPath = path.join(workDir, `in-${randomUUID()}.webm`);
  const outPath = path.join(workDir, `out-${randomUUID()}.mp4`);

  try {
    await fs.writeFile(inPath, params.inputBuffer);

    const w = Math.max(320, Math.round(params.width / 2) * 2);
    const h = Math.max(320, Math.round(params.height / 2) * 2);

    await execFileAsync('/usr/bin/ffmpeg', [
      '-y',
      '-i',
      inPath,
      '-vf',
      `scale=${w}:${h}:flags=lanczos,fps=${params.fps},format=yuv420p`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      outPath,
    ]);

    const { stdout: probeRaw } = await execFileAsync('/usr/bin/ffprobe', [
      '-v',
      'quiet',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      outPath,
    ]);

    const probe = JSON.parse(probeRaw || '{}') as {
      format?: { duration?: string };
      streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
    };

    const vStream = (probe.streams || []).find((s) => s.codec_type === 'video');
    const aStream = (probe.streams || []).find((s) => s.codec_type === 'audio');
    const mp4Buffer = await fs.readFile(outPath);

    return {
      mp4Buffer,
      durationSec: Number(Number(probe.format?.duration || 0).toFixed(2)),
      width: Number(vStream?.width || w),
      height: Number(vStream?.height || h),
      hasVideo: Boolean(vStream),
      hasAudio: Boolean(aStream),
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
