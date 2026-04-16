import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { unregisteredWargaTemplate, unregisteredWargaTemplateHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, requireRole, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

const patchSchema = z.object({
  nama: z.string().optional(),
  nomorRumah: z.string().optional(),
  alamat: z.string().optional(),
  statusDomisili: z.enum(['tetap', 'kontrak']).optional(),
})

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth()
    const { id } = await params
    const template = await db.query.unregisteredWargaTemplate.findFirst({
      where: eq(unregisteredWargaTemplate.id, id),
    })
    if (!template) return apiError('Template tidak ditemukan', 404)
    return apiResponse(template)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAuth()
    await requireRole(session, 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin')
    const { id } = await params

    const existing = await db.query.unregisteredWargaTemplate.findFirst({
      where: eq(unregisteredWargaTemplate.id, id),
    })
    if (!existing) return apiError('Template tidak ditemukan', 404)

    const body = await req.json()
    const parsed = patchSchema.safeParse(body)
    if (!parsed.success) return apiError('Validation error', 400, parsed.error.flatten())

    const [updated] = await db
      .update(unregisteredWargaTemplate)
      .set({ ...parsed.data, updatedAt: new Date(), updatedBy: session.user.id })
      .where(eq(unregisteredWargaTemplate.id, id))
      .returning()

    await db.insert(unregisteredWargaTemplateHistory).values({
      templateId: id,
      oldData: existing as any,
      newData: updated as any,
      changedBy: session.user.id,
      action: 'UPDATE',
    })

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

    const existing = await db.query.unregisteredWargaTemplate.findFirst({
      where: eq(unregisteredWargaTemplate.id, id),
    })
    if (!existing) return apiError('Template tidak ditemukan', 404)

    await db.insert(unregisteredWargaTemplateHistory).values({
      templateId: id,
      oldData: existing as any,
      newData: null,
      changedBy: session.user.id,
      action: 'DELETE',
    })

    await db
      .delete(unregisteredWargaTemplate)
      .where(eq(unregisteredWargaTemplate.id, id))

    return apiResponse({ message: 'Template berhasil dihapus' })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
