import type { Session } from 'next-auth'
import type { RoleName } from './types'

export type { RoleName }

// Roles that can manage warga/iuran/surat/forum/pengumuman/polling within their scope
export const PENGURUS_RT_ROLES: RoleName[] = ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']
export const PENGURUS_RW_ROLES: RoleName[] = ['ketua_rw']
export const ALL_PENGURUS_ROLES: RoleName[] = [...PENGURUS_RT_ROLES, ...PENGURUS_RW_ROLES, 'admin']

// Roles that can assign sub-pengurus to warga within their RT
export const CAN_ASSIGN_PENGURUS_RT: RoleName[] = ['ketua_rt', 'ketua_rw', 'admin']

export function hasRole(session: Session | null, ...roleNames: RoleName[]): boolean {
  if (!session?.user?.roles) return false
  return session.user.roles.some((r) => roleNames.includes(r.nama))
}

export function isAdmin(session: Session | null): boolean {
  return hasRole(session, 'admin')
}

export function isPengurus(session: Session | null): boolean {
  return hasRole(session, ...ALL_PENGURUS_ROLES)
}

export function isKetuaRw(session: Session | null, rwId?: string): boolean {
  if (!session?.user?.roles) return false
  return session.user.roles.some(
    (r) => r.nama === 'ketua_rw' && (rwId ? r.rwId === rwId : true)
  )
}

export function isKetuaRt(session: Session | null, rtId?: string): boolean {
  if (!session?.user?.roles) return false
  return session.user.roles.some(
    (r) => r.nama === 'ketua_rt' && (rtId ? r.rtId === rtId : true)
  )
}

export function canManageRt(session: Session | null): boolean {
  return hasRole(session, 'admin', 'ketua_rw')
}

export function canManageRw(session: Session | null): boolean {
  return hasRole(session, 'admin')
}

export function canAssignPengurus(session: Session | null): boolean {
  return hasRole(session, ...CAN_ASSIGN_PENGURUS_RT)
}

export function getRtIds(session: Session | null): string[] {
  if (!session?.user?.roles) return []
  return session.user.roles.filter((r) => r.rtId !== null).map((r) => r.rtId as string)
}

export function getRwIds(session: Session | null): string[] {
  if (!session?.user?.roles) return []
  return session.user.roles.filter((r) => r.rwId !== null).map((r) => r.rwId as string)
}

export function formatRoleName(nama: RoleName): string {
  const labels: Record<RoleName, string> = {
    warga: 'Warga',
    ketua_rw: 'Ketua RW',
    ketua_rt: 'Ketua RT',
    sekretaris_rt: 'Sekretaris RT',
    bendahara_rt: 'Bendahara RT',
    ketua_lorong: 'Ketua Lorong',
    admin: 'Super Admin',
  }
  return labels[nama] ?? nama
}
