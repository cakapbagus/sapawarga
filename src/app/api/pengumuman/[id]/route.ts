import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { pengumuman } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth()
    const { id } = await params
    const row = await db.query.pengumuman.findFirst({
      where: eq(pengumuman.id, id),
      with: { pengurus: { columns: { nama: true } } },
    })
    if (!row) return apiError('Pengumuman tidak ditemukan', 404)
    return apiResponse(row)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

const patchSchema = z.object({
  judul: z.string().optional(),
  isi: z.string().optional(),
  kategori: z.enum(['penting', 'umum', 'event']).optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const body = await req.json()
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const [updated] = await db
      .update(pengumuman)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(pengumuman.id, id))
      .returning()

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params
    await db.delete(pengumuman).where(eq(pengumuman.id, id))
    return apiResponse({ message: 'Pengumuman dihapus' })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
