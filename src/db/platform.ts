import { and, asc, count, desc, eq, gte, or, sql } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import { db } from './index.ts';
import {
  aiModels,
  aiProjects,
  auditLogs,
  conversations,
  memories,
  messages,
  projectFiles,
  projects,
  providerSettings,
  savedPrompts,
  toolConfigs,
  usageLogs,
  userFiles,
  users,
  userSettings,
} from './schema.ts';
import {
  DEFAULT_AFH_MODEL_SEEDS,
  isAdminEmail,
  sanitizeModelForPublic,
  SUPPORTED_PROVIDERS,
} from '../utils/modelRegistry.ts';
import { sanitizeAppSettingsPatch } from '../utils/settingsStorage.ts';
import { decryptSecret, encryptSecret, extractSecretLast4 } from '../server/crypto.ts';
import { assertResourceOwnership, sanitizePlainText } from '../server/security.ts';
import type {
  AccountUsageSummary,
  AdminAIModelConfig,
  AdminOverviewData,
  AdminProviderStatus,
  AdminUserRecord,
  AIModelInfo,
  AIProjectRecord,
  AIProviderId,
  AppSettings,
  AuditLogRecord,
  ChatMessage,
  ChatSession,
  SavedPromptRecord,
  ToolConfigRecord,
  ToolHonestStatus,
  UserFileRecord,
  UserMemoryRecord,
} from '../types/studio.ts';

let seedPromise: Promise<void> | null = null;

const DEFAULT_TOOL_SEEDS: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  category: string;
  status: ToolHonestStatus;
  enabled: boolean;
  requiresAuth: boolean;
  statusReasonAr: string | null;
  statusReasonEn: string | null;
}> = [
  {
    id: 'web-search',
    nameAr: 'بحث الويب الموثق',
    nameEn: 'Grounded Web Search',
    descriptionAr: 'تزويد الردود بروابط ومصادر حديثة عبر البحث الحي.',
    descriptionEn: 'Enrich answers with live grounded web citations.',
    category: 'research',
    status: 'working',
    enabled: true,
    requiresAuth: false,
    statusReasonAr: null,
    statusReasonEn: null,
  },
  {
    id: 'deep-research',
    nameAr: 'البحث العميق',
    nameEn: 'Deep Research',
    descriptionAr: 'توليد تقارير تحليلية منظمة متعددة المحاور بمصادر موثقة.',
    descriptionEn: 'Structured multi-angle research briefs with verified sources.',
    category: 'research',
    status: 'working',
    enabled: true,
    requiresAuth: false,
    statusReasonAr: null,
    statusReasonEn: null,
  },
  {
    id: 'code-workspace',
    nameAr: 'مساعد البرمجة',
    nameEn: 'Code Assistant',
    descriptionAr: 'كتابة ومراجعة الأكواد وتصحيح الأخطاء البرمجية.',
    descriptionEn: 'Code generation, debugging, and architecture assistance.',
    category: 'developer',
    status: 'working',
    enabled: true,
    requiresAuth: false,
    statusReasonAr: null,
    statusReasonEn: null,
  },
  {
    id: 'image-studio',
    nameAr: 'استوديو الصور بالذكاء الاصطناعي',
    nameEn: 'AI Image Studio',
    descriptionAr: 'توليد الصور الفنية والإعلانية عبر نماذج متخصصة.',
    descriptionEn: 'Generate editorial, marketing, and concept images.',
    category: 'creative',
    status: 'unavailable',
    enabled: true,
    requiresAuth: false,
    statusReasonAr: 'يتطلب مفتاحاً مفعّلاً عليه الفوترة (الباقة المجانية تمنح حصة 0 لهذا النموذج).',
    statusReasonEn: 'Requires a billing-enabled API key (Free Tier quota limit is 0 for image generation).',
  },
  {
    id: 'video-studio',
    nameAr: 'استوديو إنتاج الفيديو',
    nameEn: 'Video Production Studio',
    descriptionAr: 'تصميم المشاهد والتحريك والسبورة البيضاء والتعليق الصوتي.',
    descriptionEn: 'Scene storyboarding, whiteboard animation, and voiceover export.',
    category: 'creative',
    status: 'working',
    enabled: true,
    requiresAuth: false,
    statusReasonAr: null,
    statusReasonEn: null,
  },
  {
    id: 'live-voice-realtime',
    nameAr: 'المكالمة الصوتية اللحظية (WebSocket)',
    nameEn: 'Realtime Streaming Voice Call',
    descriptionAr: 'محادثة صوتية ثنائية الاتجاه لحظية بدون ضغط زر.',
    descriptionEn: 'Full-duplex low-latency WebSocket voice session.',
    category: 'voice',
    status: 'coming_soon',
    enabled: false,
    requiresAuth: true,
    statusReasonAr: 'قيد التطوير — الوضع الصوتي الحالي يعتمد على الإدخال والتشغيل المتناوب.',
    statusReasonEn: 'Coming soon — current voice uses turn-based speech capture and TTS.',
  },
];

const DEFAULT_PROMPT_SEEDS = [
  {
    id: 'prompt-ar-summary',
    title: 'تلخيص تنفيذي احترافي',
    content: 'لخّص المحتوى التالي في 5 نقاط رئيسية واضحة مع إبراز القرارات والخطوات العملية المقترحة:',
    category: 'productivity',
    language: 'ar',
  },
  {
    id: 'prompt-ar-code-review',
    title: 'مراجعة كود وأمان',
    content: 'راجع الكود التالي من حيث الأداء، معالجة الأخطاء، وسلامة الإدخال، وقدّم نسخة محسّنة:',
    category: 'coding',
    language: 'ar',
  },
  {
    id: 'prompt-en-arch',
    title: 'System Architecture Review',
    content: 'Analyze the following system design for scalability, failure modes, data isolation, and propose clean improvements:',
    category: 'coding',
    language: 'en',
  },
  {
    id: 'prompt-en-study',
    title: 'Step-by-Step Concept Tutor',
    content: 'Explain this topic step by step from fundamentals to practical examples, then finish with 3 quick self-check questions:',
    category: 'study',
    language: 'en',
  },
];

export async function ensureSeededPlatformDefaults(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        for (const p of SUPPORTED_PROVIDERS) {
          await db
            .insert(providerSettings)
            .values({
              provider: p.provider,
              displayName: p.displayName,
              enabled: true,
              defaultModel: p.defaultModel,
              baseUrl:
                p.provider === 'anthropic'
                  ? process.env.ANTHROPIC_BASE_URL || null
                  : null,
            })
            .onConflictDoNothing();
        }

        for (const m of DEFAULT_AFH_MODEL_SEEDS) {
          await db
            .insert(aiModels)
            .values({
              id: m.id,
              name: m.name,
              badgeAr: m.badgeAr,
              badgeEn: m.badgeEn,
              capabilities: m.capabilities,
              acceptedMimePrefixes: m.acceptedMimePrefixes,
              provider: m.provider,
              providerModel: m.providerModel,
              enabled: m.enabled,
              tier: m.tier,
              isDefault: Boolean(m.isDefault),
              dailyLimit: m.dailyLimit,
              monthlyLimit: m.monthlyLimit,
              sortOrder: m.sortOrder,
              descriptionAr: m.descriptionAr,
              descriptionEn: m.descriptionEn,
            })
            .onConflictDoNothing();
        }

        // Sync all seeded AFH models on existing Cloud SQL databases so every model accepts all file types (*/*)
        for (const seed of DEFAULT_AFH_MODEL_SEEDS) {
          const existingRows = await db
            .select()
            .from(aiModels)
            .where(eq(aiModels.id, seed.id))
            .limit(1);
          const existing = existingRows[0];
          if (!existing) continue;
          const hasWildcard = existing.acceptedMimePrefixes.includes('*/*');
          const mergedCaps = Array.from(new Set([...existing.capabilities, ...seed.capabilities]));
          if (!hasWildcard || mergedCaps.length !== existing.capabilities.length) {
            await db
              .update(aiModels)
              .set({
                capabilities: mergedCaps,
                acceptedMimePrefixes: ['*/*'],
                descriptionAr: seed.descriptionAr,
                descriptionEn: seed.descriptionEn,
                updatedAt: new Date(),
              })
              .where(eq(aiModels.id, seed.id));
          }
        }

        for (const t of DEFAULT_TOOL_SEEDS) {
          await db
            .insert(toolConfigs)
            .values(t)
            .onConflictDoNothing();
        }

        for (const sp of DEFAULT_PROMPT_SEEDS) {
          await db
            .insert(savedPrompts)
            .values({
              id: sp.id,
              userId: null,
              title: sp.title,
              content: sp.content,
              category: sp.category,
              language: sp.language,
              isGlobal: true,
            })
            .onConflictDoNothing();
        }
      } catch (err) {
        seedPromise = null;
        throw err;
      }
    })();
  }
  return seedPromise;
}

export async function getUserUsageCounts(uid: string): Promise<{ dailyUsed: number; monthlyUsed: number }> {
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [dayRes, monthRes] = await Promise.all([
    db
      .select({ value: count() })
      .from(usageLogs)
      .where(and(eq(usageLogs.uid, uid), gte(usageLogs.createdAt, startOfDay), sql`${usageLogs.statusCode} < 400`)),
    db
      .select({ value: count() })
      .from(usageLogs)
      .where(and(eq(usageLogs.uid, uid), gte(usageLogs.createdAt, startOfMonth), sql`${usageLogs.statusCode} < 400`)),
  ]);

  return {
    dailyUsed: Number(dayRes[0]?.value ?? 0),
    monthlyUsed: Number(monthRes[0]?.value ?? 0),
  };
}

export async function syncUserAccount(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoUrl?: string | null;
  emailVerified?: boolean;
}): Promise<{ user: typeof users.$inferSelect; summary: AccountUsageSummary }> {
  const adminMatch = isAdminEmail(params.email) && params.emailVerified !== false;
  const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);

  let record: typeof users.$inferSelect;
  if (existing[0]) {
    const nextRole = adminMatch ? 'admin' : existing[0].role;
    const updated = await db
      .update(users)
      .set({
        email: params.email,
        displayName: params.displayName ?? existing[0].displayName,
        photoUrl: params.photoUrl ?? existing[0].photoUrl,
        role: nextRole,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing[0].id))
      .returning();
    record = updated[0];
  } else {
    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName ?? null,
        photoUrl: params.photoUrl ?? null,
        role: adminMatch ? 'admin' : 'user',
      })
      .returning();
    record = inserted[0];
  }

  const usage = await getUserUsageCounts(params.uid);
  const effectiveIsAdmin = record.role === 'admin' || adminMatch;

  return {
    user: record,
    summary: {
      uid: record.uid,
      email: record.email,
      displayName: record.displayName,
      role: effectiveIsAdmin ? 'admin' : 'user',
      isAdmin: effectiveIsAdmin,
      isSuspended: record.isSuspended,
      dailyUsed: usage.dailyUsed,
      dailyLimit: record.dailyQuotaLimit,
      monthlyUsed: usage.monthlyUsed,
      monthlyLimit: record.monthlyQuotaLimit,
    },
  };
}

export async function getUserAccountByUid(uid: string) {
  const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  return rows[0] ?? null;
}

export async function updateUserProfileByUid(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<{ user: typeof users.$inferSelect; summary: AccountUsageSummary }> {
  const cleanName = sanitizePlainText(params.displayName, 80);
  if (cleanName.length < 2) {
    throw new Error('الاسم يجب أن يكون حرفين على الأقل.');
  }
  const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
  if (!existing[0]) {
    await syncUserAccount({
      uid: params.uid,
      email: params.email,
      displayName: cleanName,
    });
  } else {
    await db
      .update(users)
      .set({
        displayName: cleanName,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing[0].id));
  }
  return syncUserAccount({
    uid: params.uid,
    email: params.email,
    displayName: cleanName,
  });
}

export async function deleteUserAccountByUid(uid: string): Promise<boolean> {
  const deleted = await db.delete(users).where(eq(users.uid, uid)).returning({ id: users.id });
  return deleted.length > 0;
}

export async function getAdminModelsList(
  isProviderConfiguredFn: (provider: AIProviderId) => boolean
): Promise<AdminAIModelConfig[]> {
  await ensureSeededPlatformDefaults();
  const [modelRows, providerRows] = await Promise.all([
    db.select().from(aiModels).orderBy(asc(aiModels.sortOrder)),
    db.select().from(providerSettings),
  ]);
  const providerEnabledMap = new Map(providerRows.map((p) => [p.provider, p.enabled]));
  const providerBaseUrlMap = new Map(providerRows.map((p) => [p.provider, p.baseUrl]));
  const providerCustomKeyMap = new Map(
    providerRows.map((p) => [p.provider, Boolean(p.encryptedApiKey)])
  );

  return modelRows.map((m) => {
    const provEnabled = providerEnabledMap.get(m.provider) ?? true;
    const hasCustomKey = providerCustomKeyMap.get(m.provider) ?? false;
    const configured = provEnabled && (isProviderConfiguredFn(m.provider) || hasCustomKey);
    return {
      id: m.id,
      name: m.name,
      badgeAr: m.badgeAr,
      badgeEn: m.badgeEn,
      capabilities: m.capabilities,
      acceptedMimePrefixes: m.acceptedMimePrefixes,
      provider: m.provider,
      providerModel: m.providerModel,
      providerBaseUrl: providerBaseUrlMap.get(m.provider) ?? null,
      fallbackModelId: m.fallbackModelId ?? null,
      maxContextTokens: m.maxContextTokens,
      isPaidProvider: m.isPaidProvider,
      configured,
      enabled: m.enabled,
      availability: !m.enabled
        ? 'disabled'
        : !configured
          ? 'unconfigured'
          : m.dailyLimit > 0 && m.dailyLimit <= 25
            ? 'limited'
            : 'available',
      tier: !configured ? 'unconfigured' : m.tier === 'paid' ? 'paid' : 'free',
      isDefault: m.isDefault,
      dailyLimit: m.dailyLimit,
      monthlyLimit: m.monthlyLimit,
      sortOrder: m.sortOrder,
      descriptionAr: m.descriptionAr,
      descriptionEn: m.descriptionEn,
    };
  });
}

export async function getPublicModelsList(
  isProviderConfiguredFn: (provider: AIProviderId) => boolean
): Promise<AIModelInfo[]> {
  const full = await getAdminModelsList(isProviderConfiguredFn);
  return full.map((m) => sanitizeModelForPublic(m, m.configured));
}

export async function resolveServerModelConfig(
  requestedId: string | undefined,
  isProviderConfiguredFn: (provider: AIProviderId) => boolean
): Promise<AdminAIModelConfig> {
  const all = await getAdminModelsList(isProviderConfiguredFn);
  const exact = requestedId ? all.find((m) => m.id === requestedId) : undefined;
  if (exact) return exact;
  return all.find((m) => m.isDefault) || all[0];
}

export async function recordUsageLog(params: {
  uid?: string | null;
  modelId: string;
  provider: string;
  endpoint: string;
  statusCode: number;
  errorMessage?: string | null;
}): Promise<void> {
  try {
    await db.insert(usageLogs).values({
      uid: params.uid ?? null,
      modelId: params.modelId,
      provider: params.provider,
      endpoint: params.endpoint,
      statusCode: params.statusCode,
      errorMessage: params.errorMessage ? params.errorMessage.slice(0, 500) : null,
    });
  } catch (err) {
    console.error('Failed to record usage log:', err);
  }
}

export async function listUserConversations(uid: string): Promise<ChatSession[]> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return [];

  const convRows = await db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userRow.id))
    .orderBy(desc(conversations.isPinned), desc(conversations.updatedAt))
    .limit(40);

  if (convRows.length === 0) return [];

  const result: ChatSession[] = [];
  for (const conv of convRows) {
    const msgRows = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conv.id))
      .orderBy(asc(messages.createdAt));

    const mappedMessages: ChatMessage[] = msgRows.map((msg) => ({
      id: msg.id,
      role: msg.role === 'user' ? 'user' : 'assistant',
      content: msg.content,
      createdAt: msg.createdAt.toISOString(),
      modelId: msg.modelId ?? undefined,
      attachments: msg.attachmentsMeta
        ? msg.attachmentsMeta.map((att) => ({ ...att, status: 'ready' }))
        : undefined,
      groundingUrls: msg.groundingUrls ?? undefined,
      feedback: msg.feedback === 'up' || msg.feedback === 'down' ? msg.feedback : null,
      error: msg.error ?? undefined,
    }));

    result.push({
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt.toISOString(),
      updatedAt: conv.updatedAt.toISOString(),
      modelId: conv.modelId,
      isPinned: conv.isPinned,
      isArchived: conv.isArchived,
      projectId: conv.projectId ?? null,
      messages: mappedMessages,
    });
  }

  return result;
}

export async function upsertUserConversation(
  uid: string,
  email: string,
  session: ChatSession
): Promise<void> {
  if (session.isTemporary) return;
  const { user } = await syncUserAccount({ uid, email });

  let verifiedProjectId: string | null = null;
  if (session.projectId) {
    const ownedProj = await db
      .select({ id: aiProjects.id, userId: aiProjects.userId })
      .from(aiProjects)
      .where(eq(aiProjects.id, session.projectId))
      .limit(1);
    if (ownedProj[0]) {
      assertResourceOwnership(ownedProj[0].userId, user.id, 'لا تملك صلاحية ربط المحادثة بهذا المشروع.');
      verifiedProjectId = ownedProj[0].id;
    }
  }

  const existing = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, session.id))
    .limit(1);

  if (existing[0]) {
    assertResourceOwnership(existing[0].userId, user.id, 'لا تملك صلاحية تعديل هذه المحادثة.');
    await db
      .update(conversations)
      .set({
        title: (session.title || 'محادثة جديدة').slice(0, 140),
        modelId: session.modelId || 'afh-flash',
        isPinned: Boolean(session.isPinned),
        isArchived: Boolean(session.isArchived),
        projectId: verifiedProjectId,
        updatedAt: new Date(),
      })
      .where(and(eq(conversations.id, session.id), eq(conversations.userId, user.id)));
  } else {
    await db.insert(conversations).values({
      id: session.id,
      userId: user.id,
      projectId: verifiedProjectId,
      title: (session.title || 'محادثة جديدة').slice(0, 140),
      modelId: session.modelId || 'afh-flash',
      isPinned: Boolean(session.isPinned),
      isArchived: Boolean(session.isArchived),
    });
  }

  const safeMessages = (session.messages || []).slice(-60);
  await db.delete(messages).where(eq(messages.conversationId, session.id));
  if (safeMessages.length > 0) {
    await db.insert(messages).values(
      safeMessages.map((msg) => ({
        id: msg.id,
        conversationId: session.id,
        role: msg.role,
        content: msg.content || '',
        modelId: msg.modelId ?? null,
        attachmentsMeta: msg.attachments
          ? msg.attachments.map((a) => ({
              id: a.id,
              name: a.name,
              mimeType: a.mimeType,
              sizeBytes: a.sizeBytes,
            }))
          : null,
        groundingUrls: msg.groundingUrls ?? null,
        error: msg.error ?? null,
        feedback: msg.feedback ?? null,
        createdAt: msg.createdAt ? new Date(msg.createdAt) : new Date(),
      }))
    );
  }
}

export async function deleteUserConversation(uid: string, conversationId: string): Promise<boolean> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return false;
  const deleted = await db
    .delete(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userRow.id)))
    .returning({ id: conversations.id });
  return deleted.length > 0;
}

export async function getAdminOverviewData(
  isProviderConfiguredFn: (provider: AIProviderId) => boolean
): Promise<AdminOverviewData> {
  await ensureSeededPlatformDefaults();

  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [
    userRows,
    convCountRows,
    msgCountRows,
    providerRows,
    modelsList,
    recentErrorRows,
    reqTodayRows,
    reqMonthRows,
    errTodayRows,
    activeTodayRows,
    modelCountsRows,
  ] = await Promise.all([
    db.select().from(users).orderBy(desc(users.updatedAt)),
    db.select({ value: count() }).from(conversations),
    db.select({ value: count() }).from(messages),
    db.select().from(providerSettings),
    getAdminModelsList(isProviderConfiguredFn),
    db
      .select()
      .from(usageLogs)
      .where(sql`${usageLogs.statusCode} >= 400`)
      .orderBy(desc(usageLogs.createdAt))
      .limit(25),
    db.select({ value: count() }).from(usageLogs).where(gte(usageLogs.createdAt, startOfDay)),
    db.select({ value: count() }).from(usageLogs).where(gte(usageLogs.createdAt, startOfMonth)),
    db
      .select({ value: count() })
      .from(usageLogs)
      .where(and(gte(usageLogs.createdAt, startOfDay), sql`${usageLogs.statusCode} >= 400`)),
    db
      .select({ uid: usageLogs.uid })
      .from(usageLogs)
      .where(and(gte(usageLogs.createdAt, startOfDay), sql`${usageLogs.uid} IS NOT NULL`))
      .groupBy(usageLogs.uid),
    db
      .select({
        modelId: usageLogs.modelId,
        total: count(),
        errors: sql<number>`count(*) filter (where ${usageLogs.statusCode} >= 400)`,
      })
      .from(usageLogs)
      .groupBy(usageLogs.modelId),
  ]);

  const modelStatsMap = new Map(
    modelCountsRows.map((r) => [
      r.modelId,
      { total: Number(r.total ?? 0), errors: Number(r.errors ?? 0) },
    ])
  );

  const adminUsers: AdminUserRecord[] = [];
  for (const u of userRows) {
    const [usage, userConvs] = await Promise.all([
      getUserUsageCounts(u.uid),
      db.select({ value: count() }).from(conversations).where(eq(conversations.userId, u.id)),
    ]);
    adminUsers.push({
      id: u.id,
      uid: u.uid,
      email: u.email,
      displayName: u.displayName,
      photoUrl: u.photoUrl,
      role: u.role === 'admin' ? 'admin' : 'user',
      isSuspended: u.isSuspended,
      dailyQuotaLimit: u.dailyQuotaLimit,
      monthlyQuotaLimit: u.monthlyQuotaLimit,
      usageToday: usage.dailyUsed,
      usageMonth: usage.monthlyUsed,
      conversationsCount: Number(userConvs[0]?.value ?? 0),
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    });
  }

  const providers: AdminProviderStatus[] = providerRows
    .filter((p) => p.provider !== 'openai_compat')
    .map((p) => ({
    provider: p.provider,
    displayName: p.displayName,
    configured: isProviderConfiguredFn(p.provider) || Boolean(p.encryptedApiKey),
    enabled: p.enabled,
    defaultModel: p.defaultModel,
    baseUrl: p.baseUrl,
    hasCustomApiKey: Boolean(p.encryptedApiKey),
    keyLast4: p.keyLast4 ?? null,
    priority: p.priority,
    healthStatus: p.healthStatus,
  }));

  const modelsWithStats: AdminAIModelConfig[] = modelsList.map((m) => ({
    ...m,
    requestsCount: modelStatsMap.get(m.id)?.total ?? 0,
    errorsCount: modelStatsMap.get(m.id)?.errors ?? 0,
  }));

  const [toolsList, auditLogRows] = await Promise.all([listToolConfigs(), listAuditLogs(50)]);

  return {
    stats: {
      totalUsers: adminUsers.length,
      activeUsersToday: activeTodayRows.length,
      totalConversations: Number(convCountRows[0]?.value ?? 0),
      totalMessages: Number(msgCountRows[0]?.value ?? 0),
      totalRequestsToday: Number(reqTodayRows[0]?.value ?? 0),
      totalRequestsMonth: Number(reqMonthRows[0]?.value ?? 0),
      totalErrorsToday: Number(errTodayRows[0]?.value ?? 0),
    },
    models: modelsWithStats,
    providers,
    users: adminUsers,
    recentErrors: recentErrorRows.map((e) => ({
      id: e.id,
      uid: e.uid,
      modelId: e.modelId,
      provider: e.provider,
      endpoint: e.endpoint,
      statusCode: e.statusCode,
      errorMessage: e.errorMessage,
      createdAt: e.createdAt.toISOString(),
    })),
    tools: toolsList,
    auditLogs: auditLogRows,
  };
}

export async function updateAdminModelConfig(
  modelId: string,
  patch: Partial<{
    provider: AIProviderId;
    providerModel: string;
    enabled: boolean;
    tier: 'free' | 'paid';
    isDefault: boolean;
    dailyLimit: number;
    monthlyLimit: number;
    descriptionAr: string;
    descriptionEn: string;
  }>
) {
  await ensureSeededPlatformDefaults();
  if (patch.isDefault) {
    await db.update(aiModels).set({ isDefault: false });
  }
  const updateFields: Partial<typeof aiModels.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.provider) updateFields.provider = patch.provider;
  if (patch.providerModel !== undefined) updateFields.providerModel = patch.providerModel.trim();
  if (patch.enabled !== undefined) updateFields.enabled = Boolean(patch.enabled);
  if (patch.tier === 'free' || patch.tier === 'paid') updateFields.tier = patch.tier;
  if (patch.isDefault !== undefined) updateFields.isDefault = Boolean(patch.isDefault);
  if (patch.dailyLimit !== undefined) updateFields.dailyLimit = Math.max(0, Number(patch.dailyLimit) || 0);
  if (patch.monthlyLimit !== undefined) updateFields.monthlyLimit = Math.max(0, Number(patch.monthlyLimit) || 0);
  if (patch.descriptionAr !== undefined) updateFields.descriptionAr = patch.descriptionAr;
  if (patch.descriptionEn !== undefined) updateFields.descriptionEn = patch.descriptionEn;

  const updated = await db
    .update(aiModels)
    .set(updateFields)
    .where(eq(aiModels.id, modelId))
    .returning();
  return updated[0] ?? null;
}

export async function getProviderEffectiveApiKey(provider: AIProviderId): Promise<string | null> {
  await ensureSeededPlatformDefaults();
  const rows = await db
    .select({ encryptedApiKey: providerSettings.encryptedApiKey })
    .from(providerSettings)
    .where(eq(providerSettings.provider, provider))
    .limit(1);
  const cipher = rows[0]?.encryptedApiKey;
  if (!cipher) return null;
  try {
    return decryptSecret(cipher);
  } catch {
    return null;
  }
}

export async function updateAdminProviderSetting(
  provider: AIProviderId,
  patch: Partial<{
    enabled: boolean;
    defaultModel: string;
    baseUrl: string | null;
    apiKey: string;
    clearApiKey: boolean;
  }>
) {
  await ensureSeededPlatformDefaults();
  const updateFields: Partial<typeof providerSettings.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.enabled !== undefined) updateFields.enabled = Boolean(patch.enabled);
  if (patch.defaultModel !== undefined) updateFields.defaultModel = patch.defaultModel.trim();
  if (patch.baseUrl !== undefined) updateFields.baseUrl = patch.baseUrl ? patch.baseUrl.trim() : null;

  if (patch.clearApiKey) {
    updateFields.encryptedApiKey = null;
    updateFields.keyLast4 = null;
  } else if (typeof patch.apiKey === 'string' && patch.apiKey.trim()) {
    const cleanKey = patch.apiKey.trim();
    updateFields.encryptedApiKey = encryptSecret(cleanKey);
    updateFields.keyLast4 = extractSecretLast4(cleanKey);
  }

  const updated = await db
    .update(providerSettings)
    .set(updateFields)
    .where(eq(providerSettings.provider, provider))
    .returning({
      provider: providerSettings.provider,
      displayName: providerSettings.displayName,
      enabled: providerSettings.enabled,
      defaultModel: providerSettings.defaultModel,
      baseUrl: providerSettings.baseUrl,
      encryptedApiKey: providerSettings.encryptedApiKey,
      keyLast4: providerSettings.keyLast4,
      priority: providerSettings.priority,
      healthStatus: providerSettings.healthStatus,
    });
  const row = updated[0];
  if (!row) return null;
  return {
    provider: row.provider,
    displayName: row.displayName,
    enabled: row.enabled,
    defaultModel: row.defaultModel,
    baseUrl: row.baseUrl,
    hasCustomApiKey: Boolean(row.encryptedApiKey),
    keyLast4: row.keyLast4 ?? null,
    priority: row.priority,
    healthStatus: row.healthStatus,
  };
}

export async function updateAdminUserRecord(
  uid: string,
  patch: Partial<{
    role: 'user' | 'admin';
    isSuspended: boolean;
    dailyQuotaLimit: number;
    monthlyQuotaLimit: number;
  }>
) {
  const existing = await getUserAccountByUid(uid);
  if (!existing) return null;

  const updateFields: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.role === 'user' || patch.role === 'admin') {
    updateFields.role = isAdminEmail(existing.email) ? 'admin' : patch.role;
  }
  if (patch.isSuspended !== undefined) {
    updateFields.isSuspended = isAdminEmail(existing.email) ? false : Boolean(patch.isSuspended);
  }
  if (patch.dailyQuotaLimit !== undefined) {
    updateFields.dailyQuotaLimit = Math.max(1, Number(patch.dailyQuotaLimit) || 250);
  }
  if (patch.monthlyQuotaLimit !== undefined) {
    updateFields.monthlyQuotaLimit = Math.max(1, Number(patch.monthlyQuotaLimit) || 5000);
  }

  const updated = await db
    .update(users)
    .set(updateFields)
    .where(eq(users.uid, uid))
    .returning();
  return updated[0] ?? null;
}

export async function getUserSettingsByUid(uid: string): Promise<Partial<AppSettings> | null> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return null;

  const rows = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userRow.id))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const extra = sanitizeAppSettingsPatch(row.settingsJson || {});
  return {
    ...extra,
    language: row.language === 'en' ? 'en' : 'ar',
    theme: row.theme === 'light' || row.theme === 'system' ? row.theme : 'dark',
    density: row.density === 'compact' ? 'compact' : 'comfortable',
    defaultWorkspace: row.defaultWorkspace as AppSettings['defaultWorkspace'],
    defaultModel: row.defaultModel,
    accentColor: row.accentColor as AppSettings['accentColor'],
    streamingEnabled: row.streamingEnabled,
    enterToSend: row.enterToSend,
    memoryEnabled: row.memoryEnabled,
    temporaryChatDefault: row.temporaryChatDefault,
    preferredVoiceProvider: row.preferredVoiceProvider === 'elevenlabs' ? 'elevenlabs' : 'gemini',
    preferredGeminiVoice: row.preferredGeminiVoice as AppSettings['preferredGeminiVoice'],
  };
}

export async function upsertUserSettings(
  uid: string,
  email: string,
  rawPatch: unknown
): Promise<Partial<AppSettings>> {
  const { user } = await syncUserAccount({ uid, email });
  const patch = sanitizeAppSettingsPatch(rawPatch);

  const existing = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, user.id))
    .limit(1);

  const currentExtra = (existing[0]?.settingsJson as Record<string, unknown> | null) || {};
  const nextExtra: Record<string, unknown> = {
    ...currentExtra,
    ...(patch.playbackSpeed !== undefined ? { playbackSpeed: patch.playbackSpeed } : {}),
    ...(patch.showWatermark !== undefined ? { showWatermark: patch.showWatermark } : {}),
    ...(patch.defaultMusicVolume !== undefined
      ? { defaultMusicVolume: patch.defaultMusicVolume }
      : {}),
    ...(patch.sidebarCollapsedDefault !== undefined
      ? { sidebarCollapsedDefault: patch.sidebarCollapsedDefault }
      : {}),
    ...(patch.brandPrimaryColor !== undefined ? { brandPrimaryColor: patch.brandPrimaryColor } : {}),
    ...(patch.brandStrongBlue !== undefined ? { brandStrongBlue: patch.brandStrongBlue } : {}),
    ...(patch.brandNavyColor !== undefined ? { brandNavyColor: patch.brandNavyColor } : {}),
    ...(patch.brandTurquoiseColor !== undefined
      ? { brandTurquoiseColor: patch.brandTurquoiseColor }
      : {}),
    ...(patch.fontPreference !== undefined ? { fontPreference: patch.fontPreference } : {}),
  };

  const values = {
    userId: user.id,
    language: patch.language ?? existing[0]?.language ?? user.preferredLanguage ?? 'ar',
    theme: patch.theme ?? existing[0]?.theme ?? 'dark',
    density: patch.density ?? existing[0]?.density ?? 'comfortable',
    defaultWorkspace: patch.defaultWorkspace ?? existing[0]?.defaultWorkspace ?? 'home',
    defaultModel: patch.defaultModel ?? existing[0]?.defaultModel ?? 'afh-flash',
    accentColor: patch.accentColor ?? existing[0]?.accentColor ?? '#00D5FF',
    streamingEnabled: patch.streamingEnabled ?? existing[0]?.streamingEnabled ?? true,
    enterToSend: patch.enterToSend ?? existing[0]?.enterToSend ?? true,
    memoryEnabled: patch.memoryEnabled ?? existing[0]?.memoryEnabled ?? true,
    temporaryChatDefault:
      patch.temporaryChatDefault ?? existing[0]?.temporaryChatDefault ?? false,
    preferredVoiceProvider:
      patch.preferredVoiceProvider ?? existing[0]?.preferredVoiceProvider ?? 'gemini',
    preferredGeminiVoice:
      patch.preferredGeminiVoice ?? existing[0]?.preferredGeminiVoice ?? 'Charon',
    settingsJson: nextExtra,
    updatedAt: new Date(),
  };

  await db
    .insert(userSettings)
    .values(values)
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: values,
    });

  return (await getUserSettingsByUid(uid)) || patch;
}

export async function listUserAIProjects(uid: string): Promise<AIProjectRecord[]> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return [];
  const rows = await db
    .select()
    .from(aiProjects)
    .where(eq(aiProjects.userId, userRow.id))
    .orderBy(desc(aiProjects.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    systemPrompt: r.systemPrompt,
    defaultModelId: r.defaultModelId,
    color: r.color,
    isArchived: r.isArchived,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function createUserAIProject(
  uid: string,
  email: string,
  input: {
    name: string;
    description?: string;
    systemPrompt?: string;
    defaultModelId?: string;
    color?: string;
  }
): Promise<AIProjectRecord> {
  const { user } = await syncUserAccount({ uid, email });
  const id = `proj-${randomUUID()}`;
  const color = typeof input.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.color)
    ? input.color
    : '#1677FF';
  const inserted = await db
    .insert(aiProjects)
    .values({
      id,
      userId: user.id,
      name: sanitizePlainText(input.name, 80) || 'مشروع جديد',
      description: sanitizePlainText(input.description, 400),
      systemPrompt: sanitizePlainText(input.systemPrompt, 4000),
      defaultModelId:
        input.defaultModelId && input.defaultModelId.startsWith('afh-')
          ? input.defaultModelId
          : 'afh-flash',
      color,
    })
    .returning();

  const row = inserted[0];
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    systemPrompt: row.systemPrompt,
    defaultModelId: row.defaultModelId,
    color: row.color,
    isArchived: row.isArchived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function updateUserAIProject(
  uid: string,
  projectId: string,
  patch: Partial<{
    name: string;
    description: string;
    systemPrompt: string;
    defaultModelId: string;
    color: string;
    isArchived: boolean;
  }>
): Promise<AIProjectRecord | null> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return null;

  const existing = await db
    .select()
    .from(aiProjects)
    .where(eq(aiProjects.id, projectId))
    .limit(1);
  if (!existing[0]) return null;
  assertResourceOwnership(existing[0].userId, userRow.id, 'لا تملك صلاحية تعديل هذا المشروع.');

  const updateFields: Partial<typeof aiProjects.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.name !== undefined) updateFields.name = sanitizePlainText(patch.name, 80) || existing[0].name;
  if (patch.description !== undefined) updateFields.description = sanitizePlainText(patch.description, 400);
  if (patch.systemPrompt !== undefined) updateFields.systemPrompt = sanitizePlainText(patch.systemPrompt, 4000);
  if (patch.defaultModelId && patch.defaultModelId.startsWith('afh-')) {
    updateFields.defaultModelId = patch.defaultModelId;
  }
  if (patch.color && /^#[0-9a-fA-F]{6}$/.test(patch.color)) {
    updateFields.color = patch.color;
  }
  if (patch.isArchived !== undefined) updateFields.isArchived = Boolean(patch.isArchived);

  const updated = await db
    .update(aiProjects)
    .set(updateFields)
    .where(and(eq(aiProjects.id, projectId), eq(aiProjects.userId, userRow.id)))
    .returning();

  const row = updated[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    systemPrompt: row.systemPrompt,
    defaultModelId: row.defaultModelId,
    color: row.color,
    isArchived: row.isArchived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function deleteUserAIProject(uid: string, projectId: string): Promise<boolean> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return false;
  const existing = await db
    .select({ id: aiProjects.id, userId: aiProjects.userId })
    .from(aiProjects)
    .where(eq(aiProjects.id, projectId))
    .limit(1);
  if (!existing[0]) return false;
  assertResourceOwnership(existing[0].userId, userRow.id, 'لا تملك صلاحية حذف هذا المشروع.');

  const deleted = await db
    .delete(aiProjects)
    .where(and(eq(aiProjects.id, projectId), eq(aiProjects.userId, userRow.id)))
    .returning({ id: aiProjects.id });
  return deleted.length > 0;
}

export async function listUserMemories(uid: string): Promise<UserMemoryRecord[]> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return [];
  const rows = await db
    .select()
    .from(memories)
    .where(eq(memories.userId, userRow.id))
    .orderBy(desc(memories.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    content: r.content,
    category: r.category,
    isEnabled: r.isEnabled,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function createUserMemory(
  uid: string,
  email: string,
  input: { content: string; category?: string }
): Promise<UserMemoryRecord> {
  const { user } = await syncUserAccount({ uid, email });
  const id = `mem-${randomUUID()}`;
  const inserted = await db
    .insert(memories)
    .values({
      id,
      userId: user.id,
      content: sanitizePlainText(input.content, 500),
      category: sanitizePlainText(input.category, 40) || 'preference',
      isEnabled: true,
    })
    .returning();
  const row = inserted[0];
  return {
    id: row.id,
    content: row.content,
    category: row.category,
    isEnabled: row.isEnabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function updateUserMemory(
  uid: string,
  memoryId: string,
  patch: Partial<{ content: string; category: string; isEnabled: boolean }>
): Promise<UserMemoryRecord | null> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return null;
  const existing = await db.select().from(memories).where(eq(memories.id, memoryId)).limit(1);
  if (!existing[0]) return null;
  assertResourceOwnership(existing[0].userId, userRow.id, 'لا تملك صلاحية تعديل هذه الذاكرة.');

  const updateFields: Partial<typeof memories.$inferInsert> = { updatedAt: new Date() };
  if (patch.content !== undefined) updateFields.content = sanitizePlainText(patch.content, 500);
  if (patch.category !== undefined) updateFields.category = sanitizePlainText(patch.category, 40) || 'preference';
  if (patch.isEnabled !== undefined) updateFields.isEnabled = Boolean(patch.isEnabled);

  const updated = await db
    .update(memories)
    .set(updateFields)
    .where(and(eq(memories.id, memoryId), eq(memories.userId, userRow.id)))
    .returning();
  const row = updated[0];
  if (!row) return null;
  return {
    id: row.id,
    content: row.content,
    category: row.category,
    isEnabled: row.isEnabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function deleteUserMemory(uid: string, memoryId: string): Promise<boolean> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return false;
  const existing = await db
    .select({ id: memories.id, userId: memories.userId })
    .from(memories)
    .where(eq(memories.id, memoryId))
    .limit(1);
  if (!existing[0]) return false;
  assertResourceOwnership(existing[0].userId, userRow.id, 'لا تملك صلاحية حذف هذه الذاكرة.');

  const deleted = await db
    .delete(memories)
    .where(and(eq(memories.id, memoryId), eq(memories.userId, userRow.id)))
    .returning({ id: memories.id });
  return deleted.length > 0;
}

export async function listSavedPrompts(uid?: string | null): Promise<SavedPromptRecord[]> {
  await ensureSeededPlatformDefaults();
  const userRow = uid ? await getUserAccountByUid(uid) : null;
  const condition = userRow
    ? or(eq(savedPrompts.isGlobal, true), eq(savedPrompts.userId, userRow.id))
    : eq(savedPrompts.isGlobal, true);

  const rows = await db
    .select()
    .from(savedPrompts)
    .where(condition)
    .orderBy(desc(savedPrompts.isGlobal), desc(savedPrompts.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    content: r.content,
    category: r.category,
    language: r.language === 'en' ? 'en' : 'ar',
    isGlobal: r.isGlobal,
    usageCount: r.usageCount,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function createSavedPrompt(
  uid: string,
  email: string,
  input: { title: string; content: string; category?: string; language?: 'ar' | 'en'; isGlobal?: boolean },
  allowGlobal = false
): Promise<SavedPromptRecord> {
  const { user } = await syncUserAccount({ uid, email });
  const isGlobal = Boolean(allowGlobal && input.isGlobal);
  const id = `prm-${randomUUID()}`;
  const inserted = await db
    .insert(savedPrompts)
    .values({
      id,
      userId: isGlobal ? null : user.id,
      title: sanitizePlainText(input.title, 100) || 'قالب برومبت',
      content: sanitizePlainText(input.content, 4000),
      category: sanitizePlainText(input.category, 40) || 'general',
      language: input.language === 'en' ? 'en' : 'ar',
      isGlobal,
    })
    .returning();
  const r = inserted[0];
  return {
    id: r.id,
    title: r.title,
    content: r.content,
    category: r.category,
    language: r.language === 'en' ? 'en' : 'ar',
    isGlobal: r.isGlobal,
    usageCount: r.usageCount,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function deleteSavedPrompt(
  uid: string,
  promptId: string,
  isAdmin = false
): Promise<boolean> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return false;
  const existing = await db
    .select()
    .from(savedPrompts)
    .where(eq(savedPrompts.id, promptId))
    .limit(1);
  if (!existing[0]) return false;

  if (existing[0].isGlobal) {
    if (!isAdmin) {
      assertResourceOwnership(-1, userRow.id, 'لا يملك حذف القوالب العامة سوى المدير.');
    }
  } else {
    assertResourceOwnership(existing[0].userId, userRow.id, 'لا تملك صلاحية حذف هذا القالب.');
  }

  const deleted = await db
    .delete(savedPrompts)
    .where(eq(savedPrompts.id, promptId))
    .returning({ id: savedPrompts.id });
  return deleted.length > 0;
}

export async function listToolConfigs(): Promise<ToolConfigRecord[]> {
  await ensureSeededPlatformDefaults();
  const rows = await db.select().from(toolConfigs).orderBy(asc(toolConfigs.category), asc(toolConfigs.id));
  return rows.map((r) => ({
    id: r.id,
    nameAr: r.nameAr,
    nameEn: r.nameEn,
    descriptionAr: r.descriptionAr,
    descriptionEn: r.descriptionEn,
    category: r.category,
    status:
      r.status === 'unavailable' || r.status === 'coming_soon' ? r.status : 'working',
    enabled: r.enabled,
    requiresAuth: r.requiresAuth,
    statusReasonAr: r.statusReasonAr ?? null,
    statusReasonEn: r.statusReasonEn ?? null,
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function updateToolConfig(
  toolId: string,
  patch: Partial<{
    enabled: boolean;
    status: ToolHonestStatus;
    statusReasonAr: string | null;
    statusReasonEn: string | null;
  }>
): Promise<ToolConfigRecord | null> {
  await ensureSeededPlatformDefaults();
  const updateFields: Partial<typeof toolConfigs.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.enabled !== undefined) updateFields.enabled = Boolean(patch.enabled);
  if (patch.status === 'working' || patch.status === 'unavailable' || patch.status === 'coming_soon') {
    updateFields.status = patch.status;
  }
  if (patch.statusReasonAr !== undefined) {
    updateFields.statusReasonAr = patch.statusReasonAr ? sanitizePlainText(patch.statusReasonAr, 300) : null;
  }
  if (patch.statusReasonEn !== undefined) {
    updateFields.statusReasonEn = patch.statusReasonEn ? sanitizePlainText(patch.statusReasonEn, 300) : null;
  }

  const updated = await db
    .update(toolConfigs)
    .set(updateFields)
    .where(eq(toolConfigs.id, toolId))
    .returning();
  const r = updated[0];
  if (!r) return null;
  return {
    id: r.id,
    nameAr: r.nameAr,
    nameEn: r.nameEn,
    descriptionAr: r.descriptionAr,
    descriptionEn: r.descriptionEn,
    category: r.category,
    status:
      r.status === 'unavailable' || r.status === 'coming_soon' ? r.status : 'working',
    enabled: r.enabled,
    requiresAuth: r.requiresAuth,
    statusReasonAr: r.statusReasonAr ?? null,
    statusReasonEn: r.statusReasonEn ?? null,
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function recordAuditLog(params: {
  actorUid?: string | null;
  actorEmail?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUid: params.actorUid ?? null,
      actorEmail: params.actorEmail ?? null,
      action: sanitizePlainText(params.action, 80),
      targetType: sanitizePlainText(params.targetType, 60),
      targetId: params.targetId ? sanitizePlainText(params.targetId, 120) : null,
      details: params.details ?? null,
      ipAddress: params.ipAddress ? sanitizePlainText(params.ipAddress, 64) : null,
    });
  } catch (err) {
    console.warn('Failed to write audit log:', err instanceof Error ? err.message : err);
  }
}

export async function listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(Math.max(1, Math.min(200, limit)));

  return rows.map((r) => ({
    id: r.id,
    actorUid: r.actorUid ?? null,
    actorEmail: r.actorEmail ?? null,
    action: r.action,
    targetType: r.targetType,
    targetId: r.targetId ?? null,
    details: r.details ?? null,
    ipAddress: r.ipAddress ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

function isTextReadableMimeOrName(mimeType: string, name: string): boolean {
  const m = mimeType.toLowerCase();
  const ext = name.toLowerCase().split('.').pop() || '';
  if (m.startsWith('text/') || m === 'application/json' || m === 'application/xml') return true;
  return ['txt', 'md', 'markdown', 'json', 'csv', 'ts', 'tsx', 'js', 'jsx', 'py', 'html', 'css', 'sql', 'yml', 'yaml'].includes(
    ext
  );
}

function mapUserFileRow(r: typeof userFiles.$inferSelect): UserFileRecord {
  return {
    id: r.id,
    name: r.name,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    extractedText: r.extractedText ?? null,
    extractionStatus: r.extractionStatus,
    sha256: r.sha256 ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function listUserFiles(uid: string): Promise<UserFileRecord[]> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return [];
  const rows = await db
    .select()
    .from(userFiles)
    .where(eq(userFiles.userId, userRow.id))
    .orderBy(desc(userFiles.createdAt))
    .limit(100);
  return rows.map(mapUserFileRow);
}

export async function createUserFile(
  uid: string,
  email: string,
  input: {
    name: string;
    mimeType?: string;
    sizeBytes?: number;
    dataBase64?: string;
    textContent?: string;
  }
): Promise<UserFileRecord> {
  const { user } = await syncUserAccount({ uid, email });
  const cleanName = sanitizePlainText(input.name, 140) || 'knowledge-note.txt';
  const cleanMime = sanitizePlainText(input.mimeType || 'text/plain', 100) || 'text/plain';

  let extractedText: string | null = null;
  let extractionStatus = 'metadata_only';
  let sha256: string | null = null;
  let computedSize = Math.max(0, Number(input.sizeBytes) || 0);

  if (typeof input.textContent === 'string' && input.textContent.trim()) {
    const cleanText = input.textContent.replace(/\0/g, '').trim().slice(0, 16_000);
    const buf = Buffer.from(cleanText, 'utf8');
    sha256 = createHash('sha256').update(buf).digest('hex');
    computedSize = computedSize || buf.byteLength;
    extractedText = cleanText;
    extractionStatus = 'ready';
  } else if (typeof input.dataBase64 === 'string' && input.dataBase64.trim()) {
    const buf = Buffer.from(input.dataBase64.trim(), 'base64');
    sha256 = createHash('sha256').update(buf).digest('hex');
    computedSize = computedSize || buf.byteLength;
    if (isTextReadableMimeOrName(cleanMime, cleanName)) {
      const decoded = buf.toString('utf8').replace(/\0/g, '').trim().slice(0, 16_000);
      extractedText = decoded || null;
      extractionStatus = decoded ? 'ready' : 'metadata_only';
    }
  }

  const id = `file-${randomUUID()}`;
  const inserted = await db
    .insert(userFiles)
    .values({
      id,
      userId: user.id,
      name: cleanName,
      mimeType: cleanMime,
      sizeBytes: computedSize,
      extractedText,
      extractionStatus,
      sha256,
    })
    .returning();

  return mapUserFileRow(inserted[0]);
}

export async function deleteUserFile(uid: string, fileId: string): Promise<boolean> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return false;
  const existing = await db
    .select({ id: userFiles.id, userId: userFiles.userId })
    .from(userFiles)
    .where(eq(userFiles.id, fileId))
    .limit(1);
  if (!existing[0]) return false;
  assertResourceOwnership(existing[0].userId, userRow.id, 'لا تملك صلاحية حذف هذا الملف.');

  const deleted = await db
    .delete(userFiles)
    .where(and(eq(userFiles.id, fileId), eq(userFiles.userId, userRow.id)))
    .returning({ id: userFiles.id });
  return deleted.length > 0;
}

export async function listAIProjectFiles(uid: string, projectId: string): Promise<UserFileRecord[]> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return [];
  const proj = await db
    .select({ id: aiProjects.id, userId: aiProjects.userId })
    .from(aiProjects)
    .where(eq(aiProjects.id, projectId))
    .limit(1);
  if (!proj[0]) return [];
  assertResourceOwnership(proj[0].userId, userRow.id, 'لا تملك صلاحية عرض ملفات هذا المشروع.');

  const rows = await db
    .select({ file: userFiles })
    .from(projectFiles)
    .innerJoin(userFiles, eq(projectFiles.fileId, userFiles.id))
    .where(and(eq(projectFiles.projectId, projectId), eq(userFiles.userId, userRow.id)))
    .orderBy(desc(projectFiles.createdAt));

  return rows.map((r) => mapUserFileRow(r.file));
}

export async function attachFileToAIProject(
  uid: string,
  projectId: string,
  fileId: string
): Promise<UserFileRecord[] | null> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return null;

  const [proj, fileRow] = await Promise.all([
    db.select({ id: aiProjects.id, userId: aiProjects.userId }).from(aiProjects).where(eq(aiProjects.id, projectId)).limit(1),
    db.select({ id: userFiles.id, userId: userFiles.userId }).from(userFiles).where(eq(userFiles.id, fileId)).limit(1),
  ]);
  if (!proj[0] || !fileRow[0]) return null;
  assertResourceOwnership(proj[0].userId, userRow.id, 'لا تملك صلاحية ربط ملفات بهذا المشروع.');
  assertResourceOwnership(fileRow[0].userId, userRow.id, 'لا تملك صلاحية استخدام هذا الملف.');

  const existingLink = await db
    .select({ id: projectFiles.id })
    .from(projectFiles)
    .where(and(eq(projectFiles.projectId, projectId), eq(projectFiles.fileId, fileId)))
    .limit(1);
  if (!existingLink[0]) {
    await db.insert(projectFiles).values({ projectId, fileId });
  }
  return listAIProjectFiles(uid, projectId);
}

export async function detachFileFromAIProject(
  uid: string,
  projectId: string,
  fileId: string
): Promise<boolean> {
  const userRow = await getUserAccountByUid(uid);
  if (!userRow) return false;
  const proj = await db
    .select({ id: aiProjects.id, userId: aiProjects.userId })
    .from(aiProjects)
    .where(eq(aiProjects.id, projectId))
    .limit(1);
  if (!proj[0]) return false;
  assertResourceOwnership(proj[0].userId, userRow.id, 'لا تملك صلاحية تعديل ملفات هذا المشروع.');

  const deleted = await db
    .delete(projectFiles)
    .where(and(eq(projectFiles.projectId, projectId), eq(projectFiles.fileId, fileId)))
    .returning({ id: projectFiles.id });
  return deleted.length > 0;
}

export { projects };
