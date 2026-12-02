import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFH_MODEL_IDS,
  checkAttachmentCompatibility,
  checkModelSwitchCompatibility,
  DEFAULT_AFH_MODEL_SEEDS,
  DEFAULT_PUBLIC_MODELS,
  evaluateUserQuota,
  findCompatibleModelForAttachments,
  inferAttachmentMimeType,
  isAdminEmail,
  sanitizeModelForPublic,
} from './modelRegistry.ts';

test('AFH AI registry exposes exactly the 7 exclusive AFH models', () => {
  assert.equal(DEFAULT_AFH_MODEL_SEEDS.length, 7);
  assert.deepEqual(AFH_MODEL_IDS, [
    'afh-flash',
    'afh-pro',
    'afh-code',
    'afh-study',
    'afh-creative',
    'afh-vision',
    'afh-research',
  ]);
  for (const model of DEFAULT_PUBLIC_MODELS) {
    assert.ok(model.name.startsWith('AFH '), `Expected AFH branding on ${model.name}`);
  }
});

test('sanitizeModelForPublic strips all external provider names and raw model IDs', () => {
  for (const seed of DEFAULT_AFH_MODEL_SEEDS) {
    const pub = sanitizeModelForPublic(seed, true);
    const serialized = JSON.stringify(pub).toLowerCase();
    assert.equal('provider' in pub, false);
    assert.equal('providerModel' in pub, false);
    assert.equal(serialized.includes('gemini'), false);
    assert.equal(serialized.includes('openai'), false);
    assert.equal(serialized.includes('anthropic'), false);
    assert.equal(serialized.includes('deepseek'), false);
    assert.equal(serialized.includes('claude'), false);
    assert.equal(serialized.includes('gpt-'), false);
  }
});

test('sanitizeModelForPublic reflects disabled and unconfigured states honestly', () => {
  const base = DEFAULT_AFH_MODEL_SEEDS[0];
  const unconfigured = sanitizeModelForPublic(base, false);
  assert.equal(unconfigured.availability, 'unconfigured');
  assert.equal(unconfigured.tier, 'unconfigured');
  assert.equal(unconfigured.configured, false);

  const disabled = sanitizeModelForPublic({ ...base, enabled: false }, true);
  assert.equal(disabled.availability, 'disabled');
});

test('checkAttachmentCompatibility accepts all file types across all 7 AFH models', () => {
  assert.equal(inferAttachmentMimeType('photo.jpg', ''), 'image/jpeg');
  assert.equal(inferAttachmentMimeType('sheet.xlsx', ''), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  const sampleFiles = [
    { name: 'photo.jpg', mimeType: 'image/jpeg' },
    { name: 'diagram.png', mimeType: 'image/png' },
    { name: 'voice.mp3', mimeType: 'audio/mpeg' },
    { name: 'clip.mp4', mimeType: 'video/mp4' },
    { name: 'report.pdf', mimeType: 'application/pdf' },
    { name: 'sheet.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    { name: 'archive.zip', mimeType: 'application/zip' },
    { name: 'custom.bin', mimeType: 'application/octet-stream' },
  ];

  for (const model of DEFAULT_PUBLIC_MODELS) {
    assert.ok(model.acceptedMimePrefixes.includes('*/*'), `Expected universal MIME wildcard on ${model.id}`);
    const check = checkAttachmentCompatibility(model, sampleFiles);
    assert.equal(check.compatible, true, `Expected ${model.id} to accept all files`);
  }

  // Verify custom restricted models still enforce their explicit MIME list
  const customRestricted = {
    id: 'custom-text-only',
    name: 'Custom Text',
    capabilities: ['chat'] as const,
    acceptedMimePrefixes: ['text/'],
  };
  const badCheck = checkAttachmentCompatibility(
    { ...customRestricted, capabilities: ['chat'] },
    [{ name: 'diagram.png', mimeType: 'image/png' }]
  );
  assert.equal(badCheck.compatible, false);

  const suggested = findCompatibleModelForAttachments(DEFAULT_PUBLIC_MODELS, sampleFiles);
  assert.equal(suggested?.id, 'afh-vision');
});

test('checkModelSwitchCompatibility only warns on disabled/unconfigured models or explicitly restricted custom models', () => {
  const vision = DEFAULT_PUBLIC_MODELS.find((m) => m.id === 'afh-vision')!;
  const code = DEFAULT_PUBLIC_MODELS.find((m) => m.id === 'afh-code')!;
  const resAll = checkModelSwitchCompatibility(vision, code, [
    { name: 'photo.jpg', mimeType: 'image/jpeg' },
  ]);
  assert.equal(resAll.hasWarning, false);

  const resDisabled = checkModelSwitchCompatibility(vision, { ...code, enabled: false }, []);
  assert.equal(resDisabled.hasWarning, true);
});

test('isAdminEmail identifies bodygad174@gmail.com and optional ADMIN_EMAILS', () => {
  assert.equal(isAdminEmail('bodygad174@gmail.com'), true);
  assert.equal(isAdminEmail('BodyGad174@gmail.com '), true);
  assert.equal(isAdminEmail('user@example.com'), false);
  assert.equal(isAdminEmail('lead@afh.ai', 'lead@afh.ai,ops@afh.ai'), true);
});

test('evaluateUserQuota enforces suspension, daily, and monthly limits', () => {
  assert.equal(
    evaluateUserQuota({
      isSuspended: true,
      dailyUsed: 0,
      dailyLimit: 100,
      monthlyUsed: 0,
      monthlyLimit: 1000,
    }).allowed,
    false
  );
  assert.equal(
    evaluateUserQuota({
      dailyUsed: 50,
      dailyLimit: 50,
      monthlyUsed: 50,
      monthlyLimit: 1000,
    }).allowed,
    false
  );
  assert.equal(
    evaluateUserQuota({
      dailyUsed: 10,
      dailyLimit: 50,
      monthlyUsed: 1000,
      monthlyLimit: 1000,
    }).allowed,
    false
  );
  assert.equal(
    evaluateUserQuota({
      dailyUsed: 10,
      dailyLimit: 50,
      monthlyUsed: 120,
      monthlyLimit: 1000,
    }).allowed,
    true
  );
});
