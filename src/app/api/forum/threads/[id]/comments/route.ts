import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { forumComment, forumThread } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, asc } from 'drizzle-orm'
import { z } from 'zod'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth()
    const { id } = await params

    const comments = await db.query.forumComment.findMany({
      where: eq(forumComment.threadId, id),
      orderBy: [asc(forumComment.createdAt)],
      with: { user: { columns: { nama: true } } },
    })

    return apiResponse(comments)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

const schema = z.object({
  isi: z.string().min(1).max(5000),
  attachments: z.array(z.string()).optional().default([]),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    const { id } = await params

    const thread = await db.query.forumThread.findFirst({ where: eq(forumThread.id, id) })
    if (!thread) return apiError('Thread tidak ditemukan', 404)
    if (thread.isLocked) return apiError('Thread sudah dikunci, tidak bisa reply', 403)

    const body = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const [comment] = await db
      .insert(forumComment)
      .values({ threadId: id, userId: session.user.id, ...parsed.data })
      .returning()

    return apiResponse(comment, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
