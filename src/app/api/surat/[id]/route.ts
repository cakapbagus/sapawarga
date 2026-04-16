import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { surat } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    const { id } = await params

    const row = await db.query.surat.findFirst({
      where: eq(surat.id, id),
      with: {
        warga: true,
        suratHistory: { orderBy: (h, { desc }) => [desc(h.changedAt)] },
      },
    })

    if (!row) return apiError('Surat tidak ditemukan', 404)

    // Access check
    const isPengurus = session.user.roles.some((r) =>
      ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
    )
    if (!isPengurus && row.wargaId !== session.user.wargaId) {
      return apiError('Forbidden', 403)
    }

    return apiResponse(row)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
