import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { role, users, warga } from '@/lib/db/schema'
import { apiResponse, apiError, requireAuth, ApiError } from '@/lib/api/helpers'
import { eq, and, inArray } from 'drizzle-orm'
import { z } from 'zod'
import type { RoleName } from '@/lib/auth/types'
import { userRoleHistory } from '@/lib/db/schema'

// Which roles can be assigned by which caller
const ASSIGNABLE_BY_ADMIN: RoleName[] = ['ketua_rw', 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']
const ASSIGNABLE_BY_KETUA_RW: RoleName[] = ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']
const ASSIGNABLE_BY_KETUA_RT: RoleName[] = ['sekretaris_rt', 'bendahara_rt', 'ketua_lorong']

const assignSchema = z.object({
  wargaId: z.string().uuid('wargaId harus UUID'),
  roleName: z.enum(['ketua_rw', 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']),
  rtId: z.string().uuid().optional(),
  rwId: z.string().uuid().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth()
    const { searchParams } = new URL(req.url)
    const rtId = searchParams.get('rt_id')
    const rwId = searchParams.get('rw_id')

    const callerRoles = session.user.roles.map((r) => r.nama)
    const isAdmin = callerRoles.includes('admin')
    const isKetuaRw = callerRoles.includes('ketua_rw')
    const isKetuaRt = callerRoles.includes('ketua_rt')

    if (!isAdmin && !isKetuaRw && !isKetuaRt) return apiError('Forbidden', 403)

    // Build scope filter
    const pengururRoles: RoleName[] = ['ketua_rw', 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']

    const rows = await db.query.role.findMany({
      where: inArray(role.nama, pengururRoles),
      with: {
        user: {
          columns: { id: true, nama: true, email: true },
          with: {
            roles: { columns: { nama: true, rtId: true, rwId: true } },
          },
        },
      },
    })

    // Scope filtering
    let filtered = rows
    if (!isAdmin) {
      if (isKetuaRw) {
        const myRwIds = session.user.roles.filter((r) => r.nama === 'ketua_rw').map((r) => r.rwId)
        filtered = rows.filter((r) => !r.rwId || myRwIds.includes(r.rwId))
      } else if (isKetuaRt) {
        const myRtIds = session.user.roles.filter((r) => r.nama === 'ketua_rt').map((r) => r.rtId)
        filtered = rows.filter((r) => r.rtId && myRtIds.includes(r.rtId))
      }
    }
    if (rtId) filtered = filtered.filter((r) => r.rtId === rtId)
    if (rwId) filtered = filtered.filter((r) => r.rwId === rwId)

    return apiResponse(filtered)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth()
    const body = await req.json()
    const parsed = assignSchema.safeParse(body)
    if (!parsed.success) return apiError(parsed.error.issues[0].message, 400)

    const { wargaId, roleName, rtId, rwId } = parsed.data
    const callerRoles = session.user.roles.map((r) => r.nama)
    const isAdmin = callerRoles.includes('admin')
    const isKetuaRw = callerRoles.includes('ketua_rw')
    const isKetuaRt = callerRoles.includes('ketua_rt')

    // Check caller has permission to assign this role
    if (!isAdmin && !isKetuaRw && !isKetuaRt) return apiError('Forbidden', 403)
    if (!isAdmin && isKetuaRw && !ASSIGNABLE_BY_KETUA_RW.includes(roleName))
      return apiError(`Ketua RW tidak dapat mengangkat ${roleName}`, 403)
    if (!isAdmin && !isKetuaRw && isKetuaRt && !ASSIGNABLE_BY_KETUA_RT.includes(roleName))
      return apiError(`Ketua RT tidak dapat mengangkat ${roleName}`, 403)

    // Scope check: ketua_rw can only assign within their RW
    if (isKetuaRw && !isAdmin && rwId) {
      const allowed = session.user.roles.some((r) => r.nama === 'ketua_rw' && r.rwId === rwId)
      if (!allowed) return apiError('Forbidden: bukan RW Anda', 403)
    }
    // Scope check: ketua_rt can only assign within their RT
    if (isKetuaRt && !isAdmin && !isKetuaRw && rtId) {
      const allowed = session.user.roles.some((r) => r.nama === 'ketua_rt' && r.rtId === rtId)
      if (!allowed) return apiError('Forbidden: bukan RT Anda', 403)
    }

    // Find the warga's user account
    const wargaData = await db.query.warga.findFirst({ where: eq(warga.id, wargaId) })
    if (!wargaData) return apiError('Warga tidak ditemukan', 404)

    const targetUser = await db.query.users.findFirst({ where: eq(users.wargaId, wargaId) })
    if (!targetUser) return apiError('Warga ini belum memiliki akun sistem', 400)

    // Check for duplicate role assignment
    const existingRole = await db.query.role.findFirst({
      where: and(
        eq(role.userId, targetUser.id),
        eq(role.nama, roleName),
        rtId ? eq(role.rtId, rtId) : undefined,
        rwId ? eq(role.rwId, rwId) : undefined
      ),
    })
    if (existingRole) return apiError('Role sudah diberikan ke warga ini', 409)

    const [newRole] = await db
      .insert(role)
      .values({ userId: targetUser.id, nama: roleName, rtId: rtId ?? null, rwId: rwId ?? null })
      .returning()

    // Audit log
    await db.insert(userRoleHistory).values({
      userId: targetUser.id,
      oldRole: null,
      newRole: roleName,
      changedBy: session.user.id,
    })

    return apiResponse(newRole, 201)
  } catch (err) {
    if (err instanceof ApiError) return apiError(err.message, err.status)
    return apiError('Internal server error', 500)
  }
}
