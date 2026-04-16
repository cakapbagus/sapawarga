import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { iuran, warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and, sql, sum } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  try {
    await requireAuth()

    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')
    const bulan = searchParams.get('bulan')
    const tahun = searchParams.get('tahun')

    if (!rtId || !bulan || !tahun) {
      return apiError('rt_id, bulan, dan tahun wajib diisi', 400)
    }

    const conditions = [
      eq(iuran.rtId, rtId),
      eq(iuran.bulan, parseInt(bulan)),
      eq(iuran.tahun, parseInt(tahun)),
    ]

    const rows = await db.query.iuran.findMany({
      where: and(...conditions),
      with: { warga: { columns: { nama: true, nomorRumah: true, alamat: true } } },
    })

    const sudahBayar = rows.filter((r) => r.status === 'sudah_bayar')
    const belumBayar = rows.filter((r) => r.status === 'pending')

    const totalPemasukan = sudahBayar.reduce((sum, r) => sum + parseFloat(r.nominal), 0)
    const totalPending = belumBayar.reduce((sum, r) => sum + parseFloat(r.nominal), 0)

    const byKategori = rows.reduce(
      (acc, r) => {
        const kat = r.kategori ?? 'Umum'
        if (!acc[kat]) acc[kat] = { total: 0, count: 0 }
        acc[kat].total += parseFloat(r.nominal)
        acc[kat].count++
        return acc
      },
      {} as Record<string, { total: number; count: number }>
    )

    return apiResponse({
      bulan: parseInt(bulan),
      tahun: parseInt(tahun),
      rtId,
      summary: {
        totalPemasukan,
        totalPending,
        jumlahSudahBayar: sudahBayar.length,
        jumlahBelumBayar: belumBayar.length,
        persentasePembayaran:
          rows.length > 0 ? Math.round((sudahBayar.length / rows.length) * 100) : 0,
      },
      byKategori,
      details: rows,
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
