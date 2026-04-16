import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { poll, pollVote } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and } from 'drizzle-orm'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    const { id } = await params

    const pollData = await db.query.poll.findFirst({ where: eq(poll.id, id) })
    if (!pollData) return apiError('Poll tidak ditemukan', 404)

    const now = new Date()
    const isEnded = now > pollData.endAt
    const isPengurus = session.user.roles.some((r) =>
      ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
    )

    // If private result and not ended, only pengurus can see
    if (pollData.isPrivateResult && !isEnded && !isPengurus) {
      return apiError('Hasil voting belum bisa dilihat sebelum voting berakhir', 403)
    }

    const votes = await db.query.pollVote.findMany({ where: eq(pollVote.pollId, id) })

    // Count results per option
    const results = pollData.opsi.reduce(
      (acc, opsi) => {
        acc[opsi] = 0
        return acc
      },
      {} as Record<string, number>
    )

    for (const vote of votes) {
      for (const ans of vote.jawaban) {
        if (results[ans] !== undefined) {
          results[ans]++
        }
      }
    }

    return apiResponse({
      poll: pollData,
      totalVoters: votes.length,
      results,
      isEnded,
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
