import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { poll, pollVote } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.poll.findFirst({ where: eq(poll.id, id) })
    if (!existing) return apiError('Poll tidak ditemukan', 404)

    // Check if votes exist — soft delete only
    const votes = await db.query.pollVote.findMany({ where: eq(pollVote.pollId, id) })

    if (votes.length > 0) {
      // Soft delete — preserve votes for audit
      await db.update(poll).set({ isDeleted: true, updatedAt: new Date() }).where(eq(poll.id, id))
      return apiResponse({ message: 'Poll di-archive (sudah ada votes, data tetap tersimpan)' })
    }

    // Hard delete if no votes
    await db.delete(poll).where(eq(poll.id, id))
    return apiResponse({ message: 'Poll berhasil dihapus' })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
