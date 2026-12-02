import 'dotenv/config';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import {
  attachFileToAIProject,
  createUserAIProject,
  createUserFile,
  createUserMemory,
  deleteUserAccountByUid,
  deleteUserAIProject,
  deleteUserFile,
  deleteUserMemory,
  detachFileFromAIProject,
  getUserSettingsByUid,
  listAIProjectFiles,
  listToolConfigs,
  listUserAIProjects,
  listUserFiles,
  listUserMemories,
  syncUserAccount,
  updateUserAIProject,
  updateUserProfileByUid,
  upsertUserConversation,
  upsertUserSettings,
} from './platform.ts';
import {
  deleteUserProject,
  getUserProjectById,
  listUserProjects,
  saveUserProject,
} from './projects.ts';
import { HttpForbiddenError } from '../server/security.ts';
import type { ProjectState } from '../types/studio.ts';

const hasDbEnv = Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME);

after(async () => {
  await global._postgresPool?.end().catch(() => {});
});

test('PostgreSQL user ownership isolation & persistence roundtrip', { skip: !hasDbEnv }, async () => {
  const uidA = `test-iso-a-${Date.now()}`;
  const uidB = `test-iso-b-${Date.now()}`;
  const emailA = `${uidA}@example.test`;
  const emailB = `${uidB}@example.test`;
  const convId = `conv-iso-${Date.now()}`;

  try {
    await syncUserAccount({ uid: uidA, email: emailA, displayName: 'User A' });
    await syncUserAccount({ uid: uidB, email: emailB, displayName: 'User B' });

    // 1. Settings persistence isolation
    await upsertUserSettings(uidA, emailA, {
      language: 'en',
      theme: 'light',
      memoryEnabled: false,
      defaultModel: 'afh-code',
    });
    const settingsA = await getUserSettingsByUid(uidA);
    const settingsB = await getUserSettingsByUid(uidB);
    assert.equal(settingsA?.language, 'en');
    assert.equal(settingsA?.theme, 'light');
    assert.equal(settingsA?.memoryEnabled, false);
    assert.equal(settingsB, null);

    // 2. AI Project ownership isolation
    const projectA = await createUserAIProject(uidA, emailA, {
      name: 'Private Research Folder',
      systemPrompt: 'Secret instructions',
    });
    const listB = await listUserAIProjects(uidB);
    assert.equal(listB.length, 0);

    await assert.rejects(
      () => updateUserAIProject(uidB, projectA.id, { name: 'Hijacked' }),
      HttpForbiddenError
    );
    await assert.rejects(() => deleteUserAIProject(uidB, projectA.id), HttpForbiddenError);

    // 3. Memory ownership isolation
    const memA = await createUserMemory(uidA, emailA, {
      content: 'Prefer concise Arabic code comments',
      category: 'coding',
    });
    assert.equal((await listUserMemories(uidB)).length, 0);
    await assert.rejects(() => deleteUserMemory(uidB, memA.id), HttpForbiddenError);

    // 4. User Knowledge Files & Project Attachment ownership isolation
    const fileA = await createUserFile(uidA, emailA, {
      name: 'architecture-notes.md',
      mimeType: 'text/markdown',
      textContent: '# Secret Architecture Spec\nKeep private per user.',
    });
    assert.equal(fileA.extractionStatus, 'ready');
    assert.ok(fileA.sha256 && fileA.sha256.length === 64);
    assert.equal((await listUserFiles(uidB)).length, 0);

    const attached = await attachFileToAIProject(uidA, projectA.id, fileA.id);
    assert.equal(attached?.length, 1);

    await assert.rejects(() => listAIProjectFiles(uidB, projectA.id), HttpForbiddenError);
    await assert.rejects(
      () => attachFileToAIProject(uidB, projectA.id, fileA.id),
      HttpForbiddenError
    );
    await assert.rejects(
      () => detachFileFromAIProject(uidB, projectA.id, fileA.id),
      HttpForbiddenError
    );
    await assert.rejects(() => deleteUserFile(uidB, fileA.id), HttpForbiddenError);

    const fileB = await createUserFile(uidB, emailB, {
      name: 'user-b-note.txt',
      textContent: 'User B own file',
    });
    await assert.rejects(
      () => attachFileToAIProject(uidA, projectA.id, fileB.id),
      HttpForbiddenError
    );

    // 5. Conversation write ownership isolation
    await upsertUserConversation(uidA, emailA, {
      id: convId,
      title: 'Private Thread',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      modelId: 'afh-flash',
      projectId: projectA.id,
      isArchived: false,
      messages: [
        {
          id: `msg-${Date.now()}`,
          role: 'user',
          content: 'Hello',
          createdAt: new Date().toISOString(),
        },
      ],
    });

    await assert.rejects(
      () =>
        upsertUserConversation(uidB, emailB, {
          id: convId,
          title: 'Overwritten by B',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [],
        }),
      HttpForbiddenError
    );

    // 6. Video studio projects ownership isolation
    const minimalProject: ProjectState = {
      title: 'Private Lesson Video',
      scenes: [
        {
          id: 'scene-1',
          headline: 'Intro',
          subline: 'Test',
          narration: 'Hello',
          icon: 'open-book',
          layout: 'icon-top-text-bottom',
          showDivider: true,
          direction: 'auto',
          headlineColor: 'primary',
          sublineColor: 'accent',
          durationSec: 4,
          transition: 'fade',
        },
      ],
      brand: {
        aspectRatio: '9:16',
        videoStyle: 'whiteboard',
        topTitle: 'AFH AI',
        bottomTitle: 'Smart Studio',
        primaryColor: '#1677FF',
        accentColor: '#00D5FF',
        backgroundColor: '#FFFFFF',
        showFrameLines: true,
        penSpeed: 1,
        sleeveColor: '#080D19',
      },
      voiceProvider: 'gemini',
      defaultVoice: 'Charon',
      elevenLabsVoiceId: 'pNInz6obpgDQGcFmaJgB',
      musicTrackId: 'none',
      musicVolume: 0.2,
    };
    const savedVideoProject = await saveUserProject(uidA, emailA, minimalProject);
    assert.equal((await listUserProjects(uidB)).length, 0);
    assert.equal(await getUserProjectById(uidB, savedVideoProject.id), null);
    await assert.rejects(
      () => saveUserProject(uidB, emailB, minimalProject, savedVideoProject.id),
      HttpForbiddenError
    );
    await assert.rejects(() => deleteUserProject(uidB, savedVideoProject.id), HttpForbiddenError);
    assert.equal(await deleteUserProject(uidA, 999999999), false);

    // 7. Profile display name persistence
    const updatedProfile = await updateUserProfileByUid({
      uid: uidA,
      email: emailA,
      displayName: 'User A Updated',
    });
    assert.equal(updatedProfile.summary.displayName, 'User A Updated');

    // 8. Honest tool configs seeded
    const tools = await listToolConfigs();
    assert.ok(tools.some((t) => t.id === 'image-studio' && t.status === 'unavailable'));
    assert.ok(tools.some((t) => t.id === 'live-voice-realtime' && t.status === 'coming_soon'));
  } finally {
    await deleteUserAccountByUid(uidA).catch(() => {});
    await deleteUserAccountByUid(uidB).catch(() => {});
  }
});
