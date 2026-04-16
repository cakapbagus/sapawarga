import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { rw } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq, desc } from 'drizzle-orm'
import { z } from 'zod'

const createSchema = z.object({
  nomorRw: z.string().min(1),
  nama: z.string().min(2),
  kelurahan: z.string().min(2),
  kecamatan: z.string().min(2),
  kota: z.string().min(2),
})

export async function GET() {
  try {
    await requireAuth()
    const rows = await db.query.rw.findMany({ orderBy: [desc(rw.createdAt)] })
    return apiResponse(rows)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'admin')

    const body = await req.json()
    const parsed = createSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400)

    const [row] = await db.insert(rw).values(parsed.data).returning()
    return apiResponse(row, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
