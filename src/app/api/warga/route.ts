import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga, rt, users } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { encryptNIK, hashNIK } from '@/lib/utils/crypto'
import { eq, and, or, ilike, sql } from 'drizzle-orm'
import { z } from 'zod'

const createWargaSchema = z.object({
  nik: z.string().length(16, 'NIK harus 16 digit').regex(/^\d+$/, 'NIK harus berupa angka'),
  nama: z.string().min(2),
  nomorKk: z.string().min(16).max(16),
  alamat: z.string().min(5),
  nomorRumah: z.string().min(1),
  blok: z.string().optional(),
  statusDomisili: z.enum(['tetap', 'kontrak']),
  noTelepon: z.string().optional(),
  rtId: z.string().uuid(),
  kepalaKeluarga: z.boolean().default(true),
  jumlahAnggota: z.number().int().min(1).default(1),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    const { searchParams } = new URL(req.url)

    const rtId = searchParams.get('rt_id')
    const rwId = searchParams.get('rw_id')
    const search = searchParams.get('search')
    const status = searchParams.get('status')
    const statusDomisili = searchParams.get('status_domisili')
    const page = parseInt(searchParams.get('page') ?? '1', 10)
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '50', 10), 100)
    const offset = (page - 1) * limit

    const conditions = []

    // Scope by role
    if (!session.user.roles.some((r) => r.nama === 'admin' || r.nama === 'ketua_rw')) {
      const rtIds = session.user.roles
        .filter((r) => r.rtId)
        .map((r) => r.rtId as string)
      if (rtIds.length > 0) {
        conditions.push(sql`${warga.rtId} = ANY(ARRAY[${sql.join(rtIds.map(id => sql`${id}::uuid`), sql`, `)}])`)
      }
    }

    if (rtId) conditions.push(eq(warga.rtId, rtId))
    if (rwId) conditions.push(eq(warga.rwId, rwId))
    if (status) conditions.push(eq(warga.statusAktif, status as any))
    if (statusDomisili) conditions.push(eq(warga.statusDomisili, statusDomisili as any))
    if (search) {
      conditions.push(
        or(
          ilike(warga.nama, `%${search}%`),
          ilike(warga.nomorRumah, `%${search}%`),
          ilike(warga.nomorKk, `%${search}%`)
        )!
      )
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const [rows, countResult] = await Promise.all([
      db.query.warga.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: (w, { asc }) => [asc(w.nama)],
        with: {
          rt: true,
          user: { columns: { id: true, username: true, status: true } },
        },
      }),
      db.select({ count: sql<number>`count(*)` }).from(warga).where(whereClause),
    ])

    return apiResponse({
      data: rows,
      pagination: {
        page,
        limit,
        total: Number(countResult[0]?.count ?? 0),
        totalPages: Math.ceil(Number(countResult[0]?.count ?? 0) / limit),
      },
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    console.error(err)
    return apiError('Internal server error', 500)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')

    const body = await req.json()
    const parsed = createWargaSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const data = parsed.data

    // Check duplicate address
    const existing = await db.query.warga.findFirst({
      where: and(
        eq(warga.rtId, data.rtId),
        eq(warga.nomorRumah, data.nomorRumah),
        eq(warga.statusAktif, 'aktif'),
        sql`(${warga.multiKkStatus} IS NULL OR ${warga.multiKkStatus} = 'approved')`
      ),
    })

    if (existing) {
      return apiError(
        `Rumah nomor ${data.nomorRumah} sudah terdaftar atas nama ${existing.nama}. Duplikasi tidak diizinkan.`,
        409,
        { existingWargaId: existing.id, existingWargaNama: existing.nama }
      )
    }

    // Check NIK uniqueness via hash
    const nikHash = hashNIK(data.nik)
    const existingNik = await db.query.warga.findFirst({
      where: eq(warga.nikHash, nikHash),
    })
    if (existingNik) {
      return apiError('NIK sudah terdaftar di sistem', 409)
    }

    // Get RT to find RW
    const rtData = await db.query.rt.findFirst({ where: eq(rt.id, data.rtId) })
    if (!rtData) return apiError('RT tidak ditemukan', 404)

    const nikEncrypted = encryptNIK(data.nik)

    const [newWarga] = await db
      .insert(warga)
      .values({
        nikEncrypted,
        nikHash,
        nama: data.nama,
        nomorKk: data.nomorKk,
        alamat: data.alamat,
        nomorRumah: data.nomorRumah,
        blok: data.blok,
        statusDomisili: data.statusDomisili,
        noTelepon: data.noTelepon,
        rtId: data.rtId,
        rwId: rtData.rwId,
        kepalaKeluarga: data.kepalaKeluarga,
        jumlahAnggota: data.jumlahAnggota,
        updatedBy: session.user.id,
      })
      .returning()

    return apiResponse(newWarga, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    console.error(err)
    return apiError('Internal server error', 500)
  }
}
