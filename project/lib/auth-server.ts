import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getAuth } from '@/lib/auth'
import { isDatabaseConfigured } from '@/lib/db'

export type SessionUser = {
  id: string
  name: string
  email: string
  role: string
  image?: string | null
  campusId?: string | null
}

export async function getServerSession() {
  if (!isDatabaseConfigured()) return null
  try {
    const auth = getAuth()
    const result = await auth.api.getSession({
      headers: await headers(),
    })
    return result
  } catch {
    return null
  }
}

export async function requireServerUser(redirectTo = '/login'): Promise<SessionUser> {
  const session = await getServerSession()
  if (!session?.user) {
    redirect(redirectTo)
  }
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: (session.user as { role?: string }).role ?? 'user',
    image: session.user.image,
    campusId: (session.user as { campusId?: string | null }).campusId ?? null,
  }
}

export async function getApiUser(requestHeaders?: Headers): Promise<SessionUser | null> {
  if (!isDatabaseConfigured()) return null
  try {
    const auth = getAuth()
    const hdrs = requestHeaders ?? (await headers())
    const result = await auth.api.getSession({ headers: hdrs })
    if (!result?.user) return null
    return {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      role: (result.user as { role?: string }).role ?? 'user',
      image: result.user.image,
      campusId: (result.user as { campusId?: string | null }).campusId ?? null,
    }
  } catch {
    return null
  }
}

export function isStaffOrAdmin(user: SessionUser | null | undefined): boolean {
  return Boolean(user && (user.role === 'admin' || user.role === 'staff'))
}
