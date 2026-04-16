import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { surat, suratHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

const schema = z.object({ alasan: z.string().min(5) })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.surat.findFirst({ where: eq(surat.id, id) })
    if (!existing) return apiError('Surat tidak ditemukan', 404)

    const body = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return apiError('Alasan penolakan wajib diisi (min 5 karakter)', 400)

    const [updated] = await db
      .update(surat)
      .set({
        status: 'rejected',
        alasanReject: parsed.data.alasan,
        updatedAt: new Date(),
      })
      .where(eq(surat.id, id))
      .returning()

    await db.insert(suratHistory).values({
      suratId: id,
      oldStatus: existing.status,
      newStatus: 'rejected',
      changedBy: session.user.id,
      keterangan: parsed.data.alasan,
    })

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
