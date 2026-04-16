import { NextRequest } from 'next/server'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { db } from '@/lib/db'
import { iuran } from '@/lib/db/schema'
import { eq, and, desc, sql } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  try {
    await requireAuth()
    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')

    const now = new Date()
    const bulan = now.getMonth() + 1
    const tahun = now.getFullYear()

    const conditions = [eq(iuran.bulan, bulan), eq(iuran.tahun, tahun), eq(iuran.status, 'sudah_bayar')]
    if (rtId) conditions.push(eq(iuran.rtId, rtId))

    // Top pembayar (highest nominal)
    const topIuran = await db.query.iuran.findMany({
      where: and(...conditions),
      orderBy: [desc(sql`CAST(${iuran.nominal} AS NUMERIC)`)],
      limit: 5,
      with: { warga: { columns: { nama: true, nomorRumah: true } } },
    })

    return apiResponse({ topPembayar: topIuran })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
