import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJsonResponseText } from './httpUtils';

test('parseJsonResponseText parses valid JSON payloads cleanly', () => {
  const parsed = parseJsonResponseText<{ ok: boolean; count: number }>(
    '{"ok":true,"count":2}',
    200
  );
  assert.equal(parsed.ok, true);
  assert.equal(parsed.count, 2);
});

test('parseJsonResponseText turns 504/502 HTML error pages into clear Arabic messages instead of SyntaxError', () => {
  assert.throws(
    () => parseJsonResponseText('<html><head><title>504 Gateway Timeout</title></head></html>', 504),
    /انتهت مهلة استجابة الخادم/
  );
  assert.throws(
    () => parseJsonResponseText('<html><head><title>413 Request Entity Too Large</title></head></html>', 413),
    /حجم البيانات المرسلة كبير جداً/
  );
  assert.throws(
    () => parseJsonResponseText('<html><head><title>500 Error</title></head></html>', 500),
    /HTTP 500/
  );
});
