import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { forumThread, warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and, desc, sql } from 'drizzle-orm'
import { z } from 'zod'

const createSchema = z.object({
  rtId: z.string().uuid(),
  judul: z.string().min(5).max(200),
  deskripsi: z.string().min(10),
  kategori: z.enum(['laporan_masalah', 'saran', 'krisis']),
  urgency: z.enum(['low', 'medium', 'high']).default('low'),
  attachments: z.array(z.string()).optional().default([]),
})

export async function GET(req: NextRequest) {
  try {
    await requireAuth()
    const { searchParams } = new URL(req.url)

    const rtId = searchParams.get('rt_id')
    const status = searchParams.get('status')
    const kategori = searchParams.get('kategori')
    const page = parseInt(searchParams.get('page') ?? '1', 10)
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '20', 10), 100)
    const offset = (page - 1) * limit

    const conditions = []
    if (rtId) conditions.push(eq(forumThread.rtId, rtId))
    if (status) conditions.push(eq(forumThread.status, status as any))
    if (kategori) conditions.push(eq(forumThread.kategori, kategori as any))

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    const [rows, countResult] = await Promise.all([
      db.query.forumThread.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(forumThread.createdAt)],
        with: { user: { columns: { nama: true } } },
      }),
      db.select({ count: sql<number>`count(*)` }).from(forumThread).where(whereClause),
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
    const body = await req.json()
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const [thread] = await db
      .insert(forumThread)
      .values({
        userId: session.user.id,
        wargaId: session.user.wargaId,
        ...parsed.data,
      })
      .returning()

    return apiResponse(thread, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
