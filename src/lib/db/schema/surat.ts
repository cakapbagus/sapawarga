import { pgTable, uuid, text, timestamp, index } from 'drizzle-orm/pg-core'
import { warga } from './warga'
import { users } from './user'
import { rt, rw } from './rw-rt'

export const surat = pgTable(
  'surat',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    wargaId: uuid('warga_id')
      .references(() => warga.id, { onDelete: 'cascade' })
      .notNull(),
    rtId: uuid('rt_id')
      .references(() => rt.id)
      .notNull(),
    rwId: uuid('rw_id').references(() => rw.id).notNull(),
    tipe: text('tipe', {
      enum: ['domisili', 'pengantar', 'keterangan_usaha', 'keterangan_tidak_mampu'],
    }).notNull(),
    status: text('status', {
      enum: ['draft', 'submitted', 'review', 'approved', 'rejected', 'ready_print'],
    })
      .default('draft')
      .notNull(),
    nomorSurat: text('nomor_surat').unique(),
    tanggalPengajuan: timestamp('tanggal_pengajuan').defaultNow(),
    tanggalApproval: timestamp('tanggal_approval'),

    // Domisili fields
    domisiliTujuan: text('domisili_tujuan'),
    domisiliDurasi: text('domisili_durasi'),

    // Pengantar fields
    pengantarDari: text('pengantar_dari'),
    pengantarKeperluan: text('pengantar_keperluan'),

    // Keterangan Usaha fields
    usahaJenis: text('usaha_jenis'),
    usahaLokasi: text('usaha_lokasi'),
    usahaDurasi: text('usaha_durasi'),

    // Keterangan Tidak Mampu fields
    tidakMampuTujuan: text('tidak_mampu_tujuan'),

    alasanReject: text('alasan_reject'),
    filePdf: text('file_pdf'), // Cloudinary URL
    approvedBy: uuid('approved_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_surat_warga').on(table.wargaId),
    index('idx_surat_status').on(table.status),
    index('idx_surat_rt_status').on(table.rtId, table.status),
  ]
)

export const suratHistory = pgTable('surat_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  suratId: uuid('surat_id')
    .references(() => surat.id, { onDelete: 'cascade' })
    .notNull(),
  oldStatus: text('old_status'),
  newStatus: text('new_status').notNull(),
  changedBy: uuid('changed_by').references(() => users.id),
  changedAt: timestamp('changed_at').defaultNow().notNull(),
  keterangan: text('keterangan'),
})

// Counter for auto-generating nomor surat (reset yearly)
export const suratCounter = pgTable('surat_counter', {
  id: uuid('id').defaultRandom().primaryKey(),
  rtId: uuid('rt_id').references(() => rt.id).notNull(),
  tipe: text('tipe', {
    enum: ['domisili', 'pengantar', 'keterangan_usaha', 'keterangan_tidak_mampu'],
  }).notNull(),
  tahun: text('tahun').notNull(),
  lastCounter: text('last_counter').default('0').notNull(),
})

export type Surat = typeof surat.$inferSelect
export type NewSurat = typeof surat.$inferInsert
