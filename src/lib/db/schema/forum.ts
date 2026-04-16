import { pgTable, uuid, text, timestamp, boolean, json, index } from 'drizzle-orm/pg-core'
import { warga } from './warga'
import { users } from './user'
import { rt } from './rw-rt'

export const forumThread = pgTable(
  'forum_thread',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    wargaId: uuid('warga_id').references(() => warga.id, { onDelete: 'set null' }),
    userId: uuid('user_id').references(() => users.id).notNull(),
    rtId: uuid('rt_id')
      .references(() => rt.id, { onDelete: 'cascade' })
      .notNull(),
    judul: text('judul').notNull(),
    deskripsi: text('deskripsi').notNull(),
    kategori: text('kategori', {
      enum: ['laporan_masalah', 'saran', 'krisis'],
    }).notNull(),
    urgency: text('urgency', { enum: ['low', 'medium', 'high'] })
      .default('low')
      .notNull(),
    status: text('status', {
      enum: ['open', 'in_progress', 'closed', 'resolved'],
    })
      .default('open')
      .notNull(),
    isLocked: boolean('is_locked').default(false).notNull(),
    attachments: json('attachments').$type<string[]>().default([]),
    lockedBy: uuid('locked_by').references(() => users.id),
    lockedAt: timestamp('locked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_forum_rt_status').on(table.rtId, table.status),
    index('idx_forum_kategori').on(table.kategori),
  ]
)

export const forumComment = pgTable('forum_comment', {
  id: uuid('id').defaultRandom().primaryKey(),
  threadId: uuid('thread_id')
    .references(() => forumThread.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  isi: text('isi').notNull(),
  attachments: json('attachments').$type<string[]>().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const threadStatusHistory = pgTable('thread_status_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  threadId: uuid('thread_id')
    .references(() => forumThread.id, { onDelete: 'cascade' })
    .notNull(),
  oldStatus: text('old_status'),
  newStatus: text('new_status').notNull(),
  changedBy: uuid('changed_by').references(() => users.id),
  changedAt: timestamp('changed_at').defaultNow().notNull(),
})

export type ForumThread = typeof forumThread.$inferSelect
export type NewForumThread = typeof forumThread.$inferInsert
export type ForumComment = typeof forumComment.$inferSelect
export type NewForumComment = typeof forumComment.$inferInsert
