import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.warga.findFirst({ where: eq(warga.id, id) })
    if (!existing) return apiError('Warga tidak ditemukan', 404)
    if (existing.statusAktif === 'aktif') return apiError('Warga sudah aktif', 400)

    const [updated] = await db
      .update(warga)
      .set({ statusAktif: 'aktif', updatedBy: session.user.id, updatedAt: new Date() })
      .where(eq(warga.id, id))
      .returning()

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
