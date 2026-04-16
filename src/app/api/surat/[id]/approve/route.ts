import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { surat, suratHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { generateNomorSurat } from '@/lib/utils/surat-number'
import { eq } from 'drizzle-orm'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.surat.findFirst({ where: eq(surat.id, id) })
    if (!existing) return apiError('Surat tidak ditemukan', 404)
    if (existing.status === 'approved' || existing.status === 'ready_print') {
      return apiError('Surat sudah disetujui', 400)
    }

    const nomorSurat = await generateNomorSurat(existing.rtId, existing.tipe)

    const [updated] = await db
      .update(surat)
      .set({
        status: 'approved',
        nomorSurat,
        tanggalApproval: new Date(),
        approvedBy: session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(surat.id, id))
      .returning()

    await db.insert(suratHistory).values({
      suratId: id,
      oldStatus: existing.status,
      newStatus: 'approved',
      changedBy: session.user.id,
      keterangan: `Disetujui, nomor surat: ${nomorSurat}`,
    })

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
