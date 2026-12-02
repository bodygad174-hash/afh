import { GoogleGenAI } from '@google/genai';
import type { AIProviderId, GroundingSource } from '../types/studio.ts';
import { inferAttachmentMimeType } from '../utils/modelRegistry.ts';

export interface ProviderChatInput {
  provider: AIProviderId;
  providerModel: string;
  baseUrl?: string | null;
  apiKeyOverride?: string | null;
  systemInstruction: string;
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  attachments: Array<{ name?: string; mimeType?: string; dataBase64?: string }>;
  useWebSearch?: boolean;
}

export function resolveAnthropicMessagesUrl(customBaseUrl?: string | null): string {
  const raw = (customBaseUrl || process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').trim();
  const clean = raw.replace(/\/+$/, '');
  if (clean.endsWith('/v1/messages')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/messages`;
  return `${clean}/v1/messages`;
}

export function isProviderEnvConfigured(provider: AIProviderId): boolean {
  switch (provider) {
    case 'gemini':
      return Boolean(process.env.GEMINI_API_KEY?.trim());
    case 'openai':
      return Boolean(process.env.OPENAI_API_KEY?.trim());
    case 'anthropic':
      return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
    case 'deepseek':
      return Boolean(process.env.DEEPSEEK_API_KEY?.trim());
    case 'openai_compat':
      return false;
    case 'elevenlabs':
      return Boolean(process.env.ELEVENLABS_API_KEY?.trim());
    default:
      return false;
  }
}

export function resolveEffectiveProviderKey(
  provider: AIProviderId,
  apiKeyOverride?: string | null
): string | null {
  const custom = apiKeyOverride?.trim();
  if (custom) return custom;
  switch (provider) {
    case 'gemini':
      return process.env.GEMINI_API_KEY?.trim() || null;
    case 'openai':
      return process.env.OPENAI_API_KEY?.trim() || null;
    case 'anthropic':
      return process.env.ANTHROPIC_API_KEY?.trim() || null;
    case 'deepseek':
      return process.env.DEEPSEEK_API_KEY?.trim() || null;
    case 'elevenlabs':
      return process.env.ELEVENLABS_API_KEY?.trim() || null;
    default:
      return null;
  }
}

export function createGeminiClient(
  apiKeyOverride?: string | null,
  options?: { apiVersion?: string }
) {
  const apiKey = resolveEffectiveProviderKey('gemini', apiKeyOverride);
  if (!apiKey) {
    throw new Error('PROVIDER_UNCONFIGURED:GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    ...(options?.apiVersion ? { apiVersion: options.apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getOpenAICompatConfig(
  provider: AIProviderId,
  customBaseUrl?: string | null,
  apiKeyOverride?: string | null
) {
  if (provider === 'openai') {
    const apiKey = resolveEffectiveProviderKey('openai', apiKeyOverride);
    if (!apiKey) throw new Error('PROVIDER_UNCONFIGURED:OPENAI_API_KEY');
    const base = (customBaseUrl || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
    return { apiKey, baseUrl: base.endsWith('/v1') ? base : `${base}/v1` };
  }
  if (provider === 'deepseek') {
    const apiKey = resolveEffectiveProviderKey('deepseek', apiKeyOverride);
    if (!apiKey) throw new Error('PROVIDER_UNCONFIGURED:DEEPSEEK_API_KEY');
    const base = (customBaseUrl || 'https://api.deepseek.com/v1').trim().replace(/\/+$/, '');
    return { apiKey, baseUrl: base.endsWith('/v1') ? base : `${base}/v1` };
  }
  throw new Error('PROVIDER_UNCONFIGURED:UNSUPPORTED_LOCAL_API');
}

const GEMINI_INLINE_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
]);

export function isGeminiNativeInlineMime(mimeType: string): boolean {
  const mime = mimeType.toLowerCase();
  if (GEMINI_INLINE_IMAGE_MIMES.has(mime)) return true;
  if (mime === 'application/pdf') return true;
  if (mime.startsWith('audio/') || mime.startsWith('video/')) return true;
  return false;
}

export function decodeAttachmentAsTextIfReadable(att: {
  name?: string;
  mimeType?: string;
  dataBase64?: string;
}): string | null {
  if (!att.dataBase64) return null;
  const mime = inferAttachmentMimeType(att.name, att.mimeType);
  if (isGeminiNativeInlineMime(mime)) return null;

  const isExplicitTextMime =
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'image/svg+xml' ||
    mime.endsWith('+json') ||
    mime.endsWith('+xml');

  try {
    const buf = Buffer.from(att.dataBase64, 'base64');
    if (buf.length === 0) return null;
    // Reject obvious binary payloads containing null bytes when MIME is unknown/binary
    if (!isExplicitTextMime && buf.subarray(0, Math.min(buf.length, 4096)).includes(0)) {
      return null;
    }
    const decoded = buf.toString('utf-8');
    if (!isExplicitTextMime) {
      const replacementCount = (decoded.match(/\uFFFD/g) || []).length;
      if (replacementCount > Math.max(2, decoded.length * 0.02)) {
        return null;
      }
    }
    const clipped = decoded.slice(0, 32_000);
    return `[Attached file: ${att.name || 'document'} (${mime})]\n${clipped}`;
  } catch {
    return null;
  }
}

export function buildSafeGeminiAttachmentParts(
  attachments: Array<{ name?: string; mimeType?: string; dataBase64?: string }>
): Array<Record<string, unknown>> {
  const parts: Array<Record<string, unknown>> = [];
  for (const att of attachments) {
    const resolvedMime = inferAttachmentMimeType(att.name, att.mimeType);
    if (att.dataBase64 && isGeminiNativeInlineMime(resolvedMime)) {
      parts.push({
        inlineData: {
          mimeType: resolvedMime,
          data: String(att.dataBase64),
        },
      });
      continue;
    }

    const decodedText = decodeAttachmentAsTextIfReadable(att);
    if (decodedText) {
      parts.push({ text: decodedText });
      continue;
    }

    if (att.dataBase64 || att.name) {
      const approxBytes = att.dataBase64
        ? Math.floor((att.dataBase64.length * 3) / 4)
        : 0;
      parts.push({
        text: `[Attached file: ${att.name || 'file'} | Type: ${resolvedMime}${approxBytes > 0 ? ` | Size: ${approxBytes} bytes` : ''}]`,
      });
    }
  }
  return parts;
}

export async function streamProviderChat(
  input: ProviderChatInput,
  callbacks: {
    onChunk: (delta: string) => void;
    isClosed: () => boolean;
  }
): Promise<{ reply: string; groundingUrls?: GroundingSource[] }> {
  const { provider, providerModel, systemInstruction, messages, attachments, useWebSearch } = input;

  if (provider === 'gemini') {
    const ai = createGeminiClient(input.apiKeyOverride);
    const historyText = messages
      .map((m) => `${m.role === 'user' ? 'User' : 'AFH AI'}: ${String(m.text || '').trim()}`)
      .join('\n\n');
    const latestUserMsg =
      [...messages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';

    const parts: Array<Record<string, unknown>> = [
      {
        text: `Conversation history:\n${historyText || '(Inspect attached files)'}\n\nLatest User Request: "${latestUserMsg}"`,
      },
      ...buildSafeGeminiAttachmentParts(attachments),
    ];

    const tools = useWebSearch ? [{ googleSearch: {} }] : undefined;
    const stream = await ai.models.generateContentStream({
      model: providerModel || 'gemini-3.1-flash-lite',
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction,
        ...(tools ? { tools } : {}),
      },
    });

    let fullReply = '';
    const groundingUrls: GroundingSource[] = [];

    for await (const chunk of stream) {
      if (callbacks.isClosed()) break;
      const delta = chunk.text ?? '';
      if (delta) {
        fullReply += delta;
        callbacks.onChunk(delta);
      }
      const chunksMeta = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (Array.isArray(chunksMeta)) {
        for (const g of chunksMeta) {
          if (g.web?.uri && !groundingUrls.some((u) => u.uri === g.web?.uri)) {
            groundingUrls.push({
              title: String(g.web.title || g.web.uri),
              uri: String(g.web.uri),
            });
          }
        }
      }
    }

    return {
      reply: fullReply.trim(),
      groundingUrls: groundingUrls.length > 0 ? groundingUrls.slice(0, 6) : undefined,
    };
  }

  if (provider === 'anthropic') {
    const apiKey = resolveEffectiveProviderKey('anthropic', input.apiKeyOverride);
    if (!apiKey) throw new Error('PROVIDER_UNCONFIGURED:ANTHROPIC_API_KEY');

    const endpoint = resolveAnthropicMessagesUrl(input.baseUrl);
    const formattedMessages = messages.map((m, idx) => {
      const isLastUser = m.role === 'user' && idx === messages.length - 1;
      if (!isLastUser || attachments.length === 0) {
        return {
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.text || ''),
        };
      }
      const blocks: Array<Record<string, unknown>> = [{ type: 'text', text: String(m.text || '') }];
      for (const att of attachments) {
        if (att.dataBase64 && att.mimeType?.startsWith('image/')) {
          blocks.push({
            type: 'image',
            source: {
              type: 'base64',
              media_type: att.mimeType,
              data: att.dataBase64,
            },
          });
        } else {
          const decodedText = decodeAttachmentAsTextIfReadable(att);
          if (decodedText) {
            blocks.push({ type: 'text', text: decodedText });
          } else if (att.name) {
            blocks.push({
              type: 'text',
              text: `[Attached file: ${att.name} (${att.mimeType || 'file'})]`,
            });
          }
        }
      }
      return { role: 'user', content: blocks };
    });

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model: providerModel || 'claude-3-5-sonnet-latest',
        max_tokens: 4096,
        stream: true,
        system: systemInstruction,
        messages: formattedMessages,
      }),
    });

    if (!res.ok || !res.body) {
      const errText = await res.text();
      throw new Error(`Provider error (${res.status}): ${errText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (!callbacks.isClosed()) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            type?: string;
            delta?: { type?: string; text?: string };
          };
          if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
            fullText += parsed.delta.text;
            callbacks.onChunk(parsed.delta.text);
          }
        } catch {
          // ignore malformed SSE fragment
        }
      }
    }

    return { reply: fullText.trim() };
  }

  const { apiKey, baseUrl } = getOpenAICompatConfig(provider, input.baseUrl, input.apiKeyOverride);
  const formattedOpenAIMessages = messages.map((m, idx) => {
    const isLastUser = m.role === 'user' && idx === messages.length - 1;
    if (!isLastUser || attachments.length === 0) {
      return {
        role: m.role === 'user' ? 'user' : 'assistant',
        content: String(m.text || ''),
      };
    }
    const parts: Array<Record<string, unknown>> = [{ type: 'text', text: String(m.text || '') }];
    for (const att of attachments) {
      if (att.dataBase64 && att.mimeType?.startsWith('image/')) {
        parts.push({
          type: 'image_url',
          image_url: { url: `data:${att.mimeType};base64,${att.dataBase64}` },
        });
      } else {
        const decodedText = decodeAttachmentAsTextIfReadable(att);
        if (decodedText) {
          parts.push({ type: 'text', text: decodedText });
        } else if (att.name) {
          parts.push({
            type: 'text',
            text: `[Attached file: ${att.name} (${att.mimeType || 'file'})]`,
          });
        }
      }
    }
    return { role: 'user', content: parts };
  });

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: providerModel || 'gpt-4o-mini',
      stream: true,
      messages: [
        { role: 'system', content: systemInstruction },
        ...formattedOpenAIMessages,
      ],
    }),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text();
    throw new Error(`Provider error (${res.status}): ${errText}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (!callbacks.isClosed()) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          callbacks.onChunk(delta);
        }
      } catch {
        // ignore partial SSE line
      }
    }
  }

  return { reply: fullText.trim() };
}

export async function completeProviderChat(
  input: ProviderChatInput
): Promise<{ reply: string; groundingUrls?: GroundingSource[] }> {
  let collected = '';
  const result = await streamProviderChat(input, {
    onChunk: (delta) => {
      collected += delta;
    },
    isClosed: () => false,
  });
  return {
    reply: result.reply || collected.trim(),
    groundingUrls: result.groundingUrls,
  };
}

export async function testProviderConnection(
  provider: AIProviderId,
  providerModel: string,
  baseUrl?: string | null,
  apiKeyOverride?: string | null
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const started = Date.now();
  try {
    const effectiveKey = resolveEffectiveProviderKey(provider, apiKeyOverride);
    if (!effectiveKey) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        message: 'API key is not configured on the server or database.',
      };
    }

    if (provider === 'elevenlabs') {
      const res = await fetch('https://api.elevenlabs.io/v1/voices', {
        headers: { 'xi-api-key': effectiveKey },
        signal: AbortSignal.timeout(15_000),
      });
      return {
        ok: res.ok,
        latencyMs: Date.now() - started,
        message: res.ok ? 'ElevenLabs connection verified.' : `HTTP ${res.status}`,
      };
    }

    const result = await completeProviderChat({
      provider,
      providerModel,
      baseUrl,
      apiKeyOverride: effectiveKey,
      systemInstruction: 'Reply with OK.',
      messages: [{ role: 'user', text: 'Ping' }],
      attachments: [],
      useWebSearch: false,
    });
    return {
      ok: Boolean(result.reply),
      latencyMs: Date.now() - started,
      message: result.reply ? 'Provider connection verified.' : 'Empty response received.',
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message : 'Connection failed.',
    };
  }
}
