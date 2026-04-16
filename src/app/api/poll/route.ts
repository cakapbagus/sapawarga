import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { poll } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq, and, desc, sql } from 'drizzle-orm'
import { z } from 'zod'

const createSchema = z.object({
  pertanyaan: z.string().min(5),
  tipe: z.enum(['single_choice', 'multiple_choice']),
  opsi: z.array(z.string().min(1)).min(2).max(5),
  rtId: z.string().uuid(),
  startAt: z.string(),
  endAt: z.string(),
  isPrivateResult: z.boolean().default(false),
})

export async function GET(req: NextRequest) {
  try {
    await requireAuth()
    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')

    const conditions = [eq(poll.isDeleted, false)]
    if (rtId) conditions.push(eq(poll.rtId, rtId))

    const rows = await db.query.poll.findMany({
      where: and(...conditions),
      orderBy: [desc(poll.createdAt)],
      with: { pengurus: { columns: { nama: true } } },
    })

    return apiResponse(rows)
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
      .insert(poll)
      .values({
        pengurusId: session.user.id,
        pertanyaan: parsed.data.pertanyaan,
        tipe: parsed.data.tipe,
        opsi: parsed.data.opsi,
        rtId: parsed.data.rtId,
        startAt: new Date(parsed.data.startAt),
        endAt: new Date(parsed.data.endAt),
        isPrivateResult: parsed.data.isPrivateResult,
      })
      .returning()

    return apiResponse(row, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
