import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { pengumuman } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq, and, or, desc, sql } from 'drizzle-orm'
import { z } from 'zod'

const createSchema = z.object({
  judul: z.string().min(5).max(200),
  isi: z.string().min(10),
  kategori: z.enum(['penting', 'umum', 'event']),
  target: z.enum(['rt', 'rw']),
  rtId: z.string().uuid().optional(),
  rwId: z.string().uuid(),
  attachments: z.array(z.string()).optional().default([]),
})

export async function GET(req: NextRequest) {
  try {
    await requireAuth()
    const { searchParams } = new URL(req.url)

    const rtId = searchParams.get('rt_id')
    const rwId = searchParams.get('rw_id')
    const kategori = searchParams.get('kategori')
    const page = parseInt(searchParams.get('page') ?? '1', 10)
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '20', 10), 100)
    const offset = (page - 1) * limit

    const conditions = []
    if (rtId) conditions.push(eq(pengumuman.rtId, rtId))
    if (rwId) conditions.push(eq(pengumuman.rwId, rwId))
    if (kategori) conditions.push(eq(pengumuman.kategori, kategori as any))

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const [rows, countResult] = await Promise.all([
      db.query.pengumuman.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(pengumuman.isPinned), desc(pengumuman.publishedAt)],
        with: { pengurus: { columns: { nama: true } } },
      }),
      db.select({ count: sql<number>`count(*)` }).from(pengumuman).where(whereClause),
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
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')

    const body = await req.json()
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const [row] = await db
      .insert(pengumuman)
      .values({ pengurusId: session.user.id, ...parsed.data })
      .returning()

    return apiResponse(row, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
