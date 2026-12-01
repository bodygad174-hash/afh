import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

declare global {
  var _afhEphemeralEncryptionKey: Buffer | undefined;
}

const CIPHER_PREFIX = 'v1';

export function hasPersistentEncryptionKey(): boolean {
  return Boolean(process.env.APP_ENCRYPTION_KEY?.trim());
}

function resolveKeyBuffer(overrideSecret?: string): Buffer {
  const raw = (overrideSecret ?? process.env.APP_ENCRYPTION_KEY ?? '').trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    return createHash('sha256').update(raw, 'utf8').digest();
  }
  if (!global._afhEphemeralEncryptionKey) {
    global._afhEphemeralEncryptionKey = randomBytes(32);
  }
  return global._afhEphemeralEncryptionKey;
}

export function encryptSecret(plaintext: string, overrideSecret?: string): string {
  const trimmed = String(plaintext || '').trim();
  if (!trimmed) {
    throw new Error('Cannot encrypt an empty secret.');
  }
  const key = resolveKeyBuffer(overrideSecret);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${CIPHER_PREFIX}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string, overrideSecret?: string): string {
  if (!payload || typeof payload !== 'string') {
    throw new Error('Invalid encrypted secret payload.');
  }
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    throw new Error('Unsupported encrypted secret format.');
  }
  const [, ivHex, tagHex, dataHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');
  const encrypted = Buffer.from(dataHex, 'hex');

  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error('Malformed encrypted secret envelope.');
  }

  const key = resolveKeyBuffer(overrideSecret);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

export function extractSecretLast4(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  return trimmed.length <= 4 ? trimmed : trimmed.slice(-4);
}

export function maskSecret(raw: string): string {
  const last4 = extractSecretLast4(raw);
  if (!last4) return '';
  return `••••${last4}`;
}
