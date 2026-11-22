import { buildStoryboardSyncPlan, getCanvasDimensions } from '../engine/timeline';
import { AI_UX_8_PROMPTS, DEVICE_UI_PROMPTS, type LayoutMode } from './layoutMode';
import type { AppSettings, ProjectState } from '../types/studio';

export type PromptDeviceTarget = LayoutMode | 'all';

export interface ProjectPromptExportPayload {
  markdown: string;
  jsonSpec: Record<string, unknown>;
}

export function buildProjectJsonSpec(
  project: ProjectState,
  settings?: Partial<AppSettings>,
  customImprovements = ''
): Record<string, unknown> {
  const dims = getCanvasDimensions(
    project.brand.aspectRatio,
    project.brand.customWidth,
    project.brand.customHeight
  );
  const rows = buildStoryboardSyncPlan(project);
  const totalSec = rows.reduce((sum, r) => sum + r.durationSec, 0);

  return {
    platform: 'AFH Nexus',
    identity: 'AFH Nexus — منصة الذكاء الاصطناعي',
    exportedAt: new Date().toISOString(),
    project: {
      title: project.title,
      subjectMode: project.subjectMode || 'general',
      aspectRatio: project.brand.aspectRatio,
      dimensions: dims,
      videoStyle: project.brand.videoStyle || 'whiteboard',
      colors: {
        primary: project.brand.primaryColor,
        accent: project.brand.accentColor,
        background: project.brand.backgroundColor,
      },
      voice: {
        provider: project.voiceProvider,
        geminiVoice: project.defaultVoice,
        elevenLabsVoiceId: project.elevenLabsVoiceId,
      },
      music: {
        trackId: project.musicTrackId || 'none',
        volume: project.musicVolume ?? 0.22,
      },
      sceneCount: rows.length,
      totalDurationSec: Number(totalSec.toFixed(1)),
      scenes: rows,
    },
    settings: settings || null,
    architecture: {
      frontend: 'Vite + React 19 + TypeScript + Tailwind CSS + Canvas 2D + MediaRecorder',
      backend: 'Express + SSE Streaming + @google/genai + Firebase Admin + Drizzle PostgreSQL',
      endpoints: [
        'GET /api/health',
        'GET /api/models',
        'POST /api/chat',
        'POST /api/chat/stream',
        'POST /api/generate-image',
        'POST /api/generate-video',
        'POST /api/generate-scenes',
        'POST /api/generate-sketch',
        'POST /api/analyze-file',
        'POST /api/transcribe',
        'POST /api/tts',
        'POST /api/elevenlabs/tts',
        'POST /api/voice/session',
        'GET/POST/PUT/DELETE /api/projects',
        'POST /api/export',
        'POST /api/project-prompt/export',
      ],
    },
    customImprovements: customImprovements.trim() || null,
  };
}

export function buildProjectMasterPrompt(
  project: ProjectState,
  customImprovements = '',
  targetDevice: PromptDeviceTarget = 'all',
  settings?: Partial<AppSettings>
): string {
  const dims = getCanvasDimensions(
    project.brand.aspectRatio,
    project.brand.customWidth,
    project.brand.customHeight
  );
  const rows = buildStoryboardSyncPlan(project);
  const totalSec = rows.reduce((sum, r) => sum + r.durationSec, 0);

  const lines: string[] = [
    '# AFH Nexus — ARTIFICIAL INTELLIGENCE PLATFORM & MEDIA SPECIFICATION PROMPT',
    '',
    '## 1. Platform & Project Overview',
    `- Platform Brand: AFH Nexus — منصة الذكاء الاصطناعي`,
    `- Project Title: ${project.title || 'Untitled AFH Nexus Project'}`,
    `- Brand Header & Watermark: ${project.brand.topTitle || 'AFH Nexus'} / ${project.brand.bottomTitle || 'AFH Nexus'}`,
    `- Domain Adaptation: ${project.subjectMode || 'general'}`,
    `- Visual Style: ${project.brand.videoStyle || 'whiteboard'}`,
    `- Canvas Aspect & Resolution: ${project.brand.aspectRatio} (${dims.width}x${dims.height})`,
    `- Color Palette: Primary ${project.brand.primaryColor} | Accent ${project.brand.accentColor} | Background ${project.brand.backgroundColor}`,
    `- Caption Style: ${project.brand.captionStyle || 'classic'}`,
    `- Drawing Speed: ${(project.brand.penSpeed || 1).toFixed(1)}x | Show Hand: ${project.brand.showPenHand !== false ? 'Yes' : 'No'} | Frame Lines: ${project.brand.showFrameLines ? 'Yes' : 'No'}`,
    `- Default Transition: ${project.brand.defaultTransition || 'fade'}`,
    `- Voiceover Provider: ${project.voiceProvider === 'elevenlabs' ? `ElevenLabs (${project.elevenLabsVoiceId})` : `Gemini TTS (${project.defaultVoice})`}`,
    `- Background Music: ${project.musicTrackId || 'none'} (Volume: ${Math.round((project.musicVolume ?? 0.22) * 100)}%)`,
    `- Scenes Count: ${rows.length} | Total Duration: ${totalSec.toFixed(1)}s`,
    settings?.defaultModel ? `- Preferred AI Model: ${settings.defaultModel}` : '',
    '',
    '## 2. Implemented Capabilities',
    '- Direct RTL Arabic AI Chat Workspace with SSE Streaming (/api/chat/stream), Stop Generation, Edit & Resend, Regenerate, Copy, Feedback, and Grounded Web Search option.',
    '- Dedicated AI Image Generator Workspace (/api/generate-image) with Aspect Ratios, Resolutions, Styles, Reference Image, Gallery Actions, and Direct Video Scene Injection.',
    '- Multi-Scene Canvas 2D Motion & Whiteboard Engine (0-Scene Clean Startup, Drag-and-Drop Reorder, Deletion down to 0 scenes, Per-Scene Transitions, Voiceover Sync, Web Audio Music Library).',
    '- Voice Dictation, Live Voice Turn-Based Conversation (/api/transcribe + TTS), and Gemini/ElevenLabs Voice Synthesis.',
    '- Persistent Cloud Storage (Firebase Google Auth + PostgreSQL Drizzle) + Full Application Settings + Client-side WebM/MP4 Video Export + PWA/PWABuilder APK Readiness.',
    '',
    '## 3. Scenes & Storyboard Plan',
  ].filter((x) => x !== undefined);

  if (rows.length === 0) {
    lines.push(
      '- [0 Scenes] Clean zero-scene startup state. Start by chatting with AFH Nexus, generating images or scenes from a prompt/file, adding a scene manually, or applying a template.'
    );
  } else {
    rows.forEach((row) => {
      const sc = project.scenes[row.sceneIndex];
      lines.push(
        `### Scene ${String(row.sceneIndex + 1).padStart(2, '0')} [${row.startSec.toFixed(1)}s -> ${row.endSec.toFixed(1)}s | ${row.durationSec.toFixed(1)}s]`,
        `- Headline: ${row.headline || '(none)'}`,
        `- Subline: ${row.subline || '(none)'}`,
        `- Callout: ${sc?.callout || '(none)'}`,
        `- Narration / Sync Segment: ${row.spokenSegment || '(none)'}`,
        `- Layout: ${sc?.layout || 'text-top-icon-bottom'} | Visual: ${row.visualSummary}`,
        `- Hand Action: ${row.handAction} | Image Reveal: ${sc?.imageRevealMode || 'outline-then-color'} | Transition: ${row.transition} (${row.transitionDurationSec.toFixed(2)}s)`
      );
    });
  }

  lines.push('', '## 4. Device-Specific UI/UX Prompts');
  if (targetDevice === 'all') {
    (['mobile', 'tablet', 'desktop'] as LayoutMode[]).forEach((mode) => {
      lines.push(`### [${mode.toUpperCase()}]`, DEVICE_UI_PROMPTS[mode].prompt, '');
    });
    lines.push('## 5. 8 Core System & UI/UX Module Prompts');
    AI_UX_8_PROMPTS.forEach((section) => {
      lines.push(`### [${section.titleEn}]`, section.prompt, '');
    });
  } else {
    lines.push(`### [${targetDevice.toUpperCase()}]`, DEVICE_UI_PROMPTS[targetDevice].prompt);
  }

  lines.push(
    '',
    '## 6. Known Environment Constraints & Recommended Next Upgrades',
    '- Signed Android APK compilation requires PWABuilder or Android SDK build pipeline outside the browser sandbox.',
    '- Client-side MediaRecorder export runs in real-time in the active browser tab; MP4 availability depends on browser codecs.',
    '- Billing-enabled Gemini API key or optional OpenAI/ElevenLabs secrets unlock higher-tier image/voice quotas cleanly via Settings > Secrets.'
  );

  if (customImprovements.trim()) {
    lines.push('', '## 7. Custom Improvements & Iteration Notes', customImprovements.trim());
  }

  return lines.join('\n');
}
