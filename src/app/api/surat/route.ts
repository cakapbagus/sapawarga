import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { surat, warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and, desc, sql } from 'drizzle-orm'
import { z } from 'zod'

const createSuratSchema = z.object({
  tipe: z.enum(['domisili', 'pengantar', 'keterangan_usaha', 'keterangan_tidak_mampu']),
  // Domisili
  domisiliTujuan: z.string().optional(),
  domisiliDurasi: z.string().optional(),
  // Pengantar
  pengantarDari: z.string().optional(),
  pengantarKeperluan: z.string().optional(),
  // Keterangan Usaha
  usahaJenis: z.string().optional(),
  usahaLokasi: z.string().optional(),
  usahaDurasi: z.string().optional(),
  // Keterangan Tidak Mampu
  tidakMampuTujuan: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    const { searchParams } = new URL(req.url)

    const rtId = searchParams.get('rt_id')
    const status = searchParams.get('status')
    const tipe = searchParams.get('tipe')
    const page = parseInt(searchParams.get('page') ?? '1', 10)
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '20', 10), 100)
    const offset = (page - 1) * limit

    const conditions = []

    const isPengurus = session.user.roles.some((r) =>
      ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
    )

    if (!isPengurus) {
      // Warga only sees their own surat
      if (!session.user.wargaId) return apiError('Forbidden', 403)
      conditions.push(eq(surat.wargaId, session.user.wargaId))
    } else {
      if (rtId) conditions.push(eq(surat.rtId, rtId))
    }

    if (status) conditions.push(eq(surat.status, status as any))
    if (tipe) conditions.push(eq(surat.tipe, tipe as any))

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const [rows, countResult] = await Promise.all([
      db.query.surat.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(surat.createdAt)],
        with: { warga: { columns: { nama: true, nomorRumah: true } } },
      }),
      db.select({ count: sql<number>`count(*)` }).from(surat).where(whereClause),
    ])

    return apiResponse({
      data: rows,
      pagination: { page, limit, total: Number(countResult[0]?.count ?? 0) },
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth()
    if (!session.user.wargaId) return apiError('Hanya warga terdaftar yang bisa ajukan surat', 403)

    const body = await req.json()
    const parsed = createSuratSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const wargaData = await db.query.warga.findFirst({
      where: eq(warga.id, session.user.wargaId),
    })
    if (!wargaData) return apiError('Data warga tidak ditemukan', 404)

    const [newSurat] = await db
      .insert(surat)
      .values({
        wargaId: session.user.wargaId,
        rtId: wargaData.rtId,
        rwId: wargaData.rwId,
        status: 'submitted',
        ...parsed.data,
        tanggalPengajuan: new Date(),
      })
      .returning()

    return apiResponse(newSurat, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
