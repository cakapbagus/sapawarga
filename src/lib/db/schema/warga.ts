import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  index,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { rt, rw } from './rw-rt'
import { users } from './user'

export const warga = pgTable(
  'warga',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    nikEncrypted: text('nik_encrypted').notNull(), // AES-256-CBC
    nikHash: text('nik_hash').notNull(), // HMAC-SHA256, for duplicate checks
    nama: text('nama').notNull(),
    nomorKk: text('nomor_kk').notNull(),
    alamat: text('alamat').notNull(),
    nomorRumah: text('nomor_rumah').notNull(),
    blok: text('blok'),
    statusAktif: text('status_aktif', { enum: ['aktif', 'non-aktif'] })
      .default('aktif')
      .notNull(),
    statusDomisili: text('status_domisili', {
      enum: ['tetap', 'kontrak'],
    }).notNull(),
    noTelepon: text('no_telepon'),
    foto: text('foto'), // Cloudinary URL
    rtId: uuid('rt_id')
      .references(() => rt.id, { onDelete: 'cascade' })
      .notNull(),
    rwId: uuid('rw_id')
      .references(() => rw.id, { onDelete: 'cascade' })
      .notNull(),
    kepalaKeluarga: boolean('kepala_keluarga').default(false).notNull(),
    jumlahAnggota: integer('jumlah_anggota').default(1).notNull(),
    dokumenKtp: text('dokumen_ktp'), // Cloudinary URL
    dokumenKk: text('dokumen_kk'), // Cloudinary URL
    // Multi-KK support (max 2 KK per address)
    multiKkStatus: text('multi_kk_status', {
      enum: ['approved', 'pending_approval', 'rejected'],
    }),
    multiKkApprovedBy: uuid('multi_kk_approved_by').references(() => users.id),
    multiKkApprovedAt: timestamp('multi_kk_approved_at'),
    updatedBy: uuid('updated_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_warga_nik_hash').on(table.nikHash),
    index('idx_warga_rt_nomor_rumah').on(table.rtId, table.nomorRumah),
    index('idx_warga_rt_status').on(table.rtId, table.statusAktif),
  ]
)

// NOTE: The partial unique index must be created via raw SQL in migration:
// CREATE UNIQUE INDEX idx_warga_active_address ON warga (rt_id, nomor_rumah)
// WHERE status_aktif = 'aktif' AND (multi_kk_status IS NULL OR multi_kk_status = 'approved');

export const keluarga = pgTable('keluarga', {
  id: uuid('id').defaultRandom().primaryKey(),
  nomorKk: text('nomor_kk').notNull().unique(),
  kepalaKeluargaId: uuid('kepala_keluarga_id')
    .references(() => warga.id)
    .notNull(),
  wilayahRt: text('wilayah_rt'),
  jumlahAnggota: integer('jumlah_anggota').default(1).notNull(),
  status: text('status', { enum: ['aktif', 'pindah', 'expired'] })
    .default('aktif')
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const anggotaKeluarga = pgTable('anggota_keluarga', {
  id: uuid('id').defaultRandom().primaryKey(),
  keluargaId: uuid('keluarga_id')
    .references(() => keluarga.id, { onDelete: 'cascade' })
    .notNull(),
  nama: text('nama').notNull(),
  nikEncrypted: text('nik_encrypted'), // AES-256-CBC
  nikHash: text('nik_hash'), // HMAC-SHA256
  tempatLahir: text('tempat_lahir'),
  tanggalLahir: timestamp('tanggal_lahir'),
  jenisKelamin: text('jenis_kelamin', { enum: ['L', 'P'] }).notNull(),
  hubunganKeluarga: text('hubungan_keluarga', {
    enum: ['Kepala Keluarga', 'Istri/Suami', 'Anak', 'Orang Tua', 'Mertua', 'Lainnya'],
  }).notNull(),
  isPregnant: boolean('is_pregnant'), // nullable, only for P
  isBreastfeeding: boolean('is_breastfeeding'), // nullable, only for P
  foto: text('foto'), // Cloudinary URL
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export type Warga = typeof warga.$inferSelect
export type NewWarga = typeof warga.$inferInsert
export type Keluarga = typeof keluarga.$inferSelect
export type NewKeluarga = typeof keluarga.$inferInsert
export type AnggotaKeluarga = typeof anggotaKeluarga.$inferSelect
export type NewAnggotaKeluarga = typeof anggotaKeluarga.$inferInsert
