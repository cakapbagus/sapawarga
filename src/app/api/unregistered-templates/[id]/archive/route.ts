import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { unregisteredWargaTemplate, unregisteredWargaTemplateHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const [updated] = await db
      .update(unregisteredWargaTemplate)
      .set({ status: 'archived', updatedAt: new Date(), updatedBy: session.user.id })
      .where(eq(unregisteredWargaTemplate.id, id))
      .returning()

    await db.insert(unregisteredWargaTemplateHistory).values({
      templateId: id,
      oldData: { status: 'aktif' } as any,
      newData: { status: 'archived' } as any,
      changedBy: session.user.id,
      action: 'ARCHIVE',
    })

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
