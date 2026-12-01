import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveAnthropicMessagesUrl,
  resolveEffectiveProviderKey,
} from './providers.ts';

test('resolveAnthropicMessagesUrl defaults to standard Anthropic endpoint', () => {
  const previous = process.env.ANTHROPIC_BASE_URL;
  delete process.env.ANTHROPIC_BASE_URL;
  try {
    assert.equal(resolveAnthropicMessagesUrl(), 'https://api.anthropic.com/v1/messages');
  } finally {
    if (previous !== undefined) process.env.ANTHROPIC_BASE_URL = previous;
  }
});

test('resolveAnthropicMessagesUrl handles base URLs with trailing slashes, /v1, or full /v1/messages', () => {
  assert.equal(
    resolveAnthropicMessagesUrl('https://proxy.example.com/'),
    'https://proxy.example.com/v1/messages'
  );
  assert.equal(
    resolveAnthropicMessagesUrl('https://proxy.example.com/anthropic/v1/'),
    'https://proxy.example.com/anthropic/v1/messages'
  );
  assert.equal(
    resolveAnthropicMessagesUrl('https://proxy.example.com/v1/messages'),
    'https://proxy.example.com/v1/messages'
  );
});

test('resolveAnthropicMessagesUrl falls back to ANTHROPIC_BASE_URL when customBaseUrl is empty', () => {
  const previous = process.env.ANTHROPIC_BASE_URL;
  process.env.ANTHROPIC_BASE_URL = 'https://gateway.internal/v1';
  try {
    assert.equal(resolveAnthropicMessagesUrl(null), 'https://gateway.internal/v1/messages');
  } finally {
    if (previous === undefined) {
      delete process.env.ANTHROPIC_BASE_URL;
    } else {
      process.env.ANTHROPIC_BASE_URL = previous;
    }
  }
});

test('resolveEffectiveProviderKey prefers trimmed apiKeyOverride over env vars and returns null when unconfigured', () => {
  const prevOpenAI = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'env-openai-key';
  try {
    assert.equal(resolveEffectiveProviderKey('openai', '  custom-admin-key  '), 'custom-admin-key');
    assert.equal(resolveEffectiveProviderKey('openai', '   '), 'env-openai-key');
    assert.equal(resolveEffectiveProviderKey('openai', null), 'env-openai-key');

    delete process.env.OPENAI_API_KEY;
    assert.equal(resolveEffectiveProviderKey('openai', null), null);
    assert.equal(resolveEffectiveProviderKey('openai_compat', 'anything-ignored-after-override'), 'anything-ignored-after-override');
    assert.equal(resolveEffectiveProviderKey('openai_compat', null), null);
  } finally {
    if (prevOpenAI === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = prevOpenAI;
    }
  }
});
