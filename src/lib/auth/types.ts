import type { DefaultSession, DefaultUser } from 'next-auth'
import type { DefaultJWT } from 'next-auth/jwt'

export type RoleName =
  | 'warga'
  | 'ketua_rw'
  | 'ketua_rt'
  | 'sekretaris_rt'
  | 'bendahara_rt'
  | 'ketua_lorong'
  | 'admin'

export interface UserRole {
  id: string
  nama: RoleName
  rtId: string | null
  rwId: string | null
}

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      wargaId?: string | null
      roles: UserRole[]
    } & DefaultSession['user']
  }

  interface User extends DefaultUser {
    wargaId?: string | null
    roles: UserRole[]
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string
    wargaId?: string | null
    roles: UserRole[]
  }
}
