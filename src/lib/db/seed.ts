import 'dotenv/config'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { sql } from 'drizzle-orm'
import * as schema from './schema'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'

function encryptNIK(nik: string): string {
  const KEY_HEX = process.env.NIK_ENCRYPTION_KEY!
  if (!KEY_HEX || KEY_HEX.length !== 64) throw new Error('NIK_ENCRYPTION_KEY must be 64-char hex')
  const key = Buffer.from(KEY_HEX, 'hex')
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv)
  const encrypted = Buffer.concat([cipher.update(nik, 'utf8'), cipher.final()])
  return `${iv.toString('hex')}:${encrypted.toString('hex')}`
}

function hashNIK(nik: string): string {
  const HMAC_SECRET = process.env.NIK_HMAC_SECRET!
  if (!HMAC_SECRET) throw new Error('NIK_HMAC_SECRET is not set')
  return crypto.createHmac('sha256', HMAC_SECRET).update(nik).digest('hex')
}

const sqlClient = neon(process.env.DATABASE_URL!)
const db = drizzle(sqlClient, { schema })

async function seed() {
  console.log('🌱 Seeding database...')

  // Create partial unique indexes (not supported natively in Drizzle)
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_warga_active_address
    ON warga (rt_id, nomor_rumah)
    WHERE status_aktif = 'aktif' AND (multi_kk_status IS NULL OR multi_kk_status = 'approved')
  `)

  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_iuran_no_double
    ON iuran (warga_id, bulan, tahun, tipe)
    WHERE warga_id IS NOT NULL
  `)

  console.log('✅ Partial indexes created')

  // Create 2 RW
  const [rw1] = await db
    .insert(schema.rw)
    .values({
      nomorRw: '001',
      nama: 'RW 01',
      kelurahan: 'Kelurahan Contoh',
      kecamatan: 'Kecamatan Contoh',
      kota: 'Kota Contoh',
    })
    .returning()
    .onConflictDoNothing()

  const [rw2] = await db
    .insert(schema.rw)
    .values({
      nomorRw: '002',
      nama: 'RW 02',
      kelurahan: 'Kelurahan Contoh',
      kecamatan: 'Kecamatan Contoh',
      kota: 'Kota Contoh',
    })
    .returning()
    .onConflictDoNothing()

  console.log('✅ RW created')

  // Create 4 RT per RW
  const rtValues = []
  for (const rwData of [rw1, rw2]) {
    if (!rwData) continue
    for (let i = 1; i <= 4; i++) {
      rtValues.push({
        nomorRt: String(i).padStart(3, '0'),
        nama: `RT ${String(i).padStart(2, '0')} RW ${rwData.nomorRw}`,
        rwId: rwData.id,
      })
    }
  }

  const createdRts = await db.insert(schema.rt).values(rtValues).returning().onConflictDoNothing()
  console.log(`✅ ${createdRts.length} RT created`)

  // Create admin user
  const adminPassword = bcrypt.hashSync('Admin@123456', 12)
  const [adminUser] = await db
    .insert(schema.users)
    .values({
      username: 'admin',
      email: 'admin@sapawarga.id',
      passwordHash: adminPassword,
      nama: 'Super Admin',
      status: 'active',
    })
    .returning()
    .onConflictDoNothing()

  if (adminUser) {
    await db.insert(schema.role).values({
      userId: adminUser.id,
      nama: 'admin',
    }).onConflictDoNothing()
    console.log('✅ Super Admin: admin / Admin@123456')
  }

  // Create 10 dummy warga at RT 01 RW 01
  if (createdRts.length > 0) {
    const firstRt = createdRts[0]
    const firstRw = rw1!

    const dummyWarga = [
      { nik: '3271010101800001', nama: 'Ahmad Fauzi', nomorKk: '3271010101800001', alamat: 'Jl. Mawar No. 1 RT 01 RW 01', nomorRumah: '1', noTelepon: '08111000001', jumlahAnggota: 4 },
      { nik: '3271010101850002', nama: 'Siti Rahayu', nomorKk: '3271010101850002', alamat: 'Jl. Mawar No. 2 RT 01 RW 01', nomorRumah: '2', noTelepon: '08111000002', jumlahAnggota: 3 },
      { nik: '3271010101780003', nama: 'Budi Santoso', nomorKk: '3271010101780003', alamat: 'Jl. Mawar No. 3 RT 01 RW 01', nomorRumah: '3', noTelepon: '08111000003', jumlahAnggota: 5 },
      { nik: '3271010101900004', nama: 'Dewi Lestari', nomorKk: '3271010101900004', alamat: 'Jl. Mawar No. 4 RT 01 RW 01', nomorRumah: '4', noTelepon: '08111000004', jumlahAnggota: 2 },
      { nik: '3271010101820005', nama: 'Hendra Wijaya', nomorKk: '3271010101820005', alamat: 'Jl. Mawar No. 5 RT 01 RW 01', nomorRumah: '5', noTelepon: '08111000005', jumlahAnggota: 4 },
      { nik: '3271010101750006', nama: 'Rina Marlina', nomorKk: '3271010101750006', alamat: 'Jl. Melati No. 1 RT 01 RW 01', nomorRumah: '6', noTelepon: '08111000006', jumlahAnggota: 3 },
      { nik: '3271010101880007', nama: 'Yusuf Hakim', nomorKk: '3271010101880007', alamat: 'Jl. Melati No. 2 RT 01 RW 01', nomorRumah: '7', noTelepon: '08111000007', jumlahAnggota: 6 },
      { nik: '3271010101950008', nama: 'Nurul Hidayah', nomorKk: '3271010101950008', alamat: 'Jl. Melati No. 3 RT 01 RW 01', nomorRumah: '8', noTelepon: '08111000008', jumlahAnggota: 2 },
      { nik: '3271010101830009', nama: 'Rudi Hartono', nomorKk: '3271010101830009', alamat: 'Jl. Melati No. 4 RT 01 RW 01', nomorRumah: 'B1', noTelepon: '08111000009', jumlahAnggota: 3 },
      { nik: '3271010101870010', nama: 'Sri Mulyani', nomorKk: '3271010101870010', alamat: 'Jl. Melati No. 5 RT 01 RW 01', nomorRumah: 'B2', noTelepon: '08111000010', jumlahAnggota: 5 },
    ]

    const wargaInserts = dummyWarga.map((w) => ({
      nikEncrypted: encryptNIK(w.nik),
      nikHash: hashNIK(w.nik),
      nama: w.nama,
      nomorKk: w.nomorKk,
      alamat: w.alamat,
      nomorRumah: w.nomorRumah,
      statusAktif: 'aktif' as const,
      statusDomisili: 'tetap' as const,
      noTelepon: w.noTelepon,
      rtId: firstRt.id,
      rwId: firstRw.id,
      kepalaKeluarga: true,
      jumlahAnggota: w.jumlahAnggota,
    }))

    const createdWarga = await db.insert(schema.warga).values(wargaInserts).returning().onConflictDoNothing()
    console.log(`✅ ${createdWarga.length} warga dummy created at RT 01 RW 01`)

    // Create ketua RT user account
    const pengurusPassword = bcrypt.hashSync('Pengurus@123', 12)
    const [pengurusUser] = await db.insert(schema.users).values({
      username: 'ketua.rt01',
      email: 'ketua.rt01@sapawarga.id',
      passwordHash: pengurusPassword,
      nama: 'Ketua RT 01',
      status: 'active',
    }).returning().onConflictDoNothing()
    if (pengurusUser) {
      await db.insert(schema.role).values({
        userId: pengurusUser.id,
        nama: 'ketua_rt',
        rtId: firstRt.id,
        rwId: firstRt.rwId,
      }).onConflictDoNothing()
      console.log('✅ Ketua RT: ketua.rt01 / Pengurus@123')
    }

    // Create user accounts for the first 3 warga
    const wargaPasswords = ['Warga@001', 'Warga@002', 'Warga@003']
    for (let i = 0; i < Math.min(3, createdWarga.length); i++) {
      const w = createdWarga[i]
      const hash = bcrypt.hashSync(wargaPasswords[i], 12)
      const username = `warga${i + 1}`
      const [u] = await db.insert(schema.users).values({
        username,
        passwordHash: hash,
        nama: w.nama,
        status: 'active',
        wargaId: w.id,
      }).returning().onConflictDoNothing()
      if (u) {
        await db.insert(schema.role).values({ userId: u.id, nama: 'warga', rtId: firstRt.id, rwId: firstRw.id }).onConflictDoNothing()
        console.log(`✅ User warga: ${username} / ${wargaPasswords[i]} (${w.nama})`)
      }
    }
  }

  console.log('🎉 Seeding complete!')
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err)
  process.exit(1)
})
