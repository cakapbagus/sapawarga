import { pgTable, uuid, text, timestamp, boolean, json, index } from 'drizzle-orm/pg-core'
import { users } from './user'
import { rt, rw } from './rw-rt'

export const pengumuman = pgTable(
  'pengumuman',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pengurusId: uuid('pengurus_id').references(() => users.id).notNull(),
    judul: text('judul').notNull(),
    isi: text('isi').notNull(), // Rich HTML
    kategori: text('kategori', { enum: ['penting', 'umum', 'event'] }).notNull(),
    target: text('target', { enum: ['rt', 'rw'] }).notNull(),
    rtId: uuid('rt_id').references(() => rt.id, { onDelete: 'cascade' }),
    rwId: uuid('rw_id').references(() => rw.id, { onDelete: 'cascade' }).notNull(),
    isPinned: boolean('is_pinned').default(false).notNull(),
    attachments: json('attachments').$type<string[]>().default([]),
    publishedAt: timestamp('published_at').defaultNow(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_pengumuman_rt').on(table.rtId),
    index('idx_pengumuman_rw').on(table.rwId),
    index('idx_pengumuman_pinned').on(table.isPinned),
  ]
)

export type Pengumuman = typeof pengumuman.$inferSelect
export type NewPengumuman = typeof pengumuman.$inferInsert
