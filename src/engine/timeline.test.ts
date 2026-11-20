import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScenePhases,
  computeTimeline,
  detectTextDirection,
  estimateAutoDurationSec,
  findActiveScene,
  getCanvasDimensions,
} from './timeline';
import { getStrokeLength, ICON_DEFINITIONS, sampleStrokeAt } from './icons';
import type { Scene } from '../types/studio';

const SAMPLE_SCENES: Scene[] = [
  {
    id: 's1',
    headline: 'أهلاً وسهلاً بكم',
    subline: 'في عالم التعليم والإبداع',
    narration: 'أهلاً وسهلاً بكم في عالم التعليم والإبداع',
    icon: 'open-book',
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
    headline: 'AFH Studio',
    subline: 'التعلُّم بطريقة مختلفة!',
    callout: 'للتواصل والحجز: 01030133360',
    narration: 'AFH Studio التعلم بطريقة مختلفة. للتواصل والحجز 01030133360',
    icon: 'graduation-cap',
    layout: 'logo-top-text-bottom',
    showDivider: true,
    holdAtEnd: true,
    autoDuration: false,
    direction: 'auto',
    headlineColor: 'primary',
    sublineColor: 'accent',
    durationSec: 10.0,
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

test('estimateAutoDurationSec scales naturally with audio duration and text length', () => {
  const shortScene: Scene = {
    ...SAMPLE_SCENES[0],
    headline: 'مرحباً',
    subline: '',
    narration: 'مرحباً',
    autoDuration: true,
  };
  const longScene: Scene = {
    ...SAMPLE_SCENES[0],
    headline: 'نحن نقدم أفضل المناهج التفاعلية لجميع المراحل الدراسية',
    subline: 'مع شرح مبسط ورسومات توضيحية بالقلم تساعد الطالب على الفهم السريع',
    narration: 'نحن نقدم أفضل المناهج التفاعلية لجميع المراحل الدراسية مع شرح مبسط ورسومات توضيحية بالقلم تساعد الطالب على الفهم السريع',
    autoDuration: true,
  };
  assert.ok(estimateAutoDurationSec(longScene) > estimateAutoDurationSec(shortScene));

  const voicedScene: Scene = {
    ...shortScene,
    audioDurationSec: 5.2,
  };
  assert.equal(estimateAutoDurationSec(voicedScene), 5.9);
});

test('detectTextDirection detects Arabic as rtl and English as ltr', () => {
  assert.equal(detectTextDirection('أهلاً وسهلاً بكم'), 'rtl');
  assert.equal(detectTextDirection('AFH Studio'), 'ltr');
  assert.equal(detectTextDirection('معاكم AFH Studio'), 'rtl');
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
