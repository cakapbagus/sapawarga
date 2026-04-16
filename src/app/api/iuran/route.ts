import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { iuran, unregisteredWargaTemplate, warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq, and, sql, desc } from 'drizzle-orm'
import { z } from 'zod'

const createIuranSchema = z.object({
  // For registered warga
  wargaId: z.string().uuid().optional(),
  // For unregistered/low-tech
  templateId: z.string().uuid().optional(),
  wargaNama: z.string().optional(),
  wargaAlamat: z.string().optional(),
  wargaNomorRumah: z.string().optional(),
  statusDomisili: z.enum(['tetap', 'kontrak']).optional(),
  // Common fields
  rtId: z.string().uuid(),
  bulan: z.number().int().min(1).max(12),
  tahun: z.number().int().min(2020),
  nominal: z.number().positive(),
  tipe: z.enum(['bulanan', 'insidental']),
  kategori: z.string().optional(),
  status: z.enum(['pending', 'sudah_bayar']).default('pending'),
  tanggalBayar: z.string().optional(),
  keterangan: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    const { searchParams } = new URL(req.url)

    const rtId = searchParams.get('rt_id')
    const bulan = searchParams.get('bulan')
    const tahun = searchParams.get('tahun')
    const status = searchParams.get('status')
    const isManual = searchParams.get('is_manual_entry')
    const wargaId = searchParams.get('warga_id')
    const page = parseInt(searchParams.get('page') ?? '1', 10)
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '50', 10), 100)
    const offset = (page - 1) * limit

    const conditions = []

    if (rtId) conditions.push(eq(iuran.rtId, rtId))
    if (bulan) conditions.push(eq(iuran.bulan, parseInt(bulan)))
    if (tahun) conditions.push(eq(iuran.tahun, parseInt(tahun)))
    if (status) conditions.push(eq(iuran.status, status as any))
    if (isManual !== null) conditions.push(eq(iuran.isManualEntry, isManual === 'true'))
    if (wargaId) conditions.push(eq(iuran.wargaId, wargaId))

    // Scope by role
    if (!session.user.roles.some((r) => r.nama === 'admin' || r.nama === 'ketua_rw')) {
      const rtIds = session.user.roles.filter((r) => r.rtId).map((r) => r.rtId as string)
      if (rtIds.length === 1) {
        conditions.push(eq(iuran.rtId, rtIds[0]))
      } else if (rtIds.length > 1) {
        conditions.push(sql`${iuran.rtId} = ANY(ARRAY[${sql.join(rtIds.map(id => sql`${id}::uuid`), sql`, `)}])`)
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const [rows, countResult] = await Promise.all([
      db.query.iuran.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(iuran.tahun), desc(iuran.bulan), desc(iuran.createdAt)],
        with: {
          warga: { columns: { nama: true, nomorRumah: true } },
        },
      }),
      db.select({ count: sql<number>`count(*)` }).from(iuran).where(whereClause),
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
    return apiError('Internal server error', 500)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')

    const body = await req.json()
    const parsed = createIuranSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const data = parsed.data
    const isManualEntry = !data.wargaId

    // For registered warga: check for duplicate payment
    if (data.wargaId) {
      const existing = await db.query.iuran.findFirst({
        where: and(
          eq(iuran.wargaId, data.wargaId),
          eq(iuran.bulan, data.bulan),
          eq(iuran.tahun, data.tahun),
          eq(iuran.tipe, data.tipe)
        ),
      })
      if (existing) {
        return apiError(
          `Iuran ${data.tipe} untuk warga ini di bulan ${data.bulan}/${data.tahun} sudah tercatat`,
          409
        )
      }
    }

    // For manual entry: check application-level duplicate
    if (isManualEntry && data.wargaNomorRumah) {
      const existing = await db.query.iuran.findFirst({
        where: and(
          eq(iuran.rtId, data.rtId),
          eq(iuran.wargaNomorRumah, data.wargaNomorRumah),
          eq(iuran.bulan, data.bulan),
          eq(iuran.tahun, data.tahun),
          eq(iuran.tipe, data.tipe),
          eq(iuran.isManualEntry, true)
        ),
      })
      if (existing) {
        return apiError(
          `Iuran manual untuk nomor rumah ${data.wargaNomorRumah} di bulan ${data.bulan}/${data.tahun} sudah tercatat`,
          409
        )
      }
    }

    // Auto-create or reuse UnregisteredWargaTemplate for manual entries
    let templateId = data.templateId
    if (isManualEntry && data.wargaNama && data.wargaNomorRumah && !templateId) {
      const existingTemplate = await db.query.unregisteredWargaTemplate.findFirst({
        where: and(
          eq(unregisteredWargaTemplate.rtId, data.rtId),
          eq(unregisteredWargaTemplate.nomorRumah, data.wargaNomorRumah),
          eq(unregisteredWargaTemplate.status, 'aktif')
        ),
      })

      if (existingTemplate) {
        templateId = existingTemplate.id
        // Update last payment date and counter
        await db
          .update(unregisteredWargaTemplate)
          .set({
            lastPaymentDate: new Date(),
            totalPaymentsRecorded: existingTemplate.totalPaymentsRecorded + 1,
            updatedAt: new Date(),
            updatedBy: session.user.id,
          })
          .where(eq(unregisteredWargaTemplate.id, existingTemplate.id))
      } else {
        // Create new template (auto-save)
        const [newTemplate] = await db
          .insert(unregisteredWargaTemplate)
          .values({
            rtId: data.rtId,
            nama: data.wargaNama,
            nomorRumah: data.wargaNomorRumah,
            alamat: data.wargaAlamat ?? '',
            statusDomisili: data.statusDomisili ?? 'tetap',
            lastPaymentDate: new Date(),
            totalPaymentsRecorded: 1,
            createdBy: session.user.id,
          })
          .returning()
        templateId = newTemplate.id
      }
    }

    const [newIuran] = await db
      .insert(iuran)
      .values({
        wargaId: data.wargaId,
        unregisteredTemplateId: templateId,
        wargaNama: data.wargaNama,
        wargaAlamat: data.wargaAlamat,
        wargaNomorRumah: data.wargaNomorRumah,
        isManualEntry,
        rtId: data.rtId,
        bulan: data.bulan,
        tahun: data.tahun,
        nominal: String(data.nominal),
        tipe: data.tipe,
        kategori: data.kategori,
        status: data.status,
        tanggalBayar: data.tanggalBayar ? new Date(data.tanggalBayar) : undefined,
        pencatatUser: session.user.id,
        keterangan: data.keterangan,
      })
      .returning()

    return apiResponse(newIuran, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    console.error(err)
    return apiError('Internal server error', 500)
  }
}
