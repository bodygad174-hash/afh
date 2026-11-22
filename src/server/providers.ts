import { GoogleGenAI } from '@google/genai';
import type { AIProviderId, GroundingSource } from '../types/studio.ts';

export interface ProviderChatInput {
  provider: AIProviderId;
  providerModel: string;
  baseUrl?: string | null;
  systemInstruction: string;
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  attachments: Array<{ name?: string; mimeType?: string; dataBase64?: string }>;
  useWebSearch?: boolean;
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
      return Boolean(
        process.env.OPENAI_COMPAT_API_KEY?.trim() &&
          process.env.OPENAI_COMPAT_BASE_URL?.trim()
      );
    case 'elevenlabs':
      return Boolean(process.env.ELEVENLABS_API_KEY?.trim());
    default:
      return false;
  }
}

export function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('PROVIDER_UNCONFIGURED:GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getOpenAICompatConfig(provider: AIProviderId, customBaseUrl?: string | null) {
  if (provider === 'openai') {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) throw new Error('PROVIDER_UNCONFIGURED:OPENAI_API_KEY');
    return { apiKey, baseUrl: 'https://api.openai.com/v1' };
  }
  if (provider === 'deepseek') {
    const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
    if (!apiKey) throw new Error('PROVIDER_UNCONFIGURED:DEEPSEEK_API_KEY');
    return { apiKey, baseUrl: 'https://api.deepseek.com/v1' };
  }
  const apiKey = process.env.OPENAI_COMPAT_API_KEY?.trim();
  const baseUrl = (customBaseUrl || process.env.OPENAI_COMPAT_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!apiKey || !baseUrl) {
    throw new Error('PROVIDER_UNCONFIGURED:OPENAI_COMPAT_API_KEY');
  }
  return { apiKey, baseUrl };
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
    const ai = createGeminiClient();
    const historyText = messages
      .map((m) => `${m.role === 'user' ? 'User' : 'AFH AI'}: ${String(m.text || '').trim()}`)
      .join('\n\n');
    const latestUserMsg =
      [...messages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';

    const parts: Array<Record<string, unknown>> = [
      {
        text: `Conversation history:\n${historyText || '(Inspect attached files)'}\n\nLatest User Request: "${latestUserMsg}"`,
      },
    ];

    for (const att of attachments) {
      if (att.dataBase64 && att.mimeType) {
        parts.push({
          inlineData: {
            mimeType: String(att.mimeType),
            data: String(att.dataBase64),
          },
        });
      } else if (att.name) {
        parts.push({ text: `[Attached file reference: ${att.name} (${att.mimeType || 'file'})]` });
      }
    }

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
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) throw new Error('PROVIDER_UNCONFIGURED:ANTHROPIC_API_KEY');

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: providerModel || 'claude-3-5-sonnet-latest',
        max_tokens: 4096,
        stream: true,
        system: systemInstruction,
        messages: messages.map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.text || ''),
        })),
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

  // OpenAI / DeepSeek / OpenAI-Compatible streaming
  const { apiKey, baseUrl } = getOpenAICompatConfig(provider, input.baseUrl);
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: providerModel || 'gpt-4o-mini',
      stream: true,
      messages: [
        { role: 'system', content: systemInstruction },
        ...messages.map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.text || ''),
        })),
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
