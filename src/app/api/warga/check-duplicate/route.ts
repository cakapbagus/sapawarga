import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and, ne, sql } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  try {
    await requireAuth()

    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')
    const nomorRumah = searchParams.get('nomor_rumah')
    const excludeId = searchParams.get('exclude_id')

    if (!rtId || !nomorRumah) {
      return apiError('rt_id dan nomor_rumah wajib diisi', 400)
    }

    const conditions = [
      eq(warga.rtId, rtId),
      eq(warga.nomorRumah, nomorRumah),
      eq(warga.statusAktif, 'aktif'),
      sql`(${warga.multiKkStatus} IS NULL OR ${warga.multiKkStatus} = 'approved')`,
    ]

    if (excludeId) {
      conditions.push(ne(warga.id, excludeId))
    }

    const existing = await db.query.warga.findFirst({
      where: and(...conditions),
    })

    if (!existing) {
      return apiResponse({ isDuplicate: false })
    }

    return apiResponse({
      isDuplicate: true,
      conflictingWarga: {
        id: existing.id,
        nama: existing.nama,
        nomorKk: existing.nomorKk,
        statusAktif: existing.statusAktif,
        statusDomisili: existing.statusDomisili,
      },
      message: `Rumah nomor ${nomorRumah} sudah terdaftar atas nama ${existing.nama} (KK: ${existing.nomorKk}). Duplikasi tidak diizinkan.`,
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
