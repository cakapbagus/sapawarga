import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { forumThread } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const [updated] = await db
      .update(forumThread)
      .set({
        isLocked: true,
        lockedBy: session.user.id,
        lockedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(forumThread.id, id))
      .returning()

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
