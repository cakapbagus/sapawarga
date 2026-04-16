import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rt, rw } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq, and, desc } from 'drizzle-orm'
import { z } from 'zod'

const createSchema = z.object({
  nomorRt: z.string().min(1),
  nama: z.string().min(2),
  rwId: z.string().uuid(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    const { searchParams } = new URL(req.url)
    const rwId = searchParams.get('rw_id')

    const isAdmin = session.user.roles.some((r) => r.nama === 'admin')
    const isKetuaRw = session.user.roles.some((r) => r.nama === 'ketua_rw')

    if (!isAdmin && !isKetuaRw) return apiError('Forbidden', 403)

    // Ketua RW can only see their own RTs
    const allowedRwIds = isAdmin
      ? null
      : session.user.roles.filter((r) => r.nama === 'ketua_rw' && r.rwId).map((r) => r.rwId!)

    const rows = await db.query.rt.findMany({
      where: rwId
        ? eq(rt.rwId, rwId)
        : allowedRwIds
          ? undefined // filter below
          : undefined,
      orderBy: [desc(rt.createdAt)],
      with: { rw: { columns: { nomorRw: true, nama: true } } },
    })

    const filtered = allowedRwIds
      ? rows.filter((r) => allowedRwIds.includes(r.rwId))
      : rows

    return apiResponse(filtered)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'admin', 'ketua_rw')

    const body = await req.json()
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400)

    const isAdmin = session.user.roles.some((r) => r.nama === 'admin')
    if (!isAdmin) {
      // Ketua RW can only create RT for their own RW
      const hasRw = session.user.roles.some(
        (r) => r.nama === 'ketua_rw' && r.rwId === parsed.data.rwId
      )
      if (!hasRw) return apiError('Forbidden: bukan RW Anda', 403)
    }

    const rwExists = await db.query.rw.findFirst({ where: eq(rw.id, parsed.data.rwId) })
    if (!rwExists) return apiError('RW tidak ditemukan', 404)

    const [row] = await db.insert(rt).values(parsed.data).returning()
    return apiResponse(row, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
