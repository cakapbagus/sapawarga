import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { uploadToCloudinary } from '@/lib/cloudinary/upload'
import { eq } from 'drizzle-orm'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf']
const MAX_SIZE = 1 * 1024 * 1024 // 1MB

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    const { id } = await params

    const existing = await db.query.warga.findFirst({ where: eq(warga.id, id) })
    if (!existing) return apiError('Warga tidak ditemukan', 404)

    // Only pengurus or self can upload
    const isPengurus = session.user.roles.some((r) =>
      ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
    )
    if (!isPengurus && session.user.wargaId !== id) {
      return apiError('Forbidden', 403)
    }

    const formData = await req.formData()
    const tipe = formData.get('tipe') as string // 'ktp' | 'kk'
    const file = formData.get('file') as File

    if (!file) return apiError('File tidak ditemukan', 400)
    if (!ALLOWED_TYPES.includes(file.type)) {
      return apiError('Format file tidak didukung. Gunakan JPG, PNG, atau PDF', 400)
    }
    if (file.size > MAX_SIZE) {
      return apiError('Ukuran file maksimal 1MB', 400)
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const folder = `sapawarga/warga/${id}`
    const result = await uploadToCloudinary(buffer, folder, {
      publicId: `${tipe}_${id}`,
      resourceType: 'auto',
    })

    const updateData: Partial<typeof existing> =
      tipe === 'ktp' ? { dokumenKtp: result.url } : { dokumenKk: result.url }

    await db.update(warga).set({ ...updateData, updatedAt: new Date() }).where(eq(warga.id, id))

    return apiResponse({ url: result.url, tipe })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
