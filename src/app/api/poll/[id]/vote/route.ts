import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { poll, pollVote } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and } from 'drizzle-orm'
import { z } from 'zod'

const schema = z.object({ jawaban: z.array(z.string()).min(1) })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    const { id } = await params

    const pollData = await db.query.poll.findFirst({ where: eq(poll.id, id) })
    if (!pollData) return apiError('Poll tidak ditemukan', 404)

    const now = new Date()
    if (now < pollData.startAt) return apiError('Voting belum dibuka', 400)
    if (now > pollData.endAt) return apiError('Voting sudah ditutup', 400)
    if (pollData.isDeleted) return apiError('Poll tidak tersedia', 404)

    // Check already voted
    const existing = await db.query.pollVote.findFirst({
      where: and(eq(pollVote.pollId, id), eq(pollVote.userId, session.user.id)),
    })
    if (existing) return apiError('Anda sudah melakukan voting', 409)

    const body = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    // Validate answers against options
    const validOptions = new Set(pollData.opsi)
    for (const ans of parsed.data.jawaban) {
      if (!validOptions.has(ans)) return apiError(`Pilihan "${ans}" tidak valid`, 400)
    }
    if (pollData.tipe === 'single_choice' && parsed.data.jawaban.length > 1) {
      return apiError('Hanya boleh pilih 1 jawaban', 400)
    }

    const [vote] = await db
      .insert(pollVote)
      .values({ pollId: id, userId: session.user.id, jawaban: parsed.data.jawaban })
      .returning()

    return apiResponse(vote, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
