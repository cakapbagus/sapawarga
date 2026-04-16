import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { unregisteredWargaTemplate } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  try {
    await requireAuth()
    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')
    const status = searchParams.get('status') ?? 'aktif'

    const conditions = [eq(unregisteredWargaTemplate.status, status as any)]
    if (rtId) conditions.push(eq(unregisteredWargaTemplate.rtId, rtId))

    const templates = await db.query.unregisteredWargaTemplate.findMany({
      where: and(...conditions),
      orderBy: (t, { asc }) => [asc(t.nama)],
    })

    return apiResponse(templates)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
