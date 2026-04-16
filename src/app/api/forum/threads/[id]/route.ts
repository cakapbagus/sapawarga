import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { forumThread, threadStatusHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth()
    const { id } = await params

    const thread = await db.query.forumThread.findFirst({
      where: eq(forumThread.id, id),
      with: {
        user: { columns: { nama: true } },
        forumComments: {
          with: { user: { columns: { nama: true } } },
          orderBy: (c, { asc }) => [asc(c.createdAt)],
        },
      },
    })

    if (!thread) return apiError('Thread tidak ditemukan', 404)
    return apiResponse(thread)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

const patchSchema = z.object({
  status: z.enum(['open', 'in_progress', 'closed', 'resolved']).optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.forumThread.findFirst({ where: eq(forumThread.id, id) })
    if (!existing) return apiError('Thread tidak ditemukan', 404)

    const body = await req.json()
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const [updated] = await db
      .update(forumThread)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(forumThread.id, id))
      .returning()

    if (parsed.data.status && parsed.data.status !== existing.status) {
      await db.insert(threadStatusHistory).values({
        threadId: id,
        oldStatus: existing.status,
        newStatus: parsed.data.status,
        changedBy: session.user.id,
      })
    }

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
