import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and, sql } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  try {
    await requireAuth()

    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')
    const nomorRumah = searchParams.get('nomor_rumah')

    if (!rtId || !nomorRumah) {
      return apiError('rt_id dan nomor_rumah wajib diisi', 400)
    }

    const existing = await db.query.warga.findMany({
      where: and(
        eq(warga.rtId, rtId),
        eq(warga.nomorRumah, nomorRumah),
        eq(warga.statusAktif, 'aktif')
      ),
    })

    const uniqueKks = [...new Set(existing.map((w) => w.nomorKk))]

    return apiResponse({
      count: uniqueKks.length,
      existingKkList: uniqueKks,
      canAddMore: uniqueKks.length < 2,
      requiresApproval: uniqueKks.length >= 1,
      message:
        uniqueKks.length === 0
          ? 'Tidak ada KK di rumah ini'
          : uniqueKks.length === 1
            ? 'Sudah ada 1 KK, penambahan KK ke-2 memerlukan approval Admin RW'
            : 'Sudah ada 2 KK, tidak boleh ditambah lagi',
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
