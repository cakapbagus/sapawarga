import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { iuran, iuranHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq, and } from 'drizzle-orm'
import { z } from 'zod'

const schema = z.object({ wargaId: z.string().uuid() })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id: templateId } = await params

    const body = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    // Link all iuran entries from this template to the registered warga
    const iuranRows = await db.query.iuran.findMany({
      where: and(
        eq(iuran.unregisteredTemplateId, templateId),
        eq(iuran.isManualEntry, true)
      ),
    })

    for (const row of iuranRows) {
      await db
        .update(iuran)
        .set({ wargaId: parsed.data.wargaId, updatedAt: new Date() })
        .where(eq(iuran.id, row.id))

      await db.insert(iuranHistory).values({
        iuranId: row.id,
        oldStatus: 'manual_entry_unlinked',
        newStatus: `linked_to_warga:${parsed.data.wargaId}`,
        changedBy: session.user.id,
      })
    }

    return apiResponse({
      message: `${iuranRows.length} iuran berhasil di-link ke warga`,
      linkedCount: iuranRows.length,
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
