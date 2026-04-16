import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { pengumuman } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq, and, sql, count } from 'drizzle-orm'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.pengumuman.findFirst({ where: eq(pengumuman.id, id) })
    if (!existing) return apiError('Pengumuman tidak ditemukan', 404)

    if (!existing.isPinned) {
      // Check max 2 pinned
      const pinnedCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(pengumuman)
        .where(and(eq(pengumuman.rwId, existing.rwId), eq(pengumuman.isPinned, true)))

      if (Number(pinnedCount[0]?.count ?? 0) >= 2) {
        return apiError('Maksimal 2 pengumuman bisa di-pin. Unpin salah satu terlebih dahulu.', 400)
      }
    }

    const [updated] = await db
      .update(pengumuman)
      .set({ isPinned: !existing.isPinned, updatedAt: new Date() })
      .where(eq(pengumuman.id, id))
      .returning()

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
