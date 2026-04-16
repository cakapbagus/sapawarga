import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rw', 'admin')

    const pending = await db.query.warga.findMany({
      where: eq(warga.multiKkStatus, 'pending_approval'),
      with: { rt: { with: { rw: true } } },
    })

    return apiResponse(pending)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
