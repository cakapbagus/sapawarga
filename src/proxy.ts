import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function proxy(req) {
    const token = req.nextauth.token
    const pathname = req.nextUrl.pathname

    if (!token) {
      return NextResponse.redirect(new URL('/login', req.url))
    }

    if (pathname.startsWith('/admin')) {
      const isAdmin = token.roles?.some((r: { nama: string }) => r.nama === 'admin')
      if (!isAdmin) {
        return NextResponse.redirect(new URL('/dashboard', req.url))
      }
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
)

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/warga/:path*',
    '/iuran/:path*',
    '/surat/:path*',
    '/forum/:path*',
    '/pengumuman/:path*',
    '/polling/:path*',
  ],
}
