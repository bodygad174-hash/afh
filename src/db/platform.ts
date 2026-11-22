import { and, asc, count, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiModels,
  conversations,
  messages,
  projects,
  providerSettings,
  usageLogs,
  users,
} from './schema.ts';
import {
  DEFAULT_AFH_MODEL_SEEDS,
  isAdminEmail,
  sanitizeModelForPublic,
  SUPPORTED_PROVIDERS,
} from '../utils/modelRegistry.ts';
import type {
  AccountUsageSummary,
  AdminAIModelConfig,
  AdminOverviewData,
  AdminProviderStatus,
  AdminUserRecord,
  AIModelInfo,
  AIProviderId,
  ChatMessage,
  ChatSession,
} from '../types/studio.ts';

let seedPromise: Promise<void> | null = null;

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
              baseUrl: p.provider === 'openai_compat' ? process.env.OPENAI_COMPAT_BASE_URL || null : null,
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

  return modelRows.map((m) => {
    const provEnabled = providerEnabledMap.get(m.provider) ?? true;
    const configured = provEnabled && isProviderConfiguredFn(m.provider);
    return {
      id: m.id,
      name: m.name,
      badgeAr: m.badgeAr,
      badgeEn: m.badgeEn,
      capabilities: m.capabilities,
      acceptedMimePrefixes: m.acceptedMimePrefixes,
      provider: m.provider,
      providerModel: m.providerModel,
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

  const existing = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, session.id))
    .limit(1);

  if (existing[0]) {
    if (existing[0].userId !== user.id) {
      throw new Error('Unauthorized conversation access');
    }
    await db
      .update(conversations)
      .set({
        title: (session.title || 'محادثة جديدة').slice(0, 140),
        modelId: session.modelId || 'afh-flash',
        isPinned: Boolean(session.isPinned),
        updatedAt: new Date(),
      })
      .where(and(eq(conversations.id, session.id), eq(conversations.userId, user.id)));
  } else {
    await db.insert(conversations).values({
      id: session.id,
      userId: user.id,
      title: (session.title || 'محادثة جديدة').slice(0, 140),
      modelId: session.modelId || 'afh-flash',
      isPinned: Boolean(session.isPinned),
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

  const providers: AdminProviderStatus[] = providerRows.map((p) => ({
    provider: p.provider,
    displayName: p.displayName,
    configured: isProviderConfiguredFn(p.provider),
    enabled: p.enabled,
    defaultModel: p.defaultModel,
    baseUrl: p.baseUrl,
  }));

  const modelsWithStats: AdminAIModelConfig[] = modelsList.map((m) => ({
    ...m,
    requestsCount: modelStatsMap.get(m.id)?.total ?? 0,
    errorsCount: modelStatsMap.get(m.id)?.errors ?? 0,
  }));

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

export async function updateAdminProviderSetting(
  provider: AIProviderId,
  patch: Partial<{ enabled: boolean; defaultModel: string; baseUrl: string | null }>
) {
  await ensureSeededPlatformDefaults();
  const updateFields: Partial<typeof providerSettings.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.enabled !== undefined) updateFields.enabled = Boolean(patch.enabled);
  if (patch.defaultModel !== undefined) updateFields.defaultModel = patch.defaultModel.trim();
  if (patch.baseUrl !== undefined) updateFields.baseUrl = patch.baseUrl ? patch.baseUrl.trim() : null;

  const updated = await db
    .update(providerSettings)
    .set(updateFields)
    .where(eq(providerSettings.provider, provider))
    .returning();
  return updated[0] ?? null;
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

export { projects };
