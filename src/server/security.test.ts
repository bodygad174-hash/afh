import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertResourceOwnership,
  HttpForbiddenError,
  sanitizePlainText,
  SlidingWindowRateLimiter,
  validateExternalProviderUrl,
} from './security';

test('validateExternalProviderUrl blocks metadata, private IPs, and non-https external URLs', () => {
  assert.equal(validateExternalProviderUrl('https://api.openai.com/v1').valid, true);
  assert.equal(validateExternalProviderUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateExternalProviderUrl('https://metadata.google.internal/computeMetadata').valid, false);
  assert.equal(validateExternalProviderUrl('https://10.0.0.5/v1').valid, false);
  assert.equal(validateExternalProviderUrl('https://192.168.1.10/v1').valid, false);
  assert.equal(validateExternalProviderUrl('https://172.16.0.1/v1').valid, false);
  assert.equal(validateExternalProviderUrl('http://api.openai.com/v1').valid, false);
  assert.equal(validateExternalProviderUrl('http://127.0.0.1:11434').valid, false);
  assert.equal(
    validateExternalProviderUrl('http://127.0.0.1:11434', { allowLoopbackOnly: true }).valid,
    true
  );
  assert.equal(
    validateExternalProviderUrl('http://localhost:11434/', { allowLoopbackOnly: true }).normalizedUrl,
    'http://localhost:11434'
  );
});

test('assertResourceOwnership enforces strict user isolation', () => {
  assert.doesNotThrow(() => assertResourceOwnership(42, 42));
  assert.throws(() => assertResourceOwnership(42, 99), HttpForbiddenError);
  assert.throws(() => assertResourceOwnership(null, 42), HttpForbiddenError);
  assert.throws(() => assertResourceOwnership(42, undefined), HttpForbiddenError);
});

test('SlidingWindowRateLimiter tracks per-key quotas and resets after window', () => {
  const limiter = new SlidingWindowRateLimiter({ windowMs: 1000, maxRequests: 2 });
  assert.equal(limiter.consume('user:a', 100).allowed, true);
  assert.equal(limiter.consume('user:a', 200).allowed, true);
  assert.equal(limiter.consume('user:a', 300).allowed, false);
  // Different user remains unaffected
  assert.equal(limiter.consume('user:b', 300).allowed, true);
  // Window expires cleanly
  assert.equal(limiter.consume('user:a', 1200).allowed, true);
});

test('sanitizePlainText strips null bytes, trims whitespace, and enforces max length', () => {
  assert.equal(sanitizePlainText('  Ahmed\u0000 Hassan  ', 10), 'Ahmed Hass');
  assert.equal(sanitizePlainText(null, 20), '');
});
