import type { AspectRatio, Scene } from '../types/studio';

export interface TimelineEntry {
  sceneIndex: number;
  scene: Scene;
  startSec: number;
  endSec: number;
}

export interface ScenePhases {
  /** 0..1 overall progress inside scene */
  rawProgress: number;
  /** 0..1 enter/draw progress of the icon / sketch / logo */
  iconProgress: number;
  /** 0..1 reveal progress of headline */
  headlineProgress: number;
  /** 0..1 reveal progress of subline */
  sublineProgress: number;
  /** 0..1 draw progress of divider line */
  dividerProgress: number;
  /** 0..1 reveal progress of contact callout */
  calloutProgress: number;
  /** 0..1 fade-out progress near the end of scene (0 = fully visible, 1 = faded) */
  exitFade: number;
  /** which stage is currently active for the pen tip */
  activeStage: 'icon' | 'headline' | 'subline' | 'divider' | 'callout' | 'hold' | 'exit';
}

export function clampEvenDimension(val: number | undefined, fallback: number): number {
  const num = Number.isFinite(val) ? Number(val) : fallback;
  const clamped = Math.max(320, Math.min(3840, Math.round(num)));
  return clamped % 2 === 0 ? clamped : clamped + 1;
}

export function getCanvasDimensions(
  aspectRatio: AspectRatio = '16:9',
  customWidth?: number,
  customHeight?: number
): {
  width: number;
  height: number;
} {
  switch (aspectRatio) {
    case '9:16':
      return { width: 1080, height: 1920 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '4:5':
      return { width: 1080, height: 1350 };
    case '4:3':
      return { width: 1440, height: 1080 };
    case '21:9':
      return { width: 1920, height: 820 };
    case 'custom':
      return {
        width: clampEvenDimension(customWidth, 1080),
        height: clampEvenDimension(customHeight, 1080),
      };
    case '16:9':
    default:
      return { width: 1280, height: 720 };
  }
}

/**
 * Automatically determines natural scene duration from audio length or text/element complexity,
 * so the user never has to manually guess a fixed duration.
 */
export function estimateAutoDurationSec(scene: Scene): number {
  if (scene.audioDurationSec && scene.audioDurationSec > 0) {
    return Number(Math.max(2.2, scene.audioDurationSec + 0.65).toFixed(1));
  }

  const combinedText = `${scene.headline} ${scene.subline} ${scene.callout ?? ''} ${scene.narration}`.trim();
  const words = combinedText ? combinedText.split(/\s+/).length : 0;
  const chars = combinedText.length;

  let base = 1.6;
  if (scene.layout !== 'text-only' && (scene.icon !== 'none' || scene.customStrokes?.length || scene.customImageDataUrl)) {
    base += 0.9;
  }
  if (scene.callout?.trim()) {
    base += 1.0;
  }
  if (scene.holdAtEnd) {
    base += 1.2;
  }

  const textTime = Math.max(words * 0.24, chars * 0.045);
  return Number(Math.max(2.5, base + textTime).toFixed(1));
}

export function getEffectiveSceneDuration(scene: Scene): number {
  if (scene.autoDuration !== false) {
    return estimateAutoDurationSec(scene);
  }
  return Math.max(1.5, scene.durationSec || 3.5);
}

export function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function detectTextDirection(text: string): 'rtl' | 'ltr' {
  const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  return arabicRegex.test(text) ? 'rtl' : 'ltr';
}

export function resolveSceneDirection(scene: Scene): 'rtl' | 'ltr' {
  if (scene.direction === 'rtl' || scene.direction === 'ltr') {
    return scene.direction;
  }
  return detectTextDirection(`${scene.headline} ${scene.subline} ${scene.callout ?? ''}`);
}

export function computeTimeline(scenes: Scene[]): {
  entries: TimelineEntry[];
  totalDurationSec: number;
} {
  let cursor = 0;
  const entries: TimelineEntry[] = scenes.map((scene, sceneIndex) => {
    const duration = getEffectiveSceneDuration(scene);
    const startSec = cursor;
    const endSec = cursor + duration;
    cursor = endSec;
    return {
      sceneIndex,
      scene,
      startSec,
      endSec,
    };
  });

  return {
    entries,
    totalDurationSec: cursor,
  };
}

export function findActiveScene(
  entries: TimelineEntry[],
  timeSec: number
): { entry: TimelineEntry; localTimeSec: number } | null {
  if (entries.length === 0) return null;

  const clamped = Math.max(0, timeSec);
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (clamped < entry.endSec || i === entries.length - 1) {
      return {
        entry,
        localTimeSec: Math.max(0, Math.min(clamped - entry.startSec, entry.endSec - entry.startSec)),
      };
    }
  }
  return null;
}

/**
 * Splits a scene's normalized timeline [0..1] into sequential whiteboard writing stages.
 * When scene.holdAtEnd is true, exitFade stays 0 so the final outro frame holds cleanly.
 */
export function computeScenePhases(
  localTimeSec: number,
  durationSec: number,
  scene: Scene,
  penSpeed = 1.0
): ScenePhases {
  const safeDur = Math.max(1.5, durationSec);
  const rawProgress = clamp01(localTimeSec / safeDur);

  const hasIcon =
    scene.layout !== 'text-only' &&
    (scene.icon !== 'none' ||
      scene.layout === 'logo-top-text-bottom' ||
      Boolean(scene.customStrokes && scene.customStrokes.length > 0) ||
      Boolean(scene.customImageDataUrl));
  const hasHeadline = scene.headline.trim().length > 0;
  const hasSubline = scene.subline.trim().length > 0;
  const hasDivider = scene.showDivider;
  const hasCallout = Boolean(scene.callout && scene.callout.trim().length > 0);

  // Exit fade takes final 8% unless holdAtEnd is enabled
  const exitStart = 0.92;
  const exitFade =
    !scene.holdAtEnd && rawProgress > exitStart
      ? clamp01((rawProgress - exitStart) / (1 - exitStart))
      : 0;

  // Active drawing finishes around 0.72..0.78 depending on penSpeed
  const drawBudget = Math.max(
    0.55,
    Math.min(0.82, 0.75 / Math.max(0.7, Math.min(1.5, penSpeed)))
  );

  const iconFirst =
    scene.layout === 'icon-top-text-bottom' || scene.layout === 'logo-top-text-bottom';

  interface StageSlot {
    key: 'icon' | 'headline' | 'subline' | 'divider' | 'callout';
    weight: number;
  }

  const orderedStages: StageSlot[] = [];
  if (iconFirst && hasIcon) orderedStages.push({ key: 'icon', weight: 1.15 });
  if (hasHeadline) orderedStages.push({ key: 'headline', weight: 1.15 });
  if (hasSubline) orderedStages.push({ key: 'subline', weight: 1.05 });
  if (hasDivider) orderedStages.push({ key: 'divider', weight: 0.45 });
  if (!iconFirst && hasIcon) orderedStages.push({ key: 'icon', weight: 1.15 });
  if (hasCallout) orderedStages.push({ key: 'callout', weight: 1.25 });

  const totalWeight = orderedStages.reduce((s, st) => s + st.weight, 0) || 1;

  const progressMap: Record<'icon' | 'headline' | 'subline' | 'divider' | 'callout', number> = {
    icon: hasIcon ? 0 : 1,
    headline: hasHeadline ? 0 : 1,
    subline: hasSubline ? 0 : 1,
    divider: hasDivider ? 0 : 1,
    callout: hasCallout ? 0 : 1,
  };

  let activeStage: ScenePhases['activeStage'] = exitFade > 0 ? 'exit' : 'hold';
  let cursor = 0;

  for (const stage of orderedStages) {
    const span = (stage.weight / totalWeight) * drawBudget;
    const start = cursor;
    const end = cursor + span;
    cursor = end;

    if (rawProgress >= end) {
      progressMap[stage.key] = 1;
    } else if (rawProgress >= start) {
      progressMap[stage.key] = clamp01((rawProgress - start) / Math.max(span, 0.0001));
      activeStage = stage.key;
    } else {
      progressMap[stage.key] = 0;
    }
  }

  if (rawProgress >= drawBudget && exitFade === 0) {
    activeStage = 'hold';
  }

  return {
    rawProgress,
    iconProgress: progressMap.icon,
    headlineProgress: progressMap.headline,
    sublineProgress: progressMap.subline,
    dividerProgress: progressMap.divider,
    calloutProgress: progressMap.callout,
    exitFade,
    activeStage,
  };
}
