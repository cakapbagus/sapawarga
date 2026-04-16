import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core'

export const rw = pgTable('rw', {
  id: uuid('id').defaultRandom().primaryKey(),
  nomorRw: text('nomor_rw').notNull(),
  nama: text('nama').notNull(),
  kelurahan: text('kelurahan').notNull(),
  kecamatan: text('kecamatan').notNull(),
  kota: text('kota').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const rt = pgTable('rt', {
  id: uuid('id').defaultRandom().primaryKey(),
  nomorRt: text('nomor_rt').notNull(),
  nama: text('nama').notNull(),
  rwId: uuid('rw_id').references(() => rw.id, { onDelete: 'cascade' }).notNull(),
  ketuaRtUserId: uuid('ketua_rt_user_id'), // FK to users — set after user table defined
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export type Rw = typeof rw.$inferSelect
export type NewRw = typeof rw.$inferInsert
export type Rt = typeof rt.$inferSelect
export type NewRt = typeof rt.$inferInsert
