import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { iuran, iuranHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

const schema = z.object({ wargaId: z.string().uuid() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.iuran.findFirst({ where: eq(iuran.id, id) })
    if (!existing) return apiError('Iuran tidak ditemukan', 404)
    if (!existing.isManualEntry) return apiError('Hanya manual entry yang bisa di-link', 400)

    const body = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const [updated] = await db
      .update(iuran)
      .set({
        wargaId: parsed.data.wargaId,
        linkedFromManualId: existing.id,
        updatedAt: new Date(),
      })
      .where(eq(iuran.id, id))
      .returning()

    await db.insert(iuranHistory).values({
      iuranId: id,
      oldStatus: 'manual_entry',
      newStatus: `linked_to_warga:${parsed.data.wargaId}`,
      changedBy: session.user.id,
    })

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
