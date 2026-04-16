import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rt } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

const updateSchema = z.object({
  nomorRt: z.string().min(1).optional(),
  nama: z.string().min(2).optional(),
})

async function getRtOrFail(id: string) {
  const row = await db.query.rt.findFirst({ where: eq(rt.id, id) })
  if (!row) throw new ApiError('RT tidak ditemukan', 404)
  return row
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'admin', 'ketua_rw')
    const { id } = await params
    const existing = await getRtOrFail(id)

    const isAdmin = session.user.roles.some((r) => r.nama === 'admin')
    if (!isAdmin) {
      const hasRw = session.user.roles.some(
        (r) => r.nama === 'ketua_rw' && r.rwId === existing.rwId
      )
      if (!hasRw) return apiError('Forbidden: bukan RW Anda', 403)
    }

    const body = await req.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400)

    const [updated] = await db
      .update(rt)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(rt.id, id))
      .returning()

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'admin', 'ketua_rw')
    const { id } = await params
    const existing = await getRtOrFail(id)

    const isAdmin = session.user.roles.some((r) => r.nama === 'admin')
    if (!isAdmin) {
      const hasRw = session.user.roles.some(
        (r) => r.nama === 'ketua_rw' && r.rwId === existing.rwId
      )
      if (!hasRw) return apiError('Forbidden: bukan RW Anda', 403)
    }

    await db.delete(rt).where(eq(rt.id, id))
    return apiResponse({ message: 'RT berhasil dihapus' })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
