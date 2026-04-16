import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga, rt, users, role } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { decryptNIK, encryptNIK, hashNIK } from '@/lib/utils/crypto'
import { eq, and, ne, sql } from 'drizzle-orm'
import { z } from 'zod'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth()
    const { id } = await params

    const row = await db.query.warga.findFirst({
      where: eq(warga.id, id),
      with: {
        rt: { with: { rw: true } },
        user: { columns: { id: true, username: true, status: true, lastLogin: true } },
      },
    })

    if (!row) return apiError('Warga tidak ditemukan', 404)

    // Decrypt NIK for authorized display
    const decryptedNik = decryptNIK(row.nikEncrypted)

    return apiResponse({ ...row, nik: decryptedNik, nikEncrypted: undefined, nikHash: undefined })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

const patchSchema = z.object({
  nama: z.string().min(2).optional(),
  alamat: z.string().min(5).optional(),
  noTelepon: z.string().optional(),
  nomorRumah: z.string().optional(),
  rtId: z.string().uuid().optional(),
  statusAktif: z.enum(['aktif', 'non-aktif']).optional(),
  statusDomisili: z.enum(['tetap', 'kontrak']).optional(),
  jumlahAnggota: z.number().int().min(1).optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    const { id } = await params

    const existing = await db.query.warga.findFirst({ where: eq(warga.id, id) })
    if (!existing) return apiError('Warga tidak ditemukan', 404)

    const isPengurus = session.user.roles.some((r) =>
      ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
    )
    const isSelf = session.user.wargaId === id

    if (!isPengurus && !isSelf) {
      return apiError('Forbidden', 403)
    }

    const body = await req.json()
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const data = parsed.data

    // Warga can only update certain fields
    if (!isPengurus) {
      const allowedFields: (keyof typeof data)[] = ['nama', 'noTelepon', 'alamat']
      for (const key of Object.keys(data) as (keyof typeof data)[]) {
        if (!allowedFields.includes(key)) {
          return apiError(`Field ${key} tidak boleh diubah oleh warga`, 403)
        }
      }
    }

    // If rtId is being changed, verify caller has permission and resolve rwId
    let newRwId: string | undefined
    if (data.rtId && data.rtId !== existing.rtId) {
      const isAdminOrKetuaRw = session.user.roles.some((r) => r.nama === 'admin' || r.nama === 'ketua_rw')
      if (!isAdminOrKetuaRw) return apiError('Hanya admin atau ketua RW yang dapat memindahkan warga ke RT lain', 403)

      const rtData = await db.query.rt.findFirst({ where: eq(rt.id, data.rtId) })
      if (!rtData) return apiError('RT tidak ditemukan', 404)
      newRwId = rtData.rwId
    }

    // Duplicate address check — use new rtId if being changed
    const checkRtId = data.rtId ?? existing.rtId
    const checkNomorRumah = data.nomorRumah ?? existing.nomorRumah
    if (data.rtId !== existing.rtId || (data.nomorRumah && data.nomorRumah !== existing.nomorRumah)) {
      const duplicate = await db.query.warga.findFirst({
        where: and(
          eq(warga.rtId, checkRtId),
          eq(warga.nomorRumah, checkNomorRumah),
          eq(warga.statusAktif, 'aktif'),
          ne(warga.id, id),
          sql`(${warga.multiKkStatus} IS NULL OR ${warga.multiKkStatus} = 'approved')`
        ),
      })
      if (duplicate) {
        return apiError(`Rumah nomor ${checkNomorRumah} sudah terdaftar atas nama ${duplicate.nama}`, 409)
      }
    }

    const { rtId: _rtId, ...restData } = data
    const [updated] = await db
      .update(warga)
      .set({
        ...restData,
        ...(data.rtId ? { rtId: data.rtId } : {}),
        ...(newRwId ? { rwId: newRwId } : {}),
        updatedBy: session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(warga.id, id))
      .returning()

    return apiResponse(updated)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params
    const permanent = new URL(req.url).searchParams.get('permanent') === 'true'

    const existing = await db.query.warga.findFirst({ where: eq(warga.id, id) })
    if (!existing) return apiError('Warga tidak ditemukan', 404)

    // Check active roles/jabatan before deactivating or deleting
    const linkedUser = await db.query.users.findFirst({ where: eq(users.wargaId, id) })
    if (linkedUser) {
      const pengururRoles = ['ketua_rw', 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']
      const activeRoles = await db.query.role.findMany({ where: eq(role.userId, linkedUser.id) })
      const hasPengurus = activeRoles.some((r) => pengururRoles.includes(r.nama))
      if (hasPengurus) {
        return apiError('Warga masih memiliki jabatan aktif. Cabut jabatan terlebih dahulu sebelum menonaktifkan.', 409)
      }
    }

    if (permanent) {
      // Hard delete — only allowed if already non-aktif
      if (existing.statusAktif !== 'non-aktif') {
        return apiError('Warga harus dinonaktifkan terlebih dahulu sebelum dihapus permanen.', 409)
      }
      // Only admin can permanently delete
      if (!session.user.roles.some((r) => r.nama === 'admin')) {
        return apiError('Hanya admin yang dapat menghapus data warga secara permanen.', 403)
      }
      await db.delete(warga).where(eq(warga.id, id))
      return apiResponse({ message: 'Warga berhasil dihapus permanen dari sistem' })
    }

    // Soft delete
    await db
      .update(warga)
      .set({ statusAktif: 'non-aktif', updatedBy: session.user.id, updatedAt: new Date() })
      .where(eq(warga.id, id))

    return apiResponse({ message: 'Warga berhasil dinonaktifkan' })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
