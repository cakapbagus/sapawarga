import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga, iuran, surat, forumThread, unregisteredWargaTemplate } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and, sql, count, gte } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')

    const now = new Date()
    const bulan = now.getMonth() + 1
    const tahun = now.getFullYear()
    const firstOfMonth = new Date(tahun, bulan - 1, 1)

    // Build RT filter
    const rtFilter = rtId
      ? [eq(warga.rtId, rtId)]
      : session.user.roles
            .filter((r) => r.rtId)
            .map((r) => eq(warga.rtId, r.rtId as string))

    const rtIdValue = rtId ?? session.user.roles.find((r) => r.rtId)?.rtId

    // 1. Total warga aktif
    const [wargaCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(warga)
      .where(
        and(
          eq(warga.statusAktif, 'aktif'),
          rtIdValue ? eq(warga.rtId, rtIdValue) : sql`1=1`
        )
      )

    // 2. Iuran bulan ini
    const iuranBulanIni = await db.query.iuran.findMany({
      where: and(
        eq(iuran.bulan, bulan),
        eq(iuran.tahun, tahun),
        rtIdValue ? eq(iuran.rtId, rtIdValue) : sql`1=1`
      ),
    })
    const sudahBayar = iuranBulanIni.filter((i) => i.status === 'sudah_bayar').length
    const belumBayar = iuranBulanIni.filter((i) => i.status === 'pending').length

    // 3. Saldo kas (total sudah_bayar bulan ini - simple approximation)
    const saldoKas = iuranBulanIni
      .filter((i) => i.status === 'sudah_bayar')
      .reduce((sum, i) => sum + parseFloat(i.nominal), 0)

    // 4. Surat pending
    const [suratPending] = await db
      .select({ count: sql<number>`count(*)` })
      .from(surat)
      .where(
        and(
          eq(surat.status, 'submitted'),
          rtIdValue ? eq(surat.rtId, rtIdValue) : sql`1=1`
        )
      )

    // 5. Forum open
    const [forumOpen] = await db
      .select({ count: sql<number>`count(*)` })
      .from(forumThread)
      .where(
        and(
          sql`${forumThread.status} IN ('open', 'in_progress')`,
          rtIdValue ? eq(forumThread.rtId, rtIdValue) : sql`1=1`
        )
      )

    // 6. Warga baru bulan ini
    const [wargaBaru] = await db
      .select({ count: sql<number>`count(*)` })
      .from(warga)
      .where(
        and(
          gte(warga.createdAt, firstOfMonth),
          rtIdValue ? eq(warga.rtId, rtIdValue) : sql`1=1`
        )
      )

    // 7. Template inactive alert (> 3 bulan tidak bayar)
    const threeMonthsAgo = new Date()
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)
    const [templateAlert] = await db
      .select({ count: sql<number>`count(*)` })
      .from(unregisteredWargaTemplate)
      .where(
        and(
          eq(unregisteredWargaTemplate.status, 'aktif'),
          rtIdValue ? eq(unregisteredWargaTemplate.rtId, rtIdValue) : sql`1=1`,
          sql`${unregisteredWargaTemplate.lastPaymentDate} < ${threeMonthsAgo.toISOString()}`
        )
      )

    return apiResponse({
      totalWargaAktif: Number(wargaCount?.count ?? 0),
      iuranBulanIni: {
        sudahBayar,
        belumBayar,
        total: iuranBulanIni.length,
        persentase: iuranBulanIni.length > 0 ? Math.round((sudahBayar / iuranBulanIni.length) * 100) : 0,
      },
      saldoKasRt: saldoKas,
      suratPending: Number(suratPending?.count ?? 0),
      forumOpen: Number(forumOpen?.count ?? 0),
      wargaBaruBulanIni: Number(wargaBaru?.count ?? 0),
      templateInactiveAlert: Number(templateAlert?.count ?? 0),
    })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    console.error(err)
    return apiError('Internal server error', 500)
  }
}
