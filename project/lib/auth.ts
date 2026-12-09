import crypto from 'node:crypto'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'

let devEphemeralSecret: string | null = null

export function resolveBetterAuthSecret(): string {
  const configured = process.env.BETTER_AUTH_SECRET?.trim()
  const isPlaceholder =
    !configured ||
    configured.startsWith('replace-with-') ||
    configured === 'dev-fallback-secret-change-in-production-32chars'

  if (process.env.NODE_ENV === 'production') {
    if (isPlaceholder || configured.length < 32) {
      throw new Error(
        'BETTER_AUTH_SECRET must be set to a secure random string (>= 32 characters) in production.',
      )
    }
    return configured
  }

  if (!isPlaceholder && configured.length >= 16) {
    return configured
  }
  if (!devEphemeralSecret) {
    devEphemeralSecret = crypto.randomBytes(32).toString('hex')
  }
  return devEphemeralSecret
}

function createAuth() {
  return betterAuth({
    secret: resolveBetterAuthSecret(),
    baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    database: drizzleAdapter(getDb(), {
      provider: 'pg',
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    user: {
      additionalFields: {
        role: {
          type: 'string',
          defaultValue: 'user',
          input: false,
        },
        campusId: {
          type: 'string',
          required: false,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24,
    },
    plugins: [nextCookies()],
  })
}

export type AuthInstance = ReturnType<typeof createAuth>

let cachedAuth: AuthInstance | null = null

export function getAuth(): AuthInstance {
  if (!isDatabaseConfigured()) {
    throw new Error('DATABASE_URL is not configured. Configure Neon PostgreSQL before using authentication.')
  }
  if (!cachedAuth) {
    cachedAuth = createAuth()
  }
  return cachedAuth
}
