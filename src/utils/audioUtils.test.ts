import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRmsLevel,
  formatMicrophoneError,
  normalizeAudioMimeType,
} from './audioUtils';

test('normalizeAudioMimeType strips codec parameters and guards invalid values', () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('AUDIO/MP4; codecs=mp4a.40.2'), 'audio/mp4');
  assert.equal(normalizeAudioMimeType('audio/ogg;codecs=opus'), 'audio/ogg');
  assert.equal(normalizeAudioMimeType(''), 'audio/webm');
  assert.equal(normalizeAudioMimeType('application/octet-stream'), 'audio/webm');
});

test('formatMicrophoneError returns clear Arabic explanations for browser mic failures', () => {
  const denied = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
  assert.match(formatMicrophoneError(denied), /حظر الوصول إلى الميكروفون/);

  const missing = Object.assign(new Error('Requested device not found'), { name: 'NotFoundError' });
  assert.match(formatMicrophoneError(missing), /لم يتم العثور على ميكروفون/);

  const busy = Object.assign(new Error('Could not start audio source'), { name: 'NotReadableError' });
  assert.match(formatMicrophoneError(busy), /قيد الاستخدام/);
});

test('computeRmsLevel measures silence as 0 and signal amplitude cleanly', () => {
  const silent = new Uint8Array([128, 128, 128, 128]);
  assert.equal(computeRmsLevel(silent), 0);

  const loud = new Uint8Array([128, 255, 128, 1]);
  assert.ok(computeRmsLevel(loud) > 0.5);
});
