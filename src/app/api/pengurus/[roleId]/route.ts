import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { role, userRoleHistory } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq } from 'drizzle-orm'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ roleId: string }> }) {
  try {
    const session = await requireAuth()
    const { roleId } = await params

    const existing = await db.query.role.findFirst({ where: eq(role.id, roleId) })
    if (!existing) return apiError('Role tidak ditemukan', 404)

    const callerRoles = session.user.roles.map((r) => r.nama)
    const isAdmin = callerRoles.includes('admin')
    const isKetuaRw = callerRoles.includes('ketua_rw')
    const isKetuaRt = callerRoles.includes('ketua_rt')

    if (!isAdmin && !isKetuaRw && !isKetuaRt) return apiError('Forbidden', 403)

    // Scope: ketua_rw can only revoke roles within their RW
    if (!isAdmin && isKetuaRw && existing.rwId) {
      const allowed = session.user.roles.some((r) => r.nama === 'ketua_rw' && r.rwId === existing.rwId)
      if (!allowed) return apiError('Forbidden: bukan RW Anda', 403)
    }

    // Scope: ketua_rt can only revoke RT-level roles within their RT
    if (!isAdmin && !isKetuaRw && isKetuaRt && existing.rtId) {
      const allowed = session.user.roles.some((r) => r.nama === 'ketua_rt' && r.rtId === existing.rtId)
      if (!allowed) return apiError('Forbidden: bukan RT Anda', 403)
      // ketua_rt cannot revoke ketua_rt or ketua_rw
      if (['ketua_rt', 'ketua_rw'].includes(existing.nama)) return apiError('Ketua RT tidak dapat mencabut role ini', 403)
    }

    await db.delete(role).where(eq(role.id, roleId))

    await db.insert(userRoleHistory).values({
      userId: existing.userId,
      oldRole: existing.nama,
      newRole: 'revoked',
      changedBy: session.user.id,
    })

    return apiResponse({ message: 'Role berhasil dicabut' })
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
