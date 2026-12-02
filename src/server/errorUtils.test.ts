import test from 'node:test';
import assert from 'node:assert/strict';
import { formatUpstreamError, isTransientUpstreamError } from './errorUtils';

test('formatUpstreamError maps upstream 503 UNAVAILABLE high demand payloads to HTTP 503 UPSTREAM_BUSY', () => {
  const formatted = formatUpstreamError(
    new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'),
    'Chat request failed'
  );
  assert.equal(formatted.status, 503);
  assert.equal(formatted.code, 'UPSTREAM_BUSY');
  assert.ok(!formatted.error.includes('{"error"'));
});

test('formatUpstreamError preserves 403 PAID_KEY_REQUIRED and 429 QUOTA_EXCEEDED classifications', () => {
  const paid = formatUpstreamError(
    new Error('Quota exceeded for quota metric, free_tier limit: 0'),
    'Image generation failed'
  );
  assert.equal(paid.status, 403);
  assert.equal(paid.code, 'PAID_KEY_REQUIRED');

  const rate = formatUpstreamError(new Error('429 RESOURCE_EXHAUSTED'), 'Chat failed');
  assert.equal(rate.status, 429);
  assert.equal(rate.code, 'QUOTA_EXCEEDED');
});

test('isTransientUpstreamError recognizes transient 503/502/overloaded failures', () => {
  assert.equal(isTransientUpstreamError(new Error('503 UNAVAILABLE: high demand')), true);
  assert.equal(isTransientUpstreamError(new Error('400 INVALID_ARGUMENT')), false);
});
