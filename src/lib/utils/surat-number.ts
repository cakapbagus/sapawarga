import { db } from '@/lib/db'
import { suratCounter, rt, rw } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'

const KODE_TIPE: Record<string, string> = {
  domisili: 'DOM',
  pengantar: 'PEN',
  keterangan_usaha: 'KUS',
  keterangan_tidak_mampu: 'KTM',
}

/**
 * Generate nomor surat with format: RT01-RW02-DOM-001-2026
 * Auto-increments per (rt_id, tipe, tahun), resets every Jan 1.
 */
export async function generateNomorSurat(
  rtId: string,
  tipe: string
): Promise<string> {
  const tahun = String(new Date().getFullYear())
  const kode = KODE_TIPE[tipe] ?? 'XXX'

  // Get RT + RW info
  const rtData = await db.query.rt.findFirst({ where: eq(rt.id, rtId) })
  if (!rtData) throw new Error('RT not found')

  const rwData = await db.query.rw.findFirst({ where: eq(rw.id, rtData.rwId) })
  if (!rwData) throw new Error('RW not found')

  // Find or create counter
  let counter = await db.query.suratCounter.findFirst({
    where: and(
      eq(suratCounter.rtId, rtId),
      eq(suratCounter.tipe, tipe as any),
      eq(suratCounter.tahun, tahun)
    ),
  })

  let nextNum: number

  if (!counter) {
    await db.insert(suratCounter).values({
      rtId,
      tipe: tipe as any,
      tahun,
      lastCounter: '1',
    })
    nextNum = 1
  } else {
    nextNum = parseInt(counter.lastCounter, 10) + 1
    await db
      .update(suratCounter)
      .set({ lastCounter: String(nextNum) })
      .where(eq(suratCounter.id, counter.id))
  }

  const nomorUrut = String(nextNum).padStart(3, '0')
  const nomorRt = rtData.nomorRt.padStart(2, '0')
  const nomorRw = rwData.nomorRw.padStart(2, '0')

  return `RT${nomorRt}-RW${nomorRw}-${kode}-${nomorUrut}-${tahun}`
}
