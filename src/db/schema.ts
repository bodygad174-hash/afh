import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  AFHCapability,
  AIProviderId,
  GroundingSource,
  ProjectState,
} from '../types/studio.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  role: text('role').notNull().default('user'),
  isSuspended: boolean('is_suspended').notNull().default(false),
  preferredLanguage: text('preferred_language').notNull().default('ar'),
  dailyQuotaLimit: integer('daily_quota_limit').notNull().default(250),
  monthlyQuotaLimit: integer('monthly_quota_limit').notNull().default(5000),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSettings = pgTable('user_settings', {
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .primaryKey(),
  language: text('language').notNull().default('ar'),
  theme: text('theme').notNull().default('dark'),
  density: text('density').notNull().default('comfortable'),
  defaultWorkspace: text('default_workspace').notNull().default('home'),
  defaultModel: text('default_model').notNull().default('afh-flash'),
  accentColor: text('accent_color').notNull().default('#00D5FF'),
  streamingEnabled: boolean('streaming_enabled').notNull().default(true),
  enterToSend: boolean('enter_to_send').notNull().default(true),
  memoryEnabled: boolean('memory_enabled').notNull().default(true),
  temporaryChatDefault: boolean('temporary_chat_default').notNull().default(false),
  preferredVoiceProvider: text('preferred_voice_provider').notNull().default('gemini'),
  preferredGeminiVoice: text('preferred_gemini_voice').notNull().default('Charon'),
  settingsJson: jsonb('settings_json').$type<Record<string, unknown>>(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiProjects = pgTable('ai_projects', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  systemPrompt: text('system_prompt').notNull().default(''),
  defaultModelId: text('default_model_id').notNull().default('afh-flash'),
  color: text('color').notNull().default('#1677FF'),
  isArchived: boolean('is_archived').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  aspectRatio: text('aspect_ratio').notNull().default('9:16'),
  videoStyle: text('video_style').notNull().default('whiteboard'),
  sceneCount: integer('scene_count').notNull().default(1),
  projectData: jsonb('project_data').$type<ProjectState>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const conversations = pgTable('conversations', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  projectId: text('project_id').references(() => aiProjects.id, { onDelete: 'set null' }),
  title: text('title').notNull().default('محادثة جديدة'),
  modelId: text('model_id').notNull().default('afh-flash'),
  isPinned: boolean('is_pinned').notNull().default(false),
  isArchived: boolean('is_archived').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id')
    .references(() => conversations.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull().default(''),
  modelId: text('model_id'),
  attachmentsMeta: jsonb('attachments_meta')
    .$type<Array<{ id: string; name: string; mimeType: string; sizeBytes: number }>>(),
  groundingUrls: jsonb('grounding_urls').$type<GroundingSource[]>(),
  error: text('error'),
  feedback: text('feedback'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userFiles = pgTable('user_files', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  extractedText: text('extracted_text'),
  extractionStatus: text('extraction_status').notNull().default('ready'),
  sha256: text('sha256'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projectFiles = pgTable('project_files', {
  id: serial('id').primaryKey(),
  projectId: text('project_id')
    .references(() => aiProjects.id, { onDelete: 'cascade' })
    .notNull(),
  fileId: text('file_id')
    .references(() => userFiles.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const memories = pgTable('memories', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  content: text('content').notNull(),
  category: text('category').notNull().default('preference'),
  isEnabled: boolean('is_enabled').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const savedPrompts = pgTable('saved_prompts', {
  id: text('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull().default('general'),
  language: text('language').notNull().default('ar'),
  isGlobal: boolean('is_global').notNull().default(false),
  usageCount: integer('usage_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const toolConfigs = pgTable('tool_configs', {
  id: text('id').primaryKey(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  descriptionAr: text('description_ar').notNull(),
  descriptionEn: text('description_en').notNull(),
  category: text('category').notNull().default('assistant'),
  status: text('status').notNull().default('working'),
  enabled: boolean('enabled').notNull().default(true),
  requiresAuth: boolean('requires_auth').notNull().default(false),
  statusReasonAr: text('status_reason_ar'),
  statusReasonEn: text('status_reason_en'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid'),
  actorEmail: text('actor_email'),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id'),
  details: jsonb('details').$type<Record<string, unknown>>(),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiModels = pgTable('ai_models', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  badgeAr: text('badge_ar').notNull().default(''),
  badgeEn: text('badge_en').notNull().default(''),
  capabilities: jsonb('capabilities').$type<AFHCapability[]>().notNull(),
  acceptedMimePrefixes: jsonb('accepted_mime_prefixes').$type<string[]>().notNull(),
  provider: text('provider').$type<AIProviderId>().notNull().default('gemini'),
  providerModel: text('provider_model').notNull().default('gemini-3.1-flash-lite'),
  fallbackModelId: text('fallback_model_id'),
  maxContextTokens: integer('max_context_tokens').notNull().default(128000),
  isPaidProvider: boolean('is_paid_provider').notNull().default(false),
  enabled: boolean('enabled').notNull().default(true),
  tier: text('tier').notNull().default('free'),
  isDefault: boolean('is_default').notNull().default(false),
  dailyLimit: integer('daily_limit').notNull().default(200),
  monthlyLimit: integer('monthly_limit').notNull().default(4000),
  sortOrder: integer('sort_order').notNull().default(1),
  descriptionAr: text('description_ar').notNull().default(''),
  descriptionEn: text('description_en').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const providerSettings = pgTable('provider_settings', {
  provider: text('provider').$type<AIProviderId>().primaryKey(),
  displayName: text('display_name').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  defaultModel: text('default_model').notNull(),
  baseUrl: text('base_url'),
  encryptedApiKey: text('encrypted_api_key'),
  keyLast4: text('key_last4'),
  priority: integer('priority').notNull().default(10),
  healthStatus: text('health_status').notNull().default('unknown'),
  lastCheckedAt: timestamp('last_checked_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usageLogs = pgTable('usage_logs', {
  id: serial('id').primaryKey(),
  uid: text('uid'),
  modelId: text('model_id').notNull(),
  provider: text('provider').notNull(),
  endpoint: text('endpoint').notNull(),
  statusCode: integer('status_code').notNull().default(200),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  settings: one(userSettings, {
    fields: [users.id],
    references: [userSettings.userId],
  }),
  projects: many(projects),
  aiProjects: many(aiProjects),
  conversations: many(conversations),
  files: many(userFiles),
  memories: many(memories),
  savedPrompts: many(savedPrompts),
}));

export const aiProjectsRelations = relations(aiProjects, ({ one, many }) => ({
  author: one(users, {
    fields: [aiProjects.userId],
    references: [users.id],
  }),
  conversations: many(conversations),
  files: many(projectFiles),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
  author: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  author: one(users, {
    fields: [conversations.userId],
    references: [users.id],
  }),
  aiProject: one(aiProjects, {
    fields: [conversations.projectId],
    references: [aiProjects.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

export const userFilesRelations = relations(userFiles, ({ one, many }) => ({
  author: one(users, {
    fields: [userFiles.userId],
    references: [users.id],
  }),
  projectLinks: many(projectFiles),
}));

export const projectFilesRelations = relations(projectFiles, ({ one }) => ({
  project: one(aiProjects, {
    fields: [projectFiles.projectId],
    references: [aiProjects.id],
  }),
  file: one(userFiles, {
    fields: [projectFiles.fileId],
    references: [userFiles.id],
  }),
}));
