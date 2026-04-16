import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { users, role } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import type { UserRole } from './types'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        username: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null

        const user = await db.query.users.findFirst({
          where: eq(users.username, credentials.username),
        })

        if (!user || user.status === 'inactive') return null

        const passwordValid = bcrypt.compareSync(credentials.password, user.passwordHash)
        if (!passwordValid) return null

        const userRoles = await db.query.role.findMany({
          where: eq(role.userId, user.id),
        })

        // Update last login
        await db
          .update(users)
          .set({ lastLogin: new Date(), updatedAt: new Date() })
          .where(eq(users.id, user.id))

        return {
          id: user.id,
          email: user.email,
          name: user.nama,
          wargaId: user.wargaId,
          roles: userRoles.map((r) => ({
            id: r.id,
            nama: r.nama,
            rtId: r.rtId,
            rwId: r.rwId,
          })) as UserRole[],
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.wargaId = user.wargaId
        token.roles = user.roles
      }
      return token
    },
    async session({ session, token }) {
      session.user.id = token.id
      session.user.wargaId = token.wargaId
      session.user.roles = token.roles
      return session
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },
  pages: {
    signIn: '/login',
  },
  secret: process.env.NEXTAUTH_SECRET,
}
