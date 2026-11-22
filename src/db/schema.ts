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
  title: text('title').notNull().default('محادثة جديدة'),
  modelId: text('model_id').notNull().default('afh-flash'),
  isPinned: boolean('is_pinned').notNull().default(false),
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

export const aiModels = pgTable('ai_models', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  badgeAr: text('badge_ar').notNull().default(''),
  badgeEn: text('badge_en').notNull().default(''),
  capabilities: jsonb('capabilities').$type<AFHCapability[]>().notNull(),
  acceptedMimePrefixes: jsonb('accepted_mime_prefixes').$type<string[]>().notNull(),
  provider: text('provider').$type<AIProviderId>().notNull().default('gemini'),
  providerModel: text('provider_model').notNull().default('gemini-3.1-flash-lite'),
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

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  conversations: many(conversations),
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
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));
