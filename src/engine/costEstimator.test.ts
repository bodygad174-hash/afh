import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWordTimingsFromText,
  estimateLessonRunCost,
  runAutomatedVideoQAChecks,
} from './costEstimator.ts';
import type { LessonInputConfig, ProjectState } from '../types/studio.ts';

test('estimateLessonRunCost reports zero media cost for whiteboard mode', () => {
  const input: LessonInputConfig = {
    subject: 'math',
    lessonTitle: 'مساحة الدائرة',
    gradeLevel: 'الصف السادس الابتدائي',
    sourceText: 'مساحة الدائرة تساوي ط نق تربيع. مثال: دائرة نصف قطرها 7 سم مساحتها 154 سم مربع.',
    extraNotes: '',
    strictAdherence: false,
    aspectRatio: '9:16',
    videoStyleMode: 'whiteboard',
    voiceId: 'eg-male-tarek',
    fps: 30,
    sourceAttachments: [],
    qaAttachments: [],
    referenceAttachments: [],
  };

  const summary = estimateLessonRunCost(input);
  assert.equal(summary.imageRequests, 0);
  assert.equal(summary.videoRequests, 0);
  assert.ok(summary.totalRequests >= 4);
  assert.ok(summary.estimatedScenes >= 5);
});

test('buildWordTimingsFromText produces sequential non-overlapping word intervals', () => {
  const timings = buildWordTimingsFromText('أهلاً بكم في درس الرياضيات اليوم', 3.0);
  assert.equal(timings.length, 6);
  assert.equal(timings[0].startSec, 0);
  assert.ok(timings[timings.length - 1].endSec <= 3.0);
  for (let i = 1; i < timings.length; i++) {
    assert.ok(timings[i].startSec >= timings[i - 1].endSec - 0.002);
  }
});

test('runAutomatedVideoQAChecks rejects empty blob and accepts valid complete package', () => {
  const project: ProjectState = {
    title: 'درس الدائرة',
    subjectMode: 'math',
    voiceProvider: 'gemini',
    defaultVoice: 'Charon',
    elevenLabsVoiceId: '',
    brand: {
      aspectRatio: 'custom',
      customWidth: 1080,
      customHeight: 1920,
      videoStyle: 'whiteboard',
      topTitle: 'AFH AI',
      bottomTitle: 'التعلُّم بطريقة مختلفة!',
      primaryColor: '#080D19',
      accentColor: '#1677FF',
      royalColor: '#00E6C7',
      backgroundColor: '#FFFFFF',
      showFrameLines: true,
      penSpeed: 1,
      sleeveColor: '#080D19',
    },
    scenes: [
      {
        id: 'intro',
        headline: 'AFH AI',
        subline: 'التعلُّم بطريقة مختلفة!',
        narration: 'أهلاً بكم في درس اليوم',
        icon: 'none',
        layout: 'logo-top-text-bottom',
        showDivider: false,
        direction: 'rtl',
        headlineColor: 'primary',
        sublineColor: 'accent',
        durationSec: 2.5,
      },
      {
        id: 's1',
        headline: 'مساحة الدائرة',
        subline: 'م = ط × نق²',
        narration: 'قانون مساحة الدائرة بسيط جداً',
        icon: 'atom',
        layout: 'text-top-icon-bottom',
        showDivider: true,
        direction: 'rtl',
        headlineColor: 'primary',
        sublineColor: 'accent',
        durationSec: 5.5,
      },
      {
        id: 's2',
        headline: 'مثال محلول',
        subline: 'نق = 7 سم',
        narration: 'لو نصف القطر يساوي سبعة سنتيمتر',
        icon: 'lightbulb',
        layout: 'text-top-icon-bottom',
        showDivider: true,
        direction: 'rtl',
        headlineColor: 'primary',
        sublineColor: 'accent',
        durationSec: 6.0,
      },
    ],
  };

  const badQa = runAutomatedVideoQAChecks({
    project,
    blobSizeBytes: 500,
    mimeType: 'video/mp4',
    actualVideoDurationSec: 14,
    nonBlackFramePassed: true,
    watermarkApplied: true,
    workedExamples: [],
    quizzes: [],
  });
  assert.equal(badQa.passed, false);

  const okQa = runAutomatedVideoQAChecks({
    project,
    blobSizeBytes: 420_000,
    mimeType: 'video/mp4',
    actualVideoDurationSec: 14.0,
    nonBlackFramePassed: true,
    watermarkApplied: true,
    workedExamples: [
      {
        id: 'e1',
        source: 'ai-generated',
        label: 'مثال من AFH AI',
        prompt: '2 + 3',
        steps: ['2 + 3 = 5'],
        answer: '5',
        mathVerified: true,
      },
    ],
    quizzes: [],
  });
  assert.equal(okQa.passed, true);
});
