import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupChatSessionsByDate,
  parseMarkdownBlocks,
  stripChatBinaryDataForStorage,
} from './chatHelpers';
import type { ChatSession } from '../types/studio';

function makeSession(
  id: string,
  title: string,
  iso: string,
  extra: Partial<ChatSession> = {}
): ChatSession {
  return {
    id,
    title,
    createdAt: iso,
    updatedAt: iso,
    messages: [],
    ...extra,
  };
}

test('groupChatSessionsByDate buckets chats into pinned, today, yesterday, week, older and isolates archived', () => {
  const nowMs = Date.UTC(2026, 11, 2, 12, 0, 0); // 2026-12-02
  const sessions: ChatSession[] = [
    makeSession('s-pinned', 'Pinned Prompt', '2026-11-01T10:00:00.000Z', { isPinned: true }),
    makeSession('s-today', 'Today Chat', '2026-12-02T09:00:00.000Z'),
    makeSession('s-yesterday', 'Yesterday Chat', '2026-12-01T18:00:00.000Z'),
    makeSession('s-week', 'Last Week Chat', '2026-11-28T10:00:00.000Z'),
    makeSession('s-older', 'Old Chat', '2026-10-15T10:00:00.000Z'),
    makeSession('s-arch', 'Archived Chat', '2026-12-02T11:00:00.000Z', { isArchived: true }),
  ];

  const activeGroups = groupChatSessionsByDate(sessions, {
    filter: 'active',
    language: 'en',
    nowMs,
  });
  assert.deepEqual(
    activeGroups.map((g) => [g.key, g.sessions.map((s) => s.id)]),
    [
      ['pinned', ['s-pinned']],
      ['today', ['s-today']],
      ['yesterday', ['s-yesterday']],
      ['week', ['s-week']],
      ['older', ['s-older']],
    ]
  );

  const pinnedGroups = groupChatSessionsByDate(sessions, {
    filter: 'pinned',
    language: 'ar',
    nowMs,
  });
  assert.equal(pinnedGroups.length, 1);
  assert.equal(pinnedGroups[0].sessions[0].id, 's-pinned');

  const archivedGroups = groupChatSessionsByDate(sessions, {
    filter: 'archived',
    language: 'ar',
    nowMs,
  });
  assert.equal(archivedGroups.length, 1);
  assert.equal(archivedGroups[0].key, 'archived');
  assert.equal(archivedGroups[0].sessions[0].id, 's-arch');
});

test('stripChatBinaryDataForStorage omits temporary chats and binary blobs', () => {
  const cleaned = stripChatBinaryDataForStorage([
    makeSession('temp-1', 'Temp', '2026-12-02T10:00:00.000Z', { isTemporary: true }),
    makeSession('keep-1', 'Kept', '2026-12-02T10:00:00.000Z', {
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: 'Hi',
          createdAt: '2026-12-02T10:00:00.000Z',
          attachments: [
            { id: 'a1', name: 'img.png', mimeType: 'image/png', sizeBytes: 10, dataBase64: 'AAA' },
          ],
        },
      ],
    }),
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].id, 'keep-1');
  assert.equal(cleaned[0].messages[0].attachments?.[0].dataBase64, undefined);
});

test('parseMarkdownBlocks parses headings, code blocks, and tables', () => {
  const blocks = parseMarkdownBlocks('# Title\n\n```ts\nconst x = 1;\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |');
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'code');
  assert.equal(blocks[2].type, 'table');
});
