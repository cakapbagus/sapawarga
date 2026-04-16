import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rw } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

const updateSchema = z.object({
  nomorRw: z.string().min(1).optional(),
  nama: z.string().min(2).optional(),
  kelurahan: z.string().min(2).optional(),
  kecamatan: z.string().min(2).optional(),
  kota: z.string().min(2).optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'admin')
    const { id } = await params

    const existing = await db.query.rw.findFirst({ where: eq(rw.id, id) })
    if (!existing) return apiError('RW tidak ditemukan', 404)

    const body = await req.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400)

    const [updated] = await db
      .update(rw)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(rw.id, id))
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
    await requireRole(session, 'admin')
    const { id } = await params

    const existing = await db.query.rw.findFirst({ where: eq(rw.id, id) })
    if (!existing) return apiError('RW tidak ditemukan', 404)

    await db.delete(rw).where(eq(rw.id, id))
    return apiResponse({ message: 'RW berhasil dihapus' })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
