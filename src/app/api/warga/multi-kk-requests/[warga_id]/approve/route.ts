import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ warga_id: string }> }
) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rw', 'admin')
    const { warga_id } = await params

    const [updated] = await db
      .update(warga)
      .set({
        multiKkStatus: 'approved',
        multiKkApprovedBy: session.user.id,
        multiKkApprovedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(warga.id, warga_id))
      .returning()

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
