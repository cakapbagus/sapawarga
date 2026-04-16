import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  index,
  json,
} from 'drizzle-orm/pg-core'
import { rt } from './rw-rt'
import { warga } from './warga'
import { users } from './user'

export const unregisteredWargaTemplate = pgTable(
  'unregistered_warga_template',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    rtId: uuid('rt_id')
      .references(() => rt.id, { onDelete: 'cascade' })
      .notNull(),
    nama: text('nama').notNull(),
    nomorRumah: text('nomor_rumah').notNull(),
    alamat: text('alamat').notNull(),
    statusDomisili: text('status_domisili', {
      enum: ['tetap', 'kontrak'],
    }).notNull(),
    status: text('status', { enum: ['aktif', 'inactive', 'archived'] })
      .default('aktif')
      .notNull(),
    lastPaymentDate: timestamp('last_payment_date'),
    totalPaymentsRecorded: integer('total_payments_recorded').default(0).notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    updatedBy: uuid('updated_by').references(() => users.id),
  },
  (table) => [index('idx_template_rt_status').on(table.rtId, table.status)]
)

export const unregisteredWargaTemplateHistory = pgTable(
  'unregistered_warga_template_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    templateId: uuid('template_id')
      .references(() => unregisteredWargaTemplate.id, { onDelete: 'cascade' })
      .notNull(),
    oldData: json('old_data'),
    newData: json('new_data'),
    changedBy: uuid('changed_by').references(() => users.id),
    changedAt: timestamp('changed_at').defaultNow().notNull(),
    action: text('action', {
      enum: ['CREATE', 'UPDATE', 'ARCHIVE', 'DELETE'],
    }).notNull(),
  }
)

export const iuran = pgTable(
  'iuran',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    wargaId: uuid('warga_id').references(() => warga.id, { onDelete: 'set null' }),
    unregisteredTemplateId: uuid('unregistered_template_id').references(
      () => unregisteredWargaTemplate.id,
      { onDelete: 'set null' }
    ),
    wargaNama: text('warga_nama'),
    wargaAlamat: text('warga_alamat'),
    wargaNomorRumah: text('warga_nomor_rumah'),
    isManualEntry: boolean('is_manual_entry').default(false).notNull(),
    rtId: uuid('rt_id')
      .references(() => rt.id, { onDelete: 'cascade' })
      .notNull(),
    bulan: integer('bulan').notNull(), // 1-12
    tahun: integer('tahun').notNull(),
    nominal: numeric('nominal', { precision: 15, scale: 2 }).notNull(),
    tipe: text('tipe', { enum: ['bulanan', 'insidental'] }).notNull(),
    kategori: text('kategori'),
    status: text('status', { enum: ['pending', 'sudah_bayar'] })
      .default('pending')
      .notNull(),
    tanggalBayar: timestamp('tanggal_bayar'),
    pencatatUser: uuid('pencatat_user').references(() => users.id),
    keterangan: text('keterangan'),
    linkedFromManualId: uuid('linked_from_manual_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_iuran_warga_bulan').on(table.wargaId, table.bulan, table.tahun),
    index('idx_iuran_rt_bulan').on(table.rtId, table.bulan, table.tahun),
    index('idx_iuran_status').on(table.status),
  ]
)

// NOTE: The unique index for double-payment prevention must be created via raw SQL:
// CREATE UNIQUE INDEX idx_iuran_no_double ON iuran (warga_id, bulan, tahun, tipe) WHERE warga_id IS NOT NULL;

export const iuranHistory = pgTable('iuran_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  iuranId: uuid('iuran_id')
    .references(() => iuran.id, { onDelete: 'cascade' })
    .notNull(),
  oldStatus: text('old_status'),
  newStatus: text('new_status').notNull(),
  changedBy: uuid('changed_by').references(() => users.id),
  changedAt: timestamp('changed_at').defaultNow().notNull(),
})

export type Iuran = typeof iuran.$inferSelect
export type NewIuran = typeof iuran.$inferInsert
export type UnregisteredWargaTemplate = typeof unregisteredWargaTemplate.$inferSelect
export type NewUnregisteredWargaTemplate = typeof unregisteredWargaTemplate.$inferInsert
