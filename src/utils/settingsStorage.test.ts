import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveThemeMode, sanitizeAppSettingsPatch } from './settingsStorage';

test('resolveThemeMode resolves explicit and system theme preferences', () => {
  assert.equal(resolveThemeMode('light', true), 'light');
  assert.equal(resolveThemeMode('dark', false), 'dark');
  assert.equal(resolveThemeMode('system', true), 'dark');
  assert.equal(resolveThemeMode('system', false), 'light');
});

test('sanitizeAppSettingsPatch keeps valid preferences and drops unsafe or invalid fields', () => {
  const sanitized = sanitizeAppSettingsPatch({
    language: 'en',
    theme: 'light',
    defaultModel: 'afh-code',
    memoryEnabled: false,
    enterToSend: true,
    playbackSpeed: 3.5, // should clamp to 1.5
    defaultMusicVolume: -0.4, // should clamp to 0
    brandPrimaryColor: '#1677FF',
    accentColor: '#00D5FF',
    unknownField: 'injected',
  });

  assert.equal(sanitized.language, 'en');
  assert.equal(sanitized.theme, 'light');
  assert.equal(sanitized.defaultModel, 'afh-code');
  assert.equal(sanitized.memoryEnabled, false);
  assert.equal(sanitized.enterToSend, true);
  assert.equal(sanitized.playbackSpeed, 1.5);
  assert.equal(sanitized.defaultMusicVolume, 0);
  assert.equal(sanitized.brandPrimaryColor, '#1677FF');
  assert.equal((sanitized as Record<string, unknown>).unknownField, undefined);
});

test('sanitizeAppSettingsPatch rejects non-AFH model IDs and invalid hex colors', () => {
  const sanitized = sanitizeAppSettingsPatch({
    defaultModel: 'gpt-4o',
    brandPrimaryColor: 'javascript:alert(1)',
    theme: 'neon-pink',
  });

  assert.equal(sanitized.defaultModel, undefined);
  assert.equal(sanitized.brandPrimaryColor, undefined);
  assert.equal(sanitized.theme, undefined);
});
