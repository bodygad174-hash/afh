import { OFFICIAL_AFH_LOGO_PATH } from '../data/presets';
import type {
  AutomatedLessonRunResult,
  LessonAspectRatio,
  LessonInputConfig,
  LessonQuizItem,
  LessonStageId,
  LessonStageProgress,
  LessonVideoStyleMode,
  ProjectState,
  QualityReportEntry,
  Scene,
  ScientificReviewEntry,
  WorkedExampleBlock,
} from '../types/studio';
import { safeParseJsonResponse } from '../utils/httpUtils';
import { decodeAudioBase64 } from './audioUtils';
import { renderWhiteboardFrame } from './canvasRenderer';
import {
  buildWordTimingsFromText,
  runAutomatedVideoQAChecks,
} from './costEstimator';
import { resolveProjectMusicBuffer } from './musicLibrary';
import {
  AFH_EDU_PALETTE,
  getLessonDimensions,
  INITIAL_LESSON_STAGES,
  LESSON_SUBJECT_OPTIONS,
} from './systemInstructions';
import { computeTimeline, findActiveScene, getCanvasDimensions } from './timeline';

export interface RenderMp4Options {
  fps?: 30 | 60;
  format?: 'mp4' | 'webm';
  onProgress?: (pct: number) => void;
  cancelSignal?: { cancelled: boolean };
}

export interface RenderedVideoOutput {
  blob: Blob;
  mimeType: string;
  ext: 'mp4' | 'webm';
  width: number;
  height: number;
  actualDurationSec: number;
  nonBlackFramePassed: boolean;
}

function loadImageElement(src?: string, fallbackSrc?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (fallbackSrc && img.src !== fallbackSrc && !img.src.endsWith(fallbackSrc)) {
        img.src = fallbackSrc;
      } else {
        resolve(null);
      }
    };
    img.src = src;
  });
}

function loadVideoElement(src?: string): Promise<HTMLVideoElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.loop = true;
    vid.preload = 'auto';
    const done = (ok: boolean) => {
      vid.onloadeddata = null;
      vid.onerror = null;
      resolve(ok ? vid : null);
    };
    vid.onloadeddata = () => done(true);
    vid.onerror = () => done(false);
    vid.src = src;
  });
}

/**
 * Verifies a rendered Canvas frame is neither completely blank/black nor uniformly flat.
 */
export function inspectCanvasFrameContrast(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): boolean {
  try {
    const sampleW = Math.min(160, width);
    const sampleH = Math.min(160, height);
    const img = ctx.getImageData(
      Math.max(0, Math.floor((width - sampleW) / 2)),
      Math.max(0, Math.floor((height - sampleH) / 2)),
      sampleW,
      sampleH
    );
    const d = img.data;
    let minLum = 255;
    let maxLum = 0;
    let brightCount = 0;

    for (let i = 0; i < d.length; i += 16) {
      const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
      if (lum > 18) brightCount++;
    }

    return brightCount > 10 && maxLum - minLum >= 12;
  } catch {
    return true;
  }
}

/**
 * Shared client Canvas -> MediaRecorder -> Server FFmpeg H.264/AAC MP4 Exporter.
 * Used by both AutomatedLessonStudio (zero-stop pipeline) and ExportModal.
 */
export async function renderProjectAndExportVideo(
  project: ProjectState,
  options: RenderMp4Options = {}
): Promise<RenderedVideoOutput> {
  const fps: 30 | 60 = options.fps === 60 ? 60 : 30;
  const targetFormat = options.format || 'mp4';
  const dims = getCanvasDimensions(
    project.brand.aspectRatio,
    project.brand.customWidth,
    project.brand.customHeight
  );
  const { entries, totalDurationSec } = computeTimeline(project.scenes);
  if (entries.length === 0 || totalDurationSec <= 0) {
    throw new Error('لا يمكن تصدير مشروع فارغ (0 مشاهد).');
  }

  const offCanvas = document.createElement('canvas');
  offCanvas.width = dims.width;
  offCanvas.height = dims.height;
  const ctx = offCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تهيئة سياق الرسم Canvas 2D في المتصفح.');
  }

  let audioCtx: AudioContext | null = null;
  const sceneVideoMap = new Map<string, HTMLVideoElement>();
  const tracks: MediaStreamTrack[] = [];

  try {
    const [loadedLogo, loadedPen] = await Promise.all([
      loadImageElement(project.brand.logoDataUrl || OFFICIAL_AFH_LOGO_PATH, OFFICIAL_AFH_LOGO_PATH),
      loadImageElement(project.brand.customPenDataUrl),
    ]);

    const sceneImageMap = new Map<string, HTMLImageElement>();
    const sceneBeforeImageMap = new Map<string, HTMLImageElement>();
    await Promise.all(
      project.scenes.map(async (sc) => {
        if (sc.customImageDataUrl) {
          const img = await loadImageElement(sc.customImageDataUrl);
          if (img) sceneImageMap.set(sc.id, img);
        }
        if (sc.beforeImageDataUrl) {
          const bImg = await loadImageElement(sc.beforeImageDataUrl);
          if (bImg) sceneBeforeImageMap.set(sc.id, bImg);
        }
        if (sc.customVideoDataUrl) {
          const vid = await loadVideoElement(sc.customVideoDataUrl);
          if (vid) sceneVideoMap.set(sc.id, vid);
        }
      })
    );

    const videoStream = offCanvas.captureStream(fps);
    tracks.push(...videoStream.getVideoTracks());

    const hasVoiceAudio = project.scenes.some((s) => Boolean(s.audioBase64));
    const hasImportedVideoAudio = project.scenes.some(
      (s) => Boolean(s.customVideoDataUrl && s.preserveVideoAudio !== false)
    );
    const trackId = project.musicTrackId || 'none';
    const hasBgMusic =
      trackId !== 'none' && (trackId !== 'custom' || Boolean(project.customMusicDataUrl));
    const hasAnyAudio = hasVoiceAudio || hasBgMusic || hasImportedVideoAudio;

    if (hasAnyAudio) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const dest = audioCtx.createMediaStreamDestination();

      if (hasBgMusic) {
        const musicBuffer = await resolveProjectMusicBuffer(audioCtx, project);
        if (musicBuffer) {
          const musicGain = audioCtx.createGain();
          musicGain.gain.value = Math.max(0, Math.min(1, project.musicVolume ?? 0.14));
          const bgSrc = audioCtx.createBufferSource();
          bgSrc.buffer = musicBuffer;
          bgSrc.loop = true;
          bgSrc.connect(musicGain);
          musicGain.connect(dest);
          bgSrc.start(audioCtx.currentTime);
          bgSrc.stop(audioCtx.currentTime + totalDurationSec + 0.15);
        }
      }

      for (const entry of entries) {
        if (entry.scene.audioBase64) {
          try {
            const buffer = await decodeAudioBase64(audioCtx, entry.scene.audioBase64);
            const src = audioCtx.createBufferSource();
            src.buffer = buffer;
            src.connect(dest);
            src.start(audioCtx.currentTime + entry.startSec);
          } catch {
            // ignore corrupted audio clip
          }
        }
        if (entry.scene.customVideoDataUrl && entry.scene.preserveVideoAudio !== false) {
          try {
            const resp = await fetch(entry.scene.customVideoDataUrl);
            const arrBuf = await resp.arrayBuffer();
            const vidAudioBuf = await audioCtx.decodeAudioData(arrBuf);
            const vGain = audioCtx.createGain();
            vGain.gain.value = Math.max(0, Math.min(1, entry.scene.videoAudioVolume ?? 0.9));
            const vSrc = audioCtx.createBufferSource();
            vSrc.buffer = vidAudioBuf;
            vSrc.loop = true;
            vSrc.connect(vGain);
            vGain.connect(dest);
            const sceneDur = Math.max(0.1, entry.endSec - entry.startSec);
            vSrc.start(audioCtx.currentTime + entry.startSec);
            vSrc.stop(audioCtx.currentTime + entry.startSec + sceneDur);
          } catch {
            // ignore silent video track
          }
        }
      }
      tracks.push(...dest.stream.getAudioTracks());
    }

    const combinedStream = new MediaStream(tracks);
    const nativeMp4 =
      targetFormat === 'mp4' &&
      typeof MediaRecorder !== 'undefined' &&
      (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2') ||
        MediaRecorder.isTypeSupported('video/mp4'));

    const recorderMime = nativeMp4
      ? MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')
        ? 'video/mp4;codecs=avc1,mp4a.40.2'
        : 'video/mp4'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : 'video/webm';

    const recorder = new MediaRecorder(combinedStream, {
      mimeType: recorderMime,
      videoBitsPerSecond: fps === 60 ? 7_500_000 : 5_500_000,
    });

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    const recordingDone = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: nativeMp4 ? 'video/mp4' : 'video/webm' }));
      };
    });

    const checkpointTimes = [
      Math.min(0.6, totalDurationSec * 0.1),
      totalDurationSec * 0.5,
      Math.max(0.1, totalDurationSec - 0.6),
    ];
    const checkpointResults = [false, false, false];
    let nextCheckpointIdx = 0;

    recorder.start(200);
    const startMs = performance.now();
    let activeExportVideoId: string | null = null;

    await new Promise<void>((resolve, reject) => {
      const step = () => {
        if (options.cancelSignal?.cancelled) {
          reject(new Error('تم إلغاء عملية التصدير.'));
          return;
        }
        const elapsedSec = (performance.now() - startMs) / 1000;
        const clamped = Math.min(elapsedSec, totalDurationSec);
        const match = findActiveScene(entries, clamped);
        const sceneImg = match ? sceneImageMap.get(match.entry.scene.id) ?? null : null;
        const beforeImg = match ? sceneBeforeImageMap.get(match.entry.scene.id) ?? null : null;
        const sceneVideo = match ? sceneVideoMap.get(match.entry.scene.id) ?? null : null;

        if (match && sceneVideo && activeExportVideoId !== match.entry.scene.id) {
          sceneVideoMap.forEach((v, id) => {
            if (id !== match.entry.scene.id && !v.paused) v.pause();
          });
          sceneVideo.currentTime = 0;
          sceneVideo.play().catch(() => {});
          activeExportVideoId = match.entry.scene.id;
        }

        renderWhiteboardFrame(ctx, project, clamped, {
          logoImg: loadedLogo,
          sceneImg,
          beforeImg,
          penImg: loadedPen,
          sceneVideo,
        });

        while (
          nextCheckpointIdx < checkpointTimes.length &&
          clamped >= checkpointTimes[nextCheckpointIdx]
        ) {
          checkpointResults[nextCheckpointIdx] = inspectCanvasFrameContrast(
            ctx,
            dims.width,
            dims.height
          );
          nextCheckpointIdx++;
        }

        const renderPct =
          targetFormat === 'mp4'
            ? Math.min(82, Math.round((clamped / totalDurationSec) * 82))
            : Math.min(99, Math.round((clamped / totalDurationSec) * 99));
        options.onProgress?.(renderPct);

        if (elapsedSec >= totalDurationSec) {
          resolve();
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    tracks.forEach((t) => t.stop());
    if (audioCtx && audioCtx.state !== 'closed') {
      await audioCtx.close();
    }

    const rawBlob = await recordingDone;
    if (rawBlob.size < 1000) {
      throw new Error('ملف الفيديو المبدئي فارغ أو لم يكتمل تسجيله.');
    }

    const nonBlackFramePassed = checkpointResults.filter(Boolean).length >= 2;

    if (targetFormat === 'webm') {
      options.onProgress?.(100);
      return {
        blob: rawBlob,
        mimeType: 'video/webm',
        ext: 'webm',
        width: dims.width,
        height: dims.height,
        actualDurationSec: Number(totalDurationSec.toFixed(2)),
        nonBlackFramePassed,
      };
    }

    // Transcode through server FFmpeg to guarantee valid H.264/AAC .mp4 across all devices
    options.onProgress?.(88);
    const transcodeRes = await fetch(
      `/api/export/transcode-mp4?width=${dims.width}&height=${dims.height}&fps=${fps}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': rawBlob.type.startsWith('video/') ? rawBlob.type : 'application/octet-stream',
        },
        body: rawBlob,
      }
    );

    if (!transcodeRes.ok) {
      const errData = await safeParseJsonResponse<{ error?: string }>(transcodeRes).catch(() => ({
        error: 'فشل تحويل الفيديو إلى MP4 على الخادم.',
      }));
      throw new Error(errData.error || 'فشل تحويل الفيديو إلى MP4.');
    }

    const mp4Blob = await transcodeRes.blob();
    const headerDur = Number(transcodeRes.headers.get('X-AFH-Duration-Sec') || totalDurationSec);
    options.onProgress?.(100);

    // Record validated export metadata cleanly
    fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: project.title,
        width: dims.width,
        height: dims.height,
        fps,
        format: 'mp4',
        sceneCount: entries.length,
        totalDurationSec: headerDur || totalDurationSec,
        status: 'completed',
      }),
    }).catch(() => {});

    return {
      blob: mp4Blob,
      mimeType: 'video/mp4',
      ext: 'mp4',
      width: dims.width,
      height: dims.height,
      actualDurationSec: Number((headerDur || totalDurationSec).toFixed(2)),
      nonBlackFramePassed,
    };
  } finally {
    sceneVideoMap.forEach((v) => {
      v.pause();
      v.removeAttribute('src');
    });
    tracks.forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
  }
}

async function fetchWithAutoRetry<T>(
  fn: () => Promise<T>,
  labelAr: string,
  qualityReport: QualityReportEntry[],
  stageLabel: string,
  maxRetries = 2
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const nonRetryable = /PROVIDER_UNCONFIGURED|PAID_KEY_REQUIRED|يرجى إدخال/i.test(msg);
      if (nonRetryable || attempt === maxRetries) {
        throw err;
      }
      qualityReport.push({
        id: `retry-${stageLabel}-${Date.now()}-${attempt}`,
        stage: stageLabel,
        severity: 'warning',
        retryCount: attempt + 1,
        message: `إعادة محاولة تلقائية (${attempt + 1}/${maxRetries}) لـ ${labelAr} بعد تعثر مؤقت: ${msg.slice(0, 90)}`,
      });
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export interface AutomatedPipelineCallbacks {
  onStagesUpdate: (stages: LessonStageProgress[]) => void;
  onProjectPreviewUpdate?: (project: ProjectState) => void;
  onLogEntry?: (entry: QualityReportEntry) => void;
}

/**
 * Full 9-Stage Zero-Stop Automated Educational Lesson Video Production Engine.
 */
export async function runAutomatedLessonPipeline(
  input: LessonInputConfig,
  brandOptions: {
    logoDataUrl?: string;
    watermarkOpacity?: number;
  },
  callbacks: AutomatedPipelineCallbacks
): Promise<AutomatedLessonRunResult> {
  let stages: LessonStageProgress[] = INITIAL_LESSON_STAGES.map((s) => ({ ...s }));
  const qualityReport: QualityReportEntry[] = [];

  const updateStage = (
    id: LessonStageId,
    status: LessonStageProgress['status'],
    detail?: string,
    retryCount?: number
  ) => {
    stages = stages.map((st) =>
      st.id === id
        ? {
            ...st,
            status,
            detail: detail ?? st.detail,
            retryCount: retryCount ?? st.retryCount,
          }
        : st
    );
    callbacks.onStagesUpdate(stages);
  };

  const logEntry = (entry: QualityReportEntry) => {
    qualityReport.push(entry);
    callbacks.onLogEntry?.(entry);
  };

  // --- Stage 1 & 2 & 3: Analyze + Scientific Review + Comprehension Keys ---
  updateStage('analyze', 'running', 'جاري قراءة النص والمرفقات واستخراج المفاهيم الأساسية...');
  const analysis = await fetchWithAutoRetry(
    async () => {
      const res = await fetch('/api/lesson/analyze-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: input.subject,
          lessonTitle: input.lessonTitle,
          gradeLevel: input.gradeLevel,
          sourceText: input.sourceText,
          extraNotes: input.extraNotes,
          strictAdherence: input.strictAdherence,
          sourceAttachments: input.sourceAttachments,
          qaAttachments: input.qaAttachments,
          referenceAttachments: input.referenceAttachments,
        }),
      });
      const data = await safeParseJsonResponse<{
        headings: string[];
        definitions: Array<{ term: string; definition: string }>;
        lawsOrFormulas: string[];
        comprehensionKeys: Array<{ concept: string; toolKind: string; rationale: string }>;
        scientificReview: ScientificReviewEntry[];
        workedExamples: WorkedExampleBlock[];
        quizzes: LessonQuizItem[];
        mathVerificationNotes: string[];
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || 'تعذر تحليل الدرس.');
      return data;
    },
    'تحليل المصادر',
    qualityReport,
    'Stage 1-3'
  );

  updateStage('analyze', 'completed', `تم استخراج ${analysis.headings.length} محاور رئيسية للدرس.`);
  updateStage(
    'review',
    'completed',
    analysis.scientificReview.length > 0
      ? `تم تدقيق الدرس وتسجيل ${analysis.scientificReview.length} ملاحظة/تصحيح علمي.`
      : 'تمت المراجعة العلمية والحسابية بنجاح دون أخطاء جوهرية.'
  );
  updateStage(
    'comprehension',
    'completed',
    `تم اختيار ${analysis.comprehensionKeys.length} أداة فهم ومحاكاة تفاعلية.`
  );

  for (const note of analysis.mathVerificationNotes || []) {
    logEntry({
      id: `math-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      stage: 'Stage 2',
      severity: 'info',
      message: note,
    });
  }

  // --- Stage 4 & 6: Egyptian Arabic Script & Scene Breakdown ---
  updateStage('script', 'running', 'جاري صياغة السيناريو باللهجة المصرية وتقسيم المشاهد...');
  const scriptData = await fetchWithAutoRetry(
    async () => {
      const res = await fetch('/api/lesson/script-scenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: input.subject,
          lessonTitle: input.lessonTitle,
          gradeLevel: input.gradeLevel,
          aspectRatio: input.aspectRatio,
          videoStyleMode: input.videoStyleMode,
          analysis,
        }),
      });
      const data = await safeParseJsonResponse<{
        scenes: Scene[];
        qualityNotes?: QualityReportEntry[];
        error?: string;
      }>(res);
      if (!res.ok || !Array.isArray(data.scenes)) {
        throw new Error(data.error || 'تعذر بناء مشاهد السيناريو.');
      }
      return data;
    },
    'كتابة السيناريو وتقسيم المشاهد',
    qualityReport,
    'Stage 4'
  );

  for (const qn of scriptData.qualityNotes || []) {
    logEntry(qn);
  }

  const dims = getLessonDimensions(input.aspectRatio as LessonAspectRatio);
  const subjectMeta =
    LESSON_SUBJECT_OPTIONS.find((s) => s.id === input.subject) || LESSON_SUBJECT_OPTIONS[5];

  let scenes: Scene[] = scriptData.scenes;

  updateStage('script', 'completed', `تمت كتابة سيناريو ${scenes.length} مشهد بلهجة مصرية واضحة.`);
  updateStage('scenes', 'completed', `اكتمل هيكل المشاهد (مقدمة + شرح + أمثلة + اختبارات + خاتمة).`);

  const buildCurrentProject = (sceneList: Scene[]): ProjectState => ({
    title: `${input.lessonTitle} — ${subjectMeta.labelAr}`,
    subjectMode: subjectMeta.subjectMode,
    voiceProvider: 'gemini',
    defaultVoice: 'Charon',
    elevenLabsVoiceId: '',
    musicTrackId: 'calm-edu',
    musicVolume: 0.12,
    brand: {
      aspectRatio: 'custom',
      customWidth: dims.width,
      customHeight: dims.height,
      videoStyle: 'whiteboard',
      showPenHand: true,
      topTitle: 'AFH AI',
      bottomTitle: 'AFH AI',
      primaryColor: AFH_EDU_PALETTE.deepNavy,
      accentColor: AFH_EDU_PALETTE.electricBlue,
      royalColor: AFH_EDU_PALETTE.turquoise,
      backgroundColor: AFH_EDU_PALETTE.whiteboardBg,
      logoDataUrl: brandOptions.logoDataUrl || OFFICIAL_AFH_LOGO_PATH,
      captionStyle: 'classic',
      brandProfileName: 'هوية AFH AI التعليمية',
      showFrameLines: true,
      penSpeed: 1.0,
      sleeveColor: AFH_EDU_PALETTE.deepNavy,
      defaultTransition: 'slide-left',
      enableIntroOutro: true,
      removeDarkLogoBg: true,
      watermarkOpacity: brandOptions.watermarkOpacity ?? 0.3,
    },
    scenes: sceneList,
  });

  callbacks.onProjectPreviewUpdate?.(buildCurrentProject(scenes));

  // --- Stage 5: Timed TTS Narration & Word Timings ---
  updateStage('audio', 'running', 'جاري توليد التعليق الصوتي ومزامنة الكلمات مع القلم...');
  let ttsDoneCount = 0;
  const narratedScenes: Scene[] = [];

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    if (sc.introOutroKind || !sc.narration?.trim()) {
      narratedScenes.push({
        ...sc,
        wordTimings: buildWordTimingsFromText(sc.headline, sc.durationSec),
      });
      continue;
    }

    try {
      const tts = await fetchWithAutoRetry(
        async () => {
          const res = await fetch('/api/lesson/tts-timed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: sc.narration,
              voiceId: input.voiceId,
            }),
          });
          const data = await safeParseJsonResponse<{
            audioBase64: string;
            mimeType: string;
            durationSec: number;
            wordTimings: Scene['wordTimings'];
            error?: string;
          }>(res);
          if (!res.ok || !data.audioBase64) {
            throw new Error(data.error || 'تعذر توليد الصوت للمشهد.');
          }
          return data;
        },
        `التعليق الصوتي للمشهد ${i + 1}`,
        qualityReport,
        'Stage 5',
        1
      );

      ttsDoneCount++;
      updateStage('audio', 'running', `تم توليد صوت ${ttsDoneCount} مشهد بمزامنة الكلمات...`);
      narratedScenes.push({
        ...sc,
        audioBase64: tts.audioBase64,
        audioDurationSec: tts.durationSec,
        durationSec: Math.max(4.5, Number((tts.durationSec + 0.55).toFixed(2))),
        autoDuration: false,
        wordTimings: tts.wordTimings,
      });
    } catch (ttsErr) {
      const msg = ttsErr instanceof Error ? ttsErr.message : String(ttsErr);
      logEntry({
        id: `tts-fallback-${i}`,
        sceneIndex: i + 1,
        stage: 'Stage 5',
        severity: 'fallback',
        message: `تعذر توليد الصوت للمشهد ${i + 1} (${msg.slice(0, 80)})؛ تم الحفاظ على توقيت العرض البصري.`,
        fallbackUsed: 'proportional-word-timing',
      });
      narratedScenes.push({
        ...sc,
        wordTimings: buildWordTimingsFromText(sc.headline + ' ' + sc.subline, sc.durationSec),
      });
    }
  }

  scenes = narratedScenes;
  updateStage('audio', 'completed', `اكتمل التعليق الصوتي (${ttsDoneCount} مقاطع صوتية متزامنة).`);
  callbacks.onProjectPreviewUpdate?.(buildCurrentProject(scenes));

  // --- Stage 7: Whiteboard / AI Images / Image-to-Video Execution ---
  updateStage('visuals', 'running', 'جاري تنفيذ السبورة الذكية والرسوم المولّدة والمحاكاة...');
  const visualScenes: Scene[] = [];

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    if (
      sc.visualMode === 'animated-image' &&
      input.videoStyleMode !== 'whiteboard' &&
      sc.imageMotionPrompt
    ) {
      updateStage('visuals', 'running', `جاري توليد وتحريك المشهد البصري ${i + 1}...`);
      try {
        const res = await fetch('/api/lesson/scene-visual', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: sc.imageMotionPrompt,
            aspectRatio: input.aspectRatio,
            tryVideoAnimation: input.videoStyleMode === 'animated-images',
          }),
        });
        const vis = await safeParseJsonResponse<{
          status: 'generated' | 'fallback';
          imageDataUrl?: string;
          videoDataUrl?: string;
          fallbackMode?: string;
          reason?: string;
        }>(res);

        if (vis.reason) {
          logEntry({
            id: `vis-${i}`,
            sceneIndex: i + 1,
            stage: 'Stage 7',
            severity: 'fallback',
            message: vis.reason,
            fallbackUsed: vis.fallbackMode || 'whiteboard-vector-shapes',
          });
        }

        if (vis.videoDataUrl || vis.imageDataUrl) {
          visualScenes.push({
            ...sc,
            customVideoDataUrl: vis.videoDataUrl,
            customImageDataUrl: vis.imageDataUrl,
            imageRevealMode: 'standard',
          });
          continue;
        }
      } catch (err) {
        logEntry({
          id: `vis-err-${i}`,
          sceneIndex: i + 1,
          stage: 'Stage 7',
          severity: 'fallback',
          message: `تعذر جلب صورة المشهد ${i + 1}: ${err instanceof Error ? err.message : 'خطأ شبكة'}؛ تم التحويل للسبورة المتجهة.`,
          fallbackUsed: 'whiteboard-vector-shapes',
        });
      }

      visualScenes.push({
        ...sc,
        visualMode: 'whiteboard',
      });
      continue;
    }

    visualScenes.push(sc);
  }

  scenes = visualScenes;
  const finalProject = buildCurrentProject(scenes);
  callbacks.onProjectPreviewUpdate?.(finalProject);
  updateStage('visuals', 'completed', 'تم تجهيز جميع المشاهد والرسوم والسبورة التفاعلية.');

  // --- Stage 8: Composite + Intro/Outro + Watermark + Export MP4 ---
  updateStage('composite', 'running', 'جاري مونتاج الإطارات والصوت وتحويل الفيديو إلى MP4...');
  const exported = await renderProjectAndExportVideo(finalProject, {
    fps: 30,
    format: 'mp4',
    onProgress: (pct) => {
      updateStage('composite', 'running', `جاري التصدير والدمج (${pct}%)...`);
    },
  });
  updateStage(
    'composite',
    'completed',
    `تم تصدير ملف MP4 بدقة ${exported.width}×${exported.height} @ 30 FPS.`
  );

  // --- Stage 9: Automated QA Gate ---
  updateStage('qa', 'running', 'جاري فحص الجودة الآلي (الصوت + الإطارات + الدقة)...');
  const qaValidation = runAutomatedVideoQAChecks({
    project: finalProject,
    blobSizeBytes: exported.blob.size,
    mimeType: exported.mimeType,
    actualVideoDurationSec: exported.actualDurationSec,
    nonBlackFramePassed: exported.nonBlackFramePassed,
    watermarkApplied: Boolean(finalProject.brand.logoDataUrl),
    workedExamples: analysis.workedExamples,
    quizzes: analysis.quizzes,
  });

  if (!qaValidation.passed) {
    updateStage('qa', 'error', 'فشل أحد فحوصات الجودة النهائية قبل التسليم.');
    for (const c of qaValidation.checks.filter((x) => !x.passed)) {
      logEntry({
        id: `qa-fail-${c.id}`,
        stage: 'Stage 9',
        severity: 'warning',
        message: `${c.labelAr}: ${c.detail}`,
      });
    }
    throw new Error('لم يجتز الفيديو فحص الجودة النهائي (Stage 9 QA). راجع تقرير الجودة.');
  }

  updateStage('qa', 'completed', 'اجتاز الفيديو جميع فحوصات الجودة بنجاح!');
  const videoUrl = URL.createObjectURL(exported.blob);
  const safeSlug = input.lessonTitle.trim().replace(/\s+/g, '_') || 'afh_lesson';

  return {
    videoUrl,
    videoBlobSizeBytes: exported.blob.size,
    videoMimeType: exported.mimeType,
    fileName: `${safeSlug}_${exported.width}x${exported.height}.mp4`,
    width: exported.width,
    height: exported.height,
    fps: 30,
    durationSec: exported.actualDurationSec,
    project: finalProject,
    analysisSummary: {
      headings: analysis.headings,
      definitionsCount: analysis.definitions.length,
      lawsCount: analysis.lawsOrFormulas.length,
      comprehensionKeys: analysis.comprehensionKeys.map((k) => `${k.concept} (${k.toolKind})`),
    },
    scientificReview: analysis.scientificReview,
    workedExamples: analysis.workedExamples,
    quizzes: analysis.quizzes,
    qualityReport,
    qaValidation,
  };
}
