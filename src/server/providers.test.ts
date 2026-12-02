import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeGeminiAttachmentParts,
  decodeAttachmentAsTextIfReadable,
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

test('buildSafeGeminiAttachmentParts handles images/PDF inline, decodes code/text, and avoids unsupported inlineData on binary files', () => {
  const jpgB64 = Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');
  const codeB64 = Buffer.from('export const x = 42;\n', 'utf-8').toString('base64');
  const zipBinaryB64 = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00, 0x14, 0x00]).toString('base64');

  const parts = buildSafeGeminiAttachmentParts([
    { name: 'photo.jpg', mimeType: '', dataBase64: jpgB64 },
    { name: 'app.ts', mimeType: 'application/octet-stream', dataBase64: codeB64 },
    { name: 'bundle.zip', mimeType: 'application/zip', dataBase64: zipBinaryB64 },
  ]);

  assert.equal(parts.length, 3);
  assert.deepEqual(parts[0], {
    inlineData: { mimeType: 'image/jpeg', data: jpgB64 },
  });
  assert.ok(String(parts[1].text).includes('export const x = 42;'));
  assert.equal('inlineData' in parts[2], false);
  assert.ok(String(parts[2].text).includes('bundle.zip'));

  const decoded = decodeAttachmentAsTextIfReadable({
    name: 'schema.sql',
    mimeType: 'application/octet-stream',
    dataBase64: Buffer.from('SELECT 1;', 'utf-8').toString('base64'),
  });
  assert.ok(decoded?.includes('SELECT 1;'));
});
