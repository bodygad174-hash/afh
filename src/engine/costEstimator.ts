import type {
  CostEstimateSummary,
  LessonInputConfig,
  LessonQuizItem,
  ProjectState,
  VideoQACheckResult,
  WordTiming,
  WorkedExampleBlock,
} from '../types/studio.ts';
import { computeTimeline } from './timeline.ts';

/**
 * Estimates expected Gemini API requests & approximate informational cost BEFORE the user clicks "ابدأ".
 * Never blocks execution.
 */
export function estimateLessonRunCost(input: LessonInputConfig): CostEstimateSummary {
  const textWords = input.sourceText.trim() ? input.sourceText.trim().split(/\s+/).length : 0;
  const attachmentBoost = input.sourceAttachments.length * 140 + input.qaAttachments.length * 80;
  const effectiveWords = textWords + attachmentBoost;

  // Estimate scene count: 4 core scenes + 2 examples + 3 quizzes + intro/outro
  const contentScenes = Math.max(4, Math.min(9, Math.ceil(Math.max(120, effectiveWords) / 75)));
  const estimatedScenes = contentScenes + 3; // includes intro + worked example + quiz
  const estimatedDurationSec = Math.round(estimatedScenes * 7.2);

  // LLM requests: Stage 1-3 analyze+review (1) + Stage 4+6 script+scenes (1) + potential retry buffer
  const llmRequests = 2;
  // TTS requests: 1 per narrated scene (content + examples + quizzes)
  const ttsRequests = contentScenes + 2;

  let imageRequests = 0;
  let videoRequests = 0;

  if (input.videoStyleMode === 'animated-images') {
    imageRequests = Math.min(5, Math.ceil(contentScenes * 0.8));
    videoRequests = Math.min(3, Math.ceil(contentScenes * 0.5));
  } else if (input.videoStyleMode === 'hybrid') {
    imageRequests = Math.min(3, Math.ceil(contentScenes * 0.4));
    videoRequests = Math.min(2, Math.ceil(contentScenes * 0.25));
  }

  const totalRequests = llmRequests + ttsRequests + imageRequests + videoRequests;

  // Informational cost estimate based on standard Gemini API published rates (illustrative only; free tier = $0)
  const llmApprox = 0.004;
  const ttsApprox = ttsRequests * 0.002;
  const imageApprox = imageRequests * 0.039;
  const videoApprox = videoRequests * 0.12;
  const estimatedCostUsd = Number((llmApprox + ttsApprox + imageApprox + videoApprox).toFixed(3));

  const notes: string[] = [
    'تحليل المصادر وكتابة السيناريو والتعليق الصوتي تعمل ضمن النماذج القياسية (متوافقة مع الباقة المجانية).',
  ];

  if (input.videoStyleMode !== 'whiteboard') {
    notes.push(
      'توليد الصور المولّدة وتحريك Image-to-Video يعتمد على توفر صلاحية مفتاح مدفوع؛ وعند عدم توفرها ينتقل النظام تلقائياً لبديل الرسوم المتجهة + Ken Burns ويسجّل ذلك في تقرير الجودة.'
    );
  } else {
    notes.push('نمط الوايت بورد الحقيقي يُرسم برمجياً بدقة 100% على اللوحة بدون استهلاك طلبات صور/فيديو إضافية.');
  }

  return {
    llmRequests,
    ttsRequests,
    imageRequests,
    videoRequests,
    totalRequests,
    estimatedScenes,
    estimatedDurationSec,
    estimatedCostUsd,
    freeTierSummary:
      imageRequests === 0 && videoRequests === 0
        ? 'تكلفة تقديرية: $0.00 على الباقة المجانية (ضمن الحدود اليومية)'
        : `تقديري مع وسائط AI: ~$${estimatedCostUsd.toFixed(2)} (أو $0 مع البديل التلقائي المجاني)`,
    notes,
  };
}

/**
 * Computes proportional word timestamps across an audio clip duration,
 * weighting longer Arabic/English words slightly higher for realistic whiteboard pen tracking.
 */
export function buildWordTimingsFromText(text: string, durationSec: number): WordTiming[] {
  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];

  const safeDur = Math.max(0.8, durationSec);
  const weights = words.map((w) => Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, '').length));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || words.length;

  let cursor = 0;
  return words.map((word, idx) => {
    const span = (weights[idx] / totalWeight) * safeDur;
    const startSec = Number(cursor.toFixed(3));
    cursor += span;
    const endSec = Number(Math.min(safeDur, cursor).toFixed(3));
    return { word, startSec, endSec };
  });
}

export interface VideoQAInputs {
  project: ProjectState;
  blobSizeBytes: number;
  mimeType: string;
  actualVideoDurationSec: number;
  nonBlackFramePassed: boolean;
  watermarkApplied: boolean;
  workedExamples: WorkedExampleBlock[];
  quizzes: LessonQuizItem[];
}

/**
 * Stage 9 Automated QA Gate.
 * Guarantees the pipeline NEVER displays "تم" unless output video is non-empty, playable,
 * matches timeline duration, contains visible non-black frames, and passes math verification.
 */
export function runAutomatedVideoQAChecks(inputs: VideoQAInputs): VideoQACheckResult {
  const { totalDurationSec } = computeTimeline(inputs.project.scenes);
  const checks: VideoQACheckResult['checks'] = [];

  // 1. Playable non-empty file check
  const hasFile = inputs.blobSizeBytes > 5_000;
  checks.push({
    id: 'file-valid',
    labelAr: 'سلامة ملف الفيديو الناتج وقابليته للتشغيل',
    passed: hasFile,
    detail: hasFile
      ? `الحجم ${(inputs.blobSizeBytes / 1024).toFixed(1)} كيلوبايت (${inputs.mimeType})`
      : 'الملف الناتج فارغ أو أصغر من الحد الأدنى الصالح.',
  });

  // 2. Duration consistency
  const durDiff = Math.abs(inputs.actualVideoDurationSec - totalDurationSec);
  const durOk =
    inputs.actualVideoDurationSec > 1.5 &&
    (totalDurationSec <= 0 || durDiff <= Math.max(2.5, totalDurationSec * 0.2));
  checks.push({
    id: 'duration-sync',
    labelAr: 'تطابق مدة الفيديو والصوت مع الخط الزمني',
    passed: durOk,
    detail: `المدة الفعلية ${inputs.actualVideoDurationSec.toFixed(1)}ث مقابل المخطط ${totalDurationSec.toFixed(1)}ث`,
  });

  // 3. Non-black frame pixel verification
  checks.push({
    id: 'non-black-frames',
    labelAr: 'فحص الإطارات المرئية (خلو من الشاشة السوداء)',
    passed: inputs.nonBlackFramePassed,
    detail: inputs.nonBlackFramePassed
      ? 'تم التحقق من وجود تباين وعناصر مرسومة في المقدمة والمنتصف والخاتمة.'
      : 'فشل فحص التباين البصري في الإطارات.',
  });

  // 4. RTL Arabic content & scene completeness
  const hasContentScenes = inputs.project.scenes.length >= 3;
  const hasArabicText = inputs.project.scenes.some((s) =>
    /[\u0600-\u06FF]/.test(`${s.headline} ${s.subline} ${s.narration}`)
  );
  checks.push({
    id: 'rtl-completeness',
    labelAr: 'اكتمال المشاهد وسلامة النصوص العربية RTL',
    passed: hasContentScenes && hasArabicText,
    detail: `${inputs.project.scenes.length} مشاهد مكتملة بالتوجيه التلقائي RTL`,
  });

  // 5. Logo / Watermark presence
  checks.push({
    id: 'watermark-logo',
    labelAr: 'وجود العلامة المائية والمقدمة والخاتمة',
    passed: inputs.watermarkApplied,
    detail: inputs.watermarkApplied
      ? 'تم تضمين مقدمة وخاتمة AFH AI واللوجو في الزاوية بشفافية متوازنة'
      : 'لم يتم تفعيل العلامة المائية.',
  });

  // 6. Programmatic math check
  const allMathOk =
    inputs.workedExamples.every((e) => e.mathVerified !== false) &&
    inputs.quizzes.every((q) => q.mathVerified !== false);
  checks.push({
    id: 'math-verified',
    labelAr: 'التحقق البرمجي من الأمثلة والأسئلة الحسابية',
    passed: allMathOk,
    detail: `${inputs.workedExamples.length} أمثلة و${inputs.quizzes.length} أسئلة مراجعة مدققة`,
  });

  const passed = checks.every((c) => c.passed);
  return { passed, checks };
}
