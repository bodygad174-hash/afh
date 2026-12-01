import net from 'node:net';

export class HttpForbiddenError extends Error {
  statusCode = 403;
  constructor(message = 'غير مصرح لك بالوصول إلى هذا المورد.') {
    super(message);
    this.name = 'HttpForbiddenError';
  }
}

export class HttpBadRequestError extends Error {
  statusCode = 400;
  constructor(message = 'البيانات المرسلة غير صالحة.') {
    super(message);
    this.name = 'HttpBadRequestError';
  }
}

function isPrivateOrMetadataIPv4(ip: string): boolean {
  const octets = ip.split('.').map((n) => Number(n));
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Cloud link-local metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

function isPrivateOrMetadataIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
  if (lower.startsWith('::ffff:')) {
    return isPrivateOrMetadataIPv4(lower.slice(7));
  }
  return false;
}

export function validateExternalProviderUrl(
  rawUrl: string,
  options: { allowLoopbackOnly?: boolean } = {}
): { valid: boolean; normalizedUrl?: string; reason?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, reason: 'URL is empty.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: 'Only http and https URLs are allowed.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Embedded credentials in URLs are not allowed.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const isLoopbackHost =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

  if (hostname === '169.254.169.254' || hostname === 'metadata.google.internal' || hostname.endsWith('.internal')) {
    return { valid: false, reason: 'Metadata and internal cluster hosts are blocked.' };
  }

  if (isLoopbackHost) {
    if (!options.allowLoopbackOnly) {
      return { valid: false, reason: 'Loopback URLs are blocked for external cloud providers.' };
    }
    return { valid: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'External provider endpoints must use HTTPS.' };
  }

  const ipType = net.isIP(hostname);
  if (ipType === 4 && isPrivateOrMetadataIPv4(hostname)) {
    return { valid: false, reason: 'Private IPv4 addresses are blocked.' };
  }
  if (ipType === 6 && isPrivateOrMetadataIPv6(hostname)) {
    return { valid: false, reason: 'Private IPv6 addresses are blocked.' };
  }

  return { valid: true, normalizedUrl: parsed.toString().replace(/\/+$/, '') };
}

export function assertResourceOwnership(
  ownerUserId: number | string | null | undefined,
  requesterUserId: number | string | null | undefined,
  message = 'لا تملك صلاحية تعديل أو عرض هذا المورد.'
): void {
  if (
    ownerUserId === null ||
    ownerUserId === undefined ||
    requesterUserId === null ||
    requesterUserId === undefined ||
    ownerUserId !== requesterUserId
  ) {
    throw new HttpForbiddenError(message);
  }
}

export class SlidingWindowRateLimiter {
  private readonly windows = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(options: { windowMs?: number; maxRequests?: number } = {}) {
    this.windowMs = options.windowMs ?? 60_000;
    this.maxRequests = options.maxRequests ?? 140;
  }

  consume(key: string, nowMs = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterMs: number;
  } {
    const recent = (this.windows.get(key) || []).filter((ts) => nowMs - ts < this.windowMs);
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? nowMs;
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(1000, this.windowMs - (nowMs - oldest)),
      };
    }
    recent.push(nowMs);
    this.windows.set(key, recent);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterMs: 0,
    };
  }
}

export function sanitizePlainText(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLength);
}
