import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoryboardSyncPlan,
  computeScenePhases,
  computeTimeline,
  deleteSceneFromList,
  detectTextDirection,
  estimateAutoDurationSec,
  findActiveScene,
  getCanvasDimensions,
  getEffectiveSceneDuration,
} from './timeline';
import { getStrokeLength, ICON_DEFINITIONS, sampleStrokeAt } from './icons';
import { EMPTY_INITIAL_PROJECT } from '../data/presets';
import { AFH_COLORS } from '../theme/designTokens';
import { buildProjectJsonSpec, buildProjectMasterPrompt } from '../utils/promptExporter';
import {
  MOBILE_TABS,
  resolveLayoutMode,
  TABLET_DRAWER_TABS,
} from '../utils/layoutMode';
import {
  createEmptyChatSession,
  detectVideoGenerationIntent,
  parseInlineSegments,
  parseMarkdownBlocks,
  stripChatBinaryDataForStorage,
} from '../utils/chatHelpers';
import { DEFAULT_APP_SETTINGS } from '../utils/settingsStorage';
import type { ProjectState, Scene } from '../types/studio';

const SAMPLE_SCENES: Scene[] = [
  {
    id: 's1',
    headline: 'أهلاً وسهلاً بكم',
    subline: 'في عالم الذكاء الاصطناعي والإبداع',
    narration: 'أهلاً وسهلاً بكم في عالم الذكاء الاصطناعي والإبداع',
    icon: 'lightbulb',
    layout: 'text-top-icon-bottom',
    showDivider: false,
    autoDuration: false,
    direction: 'auto',
    headlineColor: 'accent',
    sublineColor: 'primary',
    durationSec: 3.5,
  },
  {
    id: 's2',
    headline: 'AFH AI',
    subline: 'ذكاء اصطناعي متكامل',
    callout: 'للتواصل المباشر: 01030133360',
    narration: 'AFH AI ذكاء اصطناعي متكامل. للتواصل المباشر 01030133360',
    icon: 'rocket',
    layout: 'logo-top-text-bottom',
    showDivider: true,
    holdAtEnd: true,
    autoDuration: false,
    direction: 'auto',
    headlineColor: 'primary',
    sublineColor: 'accent',
    durationSec: 10.0,
    customVideoDataUrl: 'data:video/mp4;base64,AAA',
    preserveVideoAudio: true,
    videoAudioVolume: 0.85,
  },
];

test('getCanvasDimensions returns exact dimensions for all presets and clamps custom sizes', () => {
  assert.deepEqual(getCanvasDimensions('16:9'), { width: 1280, height: 720 });
  assert.deepEqual(getCanvasDimensions('9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getCanvasDimensions('1:1'), { width: 1080, height: 1080 });
  assert.deepEqual(getCanvasDimensions('4:5'), { width: 1080, height: 1350 });
  assert.deepEqual(getCanvasDimensions('4:3'), { width: 1440, height: 1080 });
  assert.deepEqual(getCanvasDimensions('21:9'), { width: 1920, height: 820 });
  assert.deepEqual(getCanvasDimensions('custom', 1001, 1500), { width: 1002, height: 1500 });
  assert.deepEqual(getCanvasDimensions('custom', 100, 9999), { width: 320, height: 3840 });
});

test('estimateAutoDurationSec scales naturally and manual duration enforces 1.8s floor', () => {
  const shortScene: Scene = {
    ...SAMPLE_SCENES[0],
    headline: 'مرحباً',
    subline: '',
    narration: 'مرحباً',
    autoDuration: true,
  };
  const longScene: Scene = {
    ...SAMPLE_SCENES[0],
    headline: 'تحليل الملفات وتوليد المشاهد البصرية بالذكاء الاصطناعي المتقدم',
    subline: 'مع شرح مبسط ورسومات توضيحية متصلة تساعد على الفهم السريع',
    narration:
      'تحليل الملفات وتوليد المشاهد البصرية بالذكاء الاصطناعي المتقدم مع شرح مبسط ورسومات توضيحية متصلة تساعد على الفهم السريع',
    autoDuration: true,
  };
  assert.ok(estimateAutoDurationSec(longScene) > estimateAutoDurationSec(shortScene));

  const voicedScene: Scene = {
    ...shortScene,
    audioDurationSec: 5.2,
  };
  assert.equal(estimateAutoDurationSec(voicedScene), 5.9);

  const clampedManual: Scene = {
    ...SAMPLE_SCENES[0],
    autoDuration: false,
    durationSec: 0.4,
  };
  assert.equal(getEffectiveSceneDuration(clampedManual), 1.8);
});

test('deleteSceneFromList removes scenes cleanly down to 0 scenes', () => {
  const afterFirst = deleteSceneFromList(SAMPLE_SCENES, 's1');
  assert.equal(afterFirst.length, 1);
  assert.equal(afterFirst[0].id, 's2');
  assert.equal(afterFirst[0].preserveVideoAudio, true);
  assert.equal(afterFirst[0].videoAudioVolume, 0.85);

  const afterFinal = deleteSceneFromList(afterFirst, 's2');
  assert.equal(afterFinal.length, 0);
  assert.deepEqual(afterFinal, []);
});

test('detectTextDirection detects Arabic as rtl and English as ltr', () => {
  assert.equal(detectTextDirection('أهلاً وسهلاً بكم'), 'rtl');
  assert.equal(detectTextDirection('AFH AI'), 'ltr');
  assert.equal(detectTextDirection('معاكم AFH AI'), 'rtl');
});

test('computeTimeline builds contiguous non-overlapping scene windows', () => {
  const { entries, totalDurationSec } = computeTimeline(SAMPLE_SCENES);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].startSec, 0);
  assert.equal(entries[0].endSec, 3.5);
  assert.equal(entries[1].startSec, 3.5);
  assert.equal(entries[1].endSec, 13.5);
  assert.equal(totalDurationSec, 13.5);
});

test('findActiveScene resolves scene and localTimeSec across boundary', () => {
  const { entries } = computeTimeline(SAMPLE_SCENES);
  const first = findActiveScene(entries, 1.25);
  assert.ok(first);
  assert.equal(first.entry.sceneIndex, 0);
  assert.equal(first.localTimeSec, 1.25);

  const second = findActiveScene(entries, 4.0);
  assert.ok(second);
  assert.equal(second.entry.sceneIndex, 1);
  assert.equal(second.localTimeSec, 0.5);
});

test('computeScenePhases sequences callout and preserves holdAtEnd without exit fade', () => {
  const outro = SAMPLE_SCENES[1];
  const midCallout = computeScenePhases(6.2, outro.durationSec, outro, 1.0);
  assert.equal(midCallout.activeStage, 'callout');
  assert.ok(midCallout.calloutProgress > 0 && midCallout.calloutProgress < 1);
  assert.equal(midCallout.dividerProgress, 1);

  const endHold = computeScenePhases(9.8, outro.durationSec, outro, 1.0);
  assert.equal(endHold.activeStage, 'hold');
  assert.equal(endHold.calloutProgress, 1);
  assert.equal(endHold.exitFade, 0);
});

test('icon stroke length and sampling return exact endpoints', () => {
  const strokes = ICON_DEFINITIONS['open-book'].strokes;
  assert.ok(strokes.length >= 5);
  const seg: [number, number][] = [
    [0, 0],
    [30, 0],
    [30, 40],
  ];
  assert.equal(getStrokeLength(seg), 70);
  const mid = sampleStrokeAt(seg, 30);
  assert.equal(mid.x, 30);
  assert.equal(mid.y, 0);
  const end = sampleStrokeAt(seg, 70);
  assert.equal(end.x, 30);
  assert.equal(end.y, 40);
});

test('computeScenePhases scales drawing progress across 0.3x-3.0x speed and tracks enterProgress', () => {
  const fastScene: Scene = {
    ...SAMPLE_SCENES[0],
    penSpeed: 2.5,
    transition: 'slide-left',
    transitionDurationSec: 0.6,
  };
  const slowScene: Scene = {
    ...SAMPLE_SCENES[0],
    penSpeed: 0.5,
    transition: 'none',
  };

  const fastMid = computeScenePhases(1.0, 4.0, fastScene, 1.0);
  const slowMid = computeScenePhases(1.0, 4.0, slowScene, 1.0);

  assert.ok(fastMid.headlineProgress > slowMid.headlineProgress);
  assert.ok(fastMid.enterProgress === 1);

  const entering = computeScenePhases(0.3, 4.0, fastScene, 1.0);
  assert.ok(entering.enterProgress > 0.4 && entering.enterProgress < 0.6);
  assert.equal(slowMid.enterProgress, 1);
});

test('buildStoryboardSyncPlan links timing, narration segment, visual summary, and hand action', () => {
  const project: ProjectState = {
    title: 'مشروع علوم',
    subjectMode: 'science',
    voiceProvider: 'gemini',
    defaultVoice: 'Charon',
    elevenLabsVoiceId: 'v1',
    brand: {
      aspectRatio: '16:9',
      topTitle: 'AFH AI',
      bottomTitle: 'AFH AI',
      primaryColor: '#2A3890',
      accentColor: '#00BFB2',
      backgroundColor: '#FFFFFF',
      showFrameLines: true,
      penSpeed: 1.0,
      sleeveColor: '#0F2B46',
      defaultTransition: 'zoom-in',
    },
    scenes: [
      {
        ...SAMPLE_SCENES[0],
        imageRevealMode: 'outline-then-color',
        customImageDataUrl: 'data:image/png;base64,AAA',
        syncSegment: 'مقدمة العرض التقني التمهيدية',
      },
      {
        ...SAMPLE_SCENES[1],
        transition: 'slide-up',
      },
    ],
  };

  const rows = buildStoryboardSyncPlan(project);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].spokenSegment, 'مقدمة العرض التقني التمهيدية');
  assert.equal(rows[0].handAction, 'sketch-then-color');
  assert.equal(rows[0].transition, 'zoom-in');
  assert.equal(rows[1].transition, 'slide-up');
  assert.equal(rows[1].handAction, 'point-and-highlight');
});

test('AFH AI brand palette, 0-scene startup project, and spec export match specification', () => {
  assert.equal(AFH_COLORS.electricBlue, '#1677FF');
  assert.equal(AFH_COLORS.royalBlue, '#1677FF');
  assert.equal(AFH_COLORS.strongBlue, '#00D5FF');
  assert.equal(AFH_COLORS.navy, '#080D19');
  assert.equal(AFH_COLORS.turquoise, '#00E6C7');
  assert.equal(AFH_COLORS.brightTurquoise, '#00E6C7');
  assert.equal(AFH_COLORS.coral, '#FF6F61');
  assert.equal(AFH_COLORS.success, '#10B981');

  assert.equal(EMPTY_INITIAL_PROJECT.scenes.length, 0);
  assert.equal(EMPTY_INITIAL_PROJECT.brand.bottomTitle, 'AFH AI');
  assert.equal(DEFAULT_APP_SETTINGS.theme, 'dark');
  assert.equal(DEFAULT_APP_SETTINGS.defaultModel, 'afh-flash');

  const { entries, totalDurationSec } = computeTimeline(EMPTY_INITIAL_PROJECT.scenes);
  assert.equal(entries.length, 0);
  assert.equal(totalDurationSec, 0);
  assert.equal(findActiveScene(entries, 0), null);

  const promptText = buildProjectMasterPrompt(EMPTY_INITIAL_PROJECT, 'إضافة أمثلة تفاعلية');
  assert.ok(promptText.includes('AFH AI'));
  assert.ok(promptText.includes('Scenes Count: 0'));
  assert.ok(promptText.includes('[0 Scenes]'));
  assert.ok(promptText.includes('إضافة أمثلة تفاعلية'));
  assert.ok(promptText.includes('[MOBILE]'));
  assert.ok(promptText.includes('[TABLET]'));
  assert.ok(promptText.includes('[DESKTOP]'));

  const jsonSpec = buildProjectJsonSpec(EMPTY_INITIAL_PROJECT, DEFAULT_APP_SETTINGS, 'تحديث') as {
    platform: string;
    project: { sceneCount: number };
    customImprovements: string;
  };
  assert.equal(jsonSpec.platform, 'AFH AI');
  assert.equal(jsonSpec.project.sceneCount, 0);
  assert.equal(jsonSpec.customImprovements, 'تحديث');
});

test('resolveLayoutMode selects mobile, tablet, desktop and honors AFH AI mobile 4-tab bar', () => {
  assert.equal(resolveLayoutMode(390), 'mobile');
  assert.equal(resolveLayoutMode(767), 'mobile');
  assert.equal(resolveLayoutMode(768), 'tablet');
  assert.equal(resolveLayoutMode(820), 'tablet');
  assert.equal(resolveLayoutMode(1023), 'tablet');
  assert.equal(resolveLayoutMode(1024), 'desktop');
  assert.equal(resolveLayoutMode(1440), 'desktop');
  assert.equal(resolveLayoutMode(1440, 'mobile'), 'mobile');
  assert.equal(resolveLayoutMode(390, 'tablet'), 'tablet');

  assert.deepEqual(
    MOBILE_TABS.map((t) => t.label),
    ['المحادثة', 'الصور', 'المشاريع', 'المزيد']
  );
  assert.equal(TABLET_DRAWER_TABS.length, 4);
});

test('chatHelpers parses Markdown tables, math blocks, sanitized links, and temporary session storage stripping', () => {
  const md = [
    '# عنوان رئيسي',
    'فقرة تحتوي على **نص عريض** و `code()` ومعادلة $E=mc^2$ و [رابط](https://example.com) و [خطر](javascript:alert(1)).',
    '$$',
    'a^2 + b^2 = c^2',
    '$$',
    '| الميزة | الحالة |',
    '| --- | --- |',
    '| الدردشة | مفعلة |',
    '```ts',
    'const x: number = 42;',
    '```',
    '- عنصر أول',
    '- عنصر ثاني',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'math');
  assert.equal(blocks[3].type, 'table');
  if (blocks[3].type === 'table') {
    assert.deepEqual(blocks[3].headers, ['الميزة', 'الحالة']);
    assert.deepEqual(blocks[3].rows, [['الدردشة', 'مفعلة']]);
  }
  assert.equal(blocks[4].type, 'code');
  if (blocks[4].type === 'code') {
    assert.equal(blocks[4].language, 'ts');
    assert.equal(blocks[4].code, 'const x: number = 42;');
  }
  assert.equal(blocks[5].type, 'list');

  if (blocks[1].type === 'paragraph') {
    const inline = parseInlineSegments(blocks[1].text);
    const links = inline.filter((s) => s.type === 'link');
    const mathSegs = inline.filter((s) => s.type === 'math');
    assert.equal(links.length, 1);
    assert.equal(mathSegs.length, 1);
    if (links[0].type === 'link') {
      assert.equal(links[0].href, 'https://example.com');
    }
  }

  assert.equal(detectVideoGenerationIntent('أنشئ فيديو احترافي عن الذكاء الاصطناعي'), true);
  assert.equal(detectVideoGenerationIntent('اكتب لي دالة TypeScript للفرز'), false);

  const session = createEmptyChatSession('جلسة اختبار');
  session.messages.push({
    id: 'm1',
    role: 'user',
    content: 'اختبار',
    createdAt: new Date().toISOString(),
    attachments: [
      { id: 'a1', name: 'doc.pdf', mimeType: 'application/pdf', sizeBytes: 120, dataBase64: 'SECRET_BIG' },
    ],
    audioBase64: 'AUDIO_BIG',
    generatedImages: ['data:image/png;base64,BIG'],
  });
  const tempSession = createEmptyChatSession('جلسة مؤقتة');
  tempSession.isTemporary = true;

  const sanitized = stripChatBinaryDataForStorage([session, tempSession]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].messages[0].audioBase64, undefined);
  assert.equal(sanitized[0].messages[0].generatedImages, undefined);
  assert.equal(sanitized[0].messages[0].attachments?.[0].dataBase64, undefined);
});
