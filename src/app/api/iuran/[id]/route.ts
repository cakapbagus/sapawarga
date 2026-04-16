import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { iuran, iuranHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

const patchSchema = z.object({
  status: z.enum(['pending', 'sudah_bayar']),
  tanggalBayar: z.string().optional(),
  keterangan: z.string().optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.iuran.findFirst({ where: eq(iuran.id, id) })
    if (!existing) return apiError('Iuran tidak ditemukan', 404)

    const body = await req.json()
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const data = parsed.data

    const [updated] = await db
      .update(iuran)
      .set({
        status: data.status,
        tanggalBayar: data.tanggalBayar ? new Date(data.tanggalBayar) : existing.tanggalBayar,
        keterangan: data.keterangan ?? existing.keterangan,
        updatedAt: new Date(),
      })
      .where(eq(iuran.id, id))
      .returning()

    // Record history
    await db.insert(iuranHistory).values({
      iuranId: id,
      oldStatus: existing.status,
      newStatus: data.status,
      changedBy: session.user.id,
    })

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
