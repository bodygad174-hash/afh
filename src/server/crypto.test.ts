import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptSecret,
  encryptSecret,
  extractSecretLast4,
  maskSecret,
} from './crypto';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

test('encryptSecret and decryptSecret roundtrip with 64-hex key', () => {
  const original = 'sk-afh-test-provider-key-9876';
  const encrypted = encryptSecret(original, TEST_KEY);
  assert.ok(encrypted.startsWith('v1:'));
  assert.ok(!encrypted.includes(original));
  const decrypted = decryptSecret(encrypted, TEST_KEY);
  assert.equal(decrypted, original);
});

test('encryptSecret produces unique ciphertexts per encryption due to random IV', () => {
  const original = 'sk-test-repeat-key';
  const a = encryptSecret(original, 'passphrase-key-alpha');
  const b = encryptSecret(original, 'passphrase-key-alpha');
  assert.notEqual(a, b);
  assert.equal(decryptSecret(a, 'passphrase-key-alpha'), original);
  assert.equal(decryptSecret(b, 'passphrase-key-alpha'), original);
});

test('decryptSecret rejects tampered ciphertext or wrong key', () => {
  const encrypted = encryptSecret('secret-value-1234', TEST_KEY);
  const parts = encrypted.split(':');
  const flipped = `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3].slice(0, -2)}ff`;
  assert.throws(() => decryptSecret(flipped, TEST_KEY));
  assert.throws(() => decryptSecret(encrypted, 'different-passphrase'));
  assert.throws(() => decryptSecret('invalid-payload', TEST_KEY));
});

test('maskSecret and extractSecretLast4 never expose full keys', () => {
  assert.equal(extractSecretLast4('sk-123456abcd'), 'abcd');
  assert.equal(maskSecret('sk-123456abcd'), '••••abcd');
  assert.equal(maskSecret(''), '');
});
