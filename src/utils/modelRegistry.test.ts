import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFH_MODEL_IDS,
  checkAttachmentCompatibility,
  checkModelSwitchCompatibility,
  DEFAULT_AFH_MODEL_SEEDS,
  DEFAULT_PUBLIC_MODELS,
  evaluateUserQuota,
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

test('checkAttachmentCompatibility flags unsupported attachments cleanly', () => {
  const codeModel = DEFAULT_PUBLIC_MODELS.find((m) => m.id === 'afh-code')!;
  const visionModel = DEFAULT_PUBLIC_MODELS.find((m) => m.id === 'afh-vision')!;

  const badCheck = checkAttachmentCompatibility(codeModel, [
    { name: 'diagram.png', mimeType: 'image/png' },
  ]);
  assert.equal(badCheck.compatible, false);
  assert.deepEqual(badCheck.incompatibleFiles, ['diagram.png']);

  const okCheck = checkAttachmentCompatibility(visionModel, [
    { name: 'diagram.png', mimeType: 'image/png' },
    { name: 'voice.webm', mimeType: 'audio/webm' },
  ]);
  assert.equal(okCheck.compatible, true);
});

test('checkModelSwitchCompatibility warns when switching away from vision capability or onto disabled model', () => {
  const vision = DEFAULT_PUBLIC_MODELS.find((m) => m.id === 'afh-vision')!;
  const flash = DEFAULT_PUBLIC_MODELS.find((m) => m.id === 'afh-flash')!;
  const res = checkModelSwitchCompatibility(vision, flash, [
    { name: 'photo.jpg', mimeType: 'image/jpeg' },
  ]);
  assert.equal(res.hasWarning, true);
  assert.match(res.warningEn, /does not support/i);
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
