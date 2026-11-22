import type { ChatSession } from '../types/studio';

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'math'; expression: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'blockquote'; text: string }
  | { type: 'paragraph'; text: string };

export type InlineSegment =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'code'; text: string }
  | { type: 'math'; text: string }
  | { type: 'link'; label: string; href: string };

function isTableRowLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('|') && /^\|?.*\|.*\|?$/.test(trimmed);
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

export function parseMarkdownBlocks(raw: string): MarkdownBlock[] {
  const source = (raw || '').replace(/\r\n/g, '\n');
  if (!source.trim()) return [];

  const blocks: MarkdownBlock[] = [];
  const lines = source.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = line.match(/^\s*```([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1] || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && /^\s*```\s*$/.test(lines[i])) {
        i++;
      }
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Block math $$...$$
    if (/^\s*\$\$\s*$/.test(line)) {
      const mathLines: string[] = [];
      i++;
      while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i])) {
        mathLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && /^\s*\$\$\s*$/.test(lines[i])) {
        i++;
      }
      blocks.push({ type: 'math', expression: mathLines.join('\n').trim() });
      continue;
    }
    const singleMathMatch = line.match(/^\s*\$\$(.+)\$\$\s*$/);
    if (singleMathMatch) {
      blocks.push({ type: 'math', expression: singleMathMatch[1].trim() });
      i++;
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    // Markdown table
    if (i + 1 < lines.length && isTableRowLine(line) && isTableSeparatorLine(lines[i + 1])) {
      const headers = parseTableCells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && isTableRowLine(lines[i])) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = line.match(/^\s*(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', text: quoteLines.join('\n').trim() });
      continue;
    }

    // Bullet or ordered list
    const isUl = /^\s*[-*•]\s+/.test(line);
    const isOl = /^\s*\d+[.)]\s+/.test(line);
    if (isUl || isOl) {
      const items: string[] = [];
      const ordered = isOl;
      while (
        i < lines.length &&
        (ordered ? /^\s*\d+[.)]\s+/.test(lines[i]) : /^\s*[-*•]\s+/.test(lines[i]))
      ) {
        items.push(
          lines[i].replace(ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*•]\s+/, '').trim()
        );
        i++;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Normal paragraph until blank line or structural marker
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^\s*\$\$/.test(lines[i]) &&
      !/^\s*#{1,3}\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !(i + 1 < lines.length && isTableRowLine(lines[i]) && isTableSeparatorLine(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trimEnd());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
    }
  }

  return blocks;
}

export function sanitizeExternalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (/^https?:\/\/[^\s<>"]+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function parseInlineSegments(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\$[^$\n]+\$|\[[^\]]+\]\([^)]+\))/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', text: text.slice(lastIdx, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ type: 'bold', text: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ type: 'code', text: token.slice(1, -1) });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({ type: 'math', text: token.slice(1, -1).trim() });
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const safeUrl = sanitizeExternalUrl(linkMatch[2]);
        if (safeUrl) {
          segments.push({ type: 'link', label: linkMatch[1], href: safeUrl });
        } else {
          segments.push({ type: 'text', text: linkMatch[1] });
        }
      } else {
        segments.push({ type: 'text', text: token });
      }
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIdx) });
  }
  return segments;
}

export function detectVideoGenerationIntent(prompt: string): boolean {
  const normalized = prompt.trim().toLowerCase();
  if (!normalized) return false;
  return /(أنشئ فيديو|اصنع فيديو|اعمل فيديو|توليد فيديو|توليد مشاهد|مشاهد فيديو|سيناريو فيديو|فيديو ريلز|ريلز|شورتس|تيك توك|وايت بورد|موشن جرافيك|خاتمة فيديو|انشئ فيديو|create video|generate video|make a video|storyboard|whiteboard video|promo video|reels video)/i.test(
    normalized
  );
}

export function createEmptyChatSession(title = 'محادثة جديدة', isTemporary = false): ChatSession {
  const now = new Date().toISOString();
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
    isTemporary,
  };
}

export function stripChatBinaryDataForStorage(sessions: ChatSession[]): ChatSession[] {
  return sessions
    .filter((s) => !s.isTemporary)
    .slice(0, 30)
    .map((session) => ({
      ...session,
      messages: session.messages.slice(-50).map((msg) => ({
        ...msg,
        audioBase64: undefined,
        generatedImages: undefined,
        attachments: msg.attachments?.map((att) => ({
          ...att,
          dataBase64: undefined,
        })),
      })),
    }));
}
