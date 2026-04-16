import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth/auth'
import type { Session } from 'next-auth'
import type { RoleName } from '@/lib/auth/helpers'

export function apiResponse<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status })
}

export function apiError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ success: false, error: message, details }, { status })
}

export async function getAuthSession(): Promise<Session | null> {
  return getServerSession(authOptions)
}

export async function requireAuth(): Promise<Session> {
  const session = await getAuthSession()
  if (!session) throw new ApiError('Unauthorized', 401)
  return session
}

export async function requireRole(session: Session, ...roles: RoleName[]): Promise<void> {
  const hasRole = session.user.roles.some((r) => roles.includes(r.nama))
  if (!hasRole) throw new ApiError('Forbidden: insufficient role', 403)
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/**
 * Wraps an API handler with standard error handling.
 */
export function withErrorHandler(
  handler: (req: Request) => Promise<NextResponse>
): (req: Request) => Promise<NextResponse> {
  return async (req: Request) => {
    try {
      return await handler(req)
    } catch (err) {
      if (err instanceof ApiError) {
        return apiError(err.message, err.status)
      }
      console.error('[API Error]', err)
      return apiError('Internal server error', 500)
    }
  }
}
