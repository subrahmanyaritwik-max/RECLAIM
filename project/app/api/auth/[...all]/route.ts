import { NextResponse } from 'next/server'
import { toNextJsHandler } from 'better-auth/next-js'
import { getAuth } from '@/lib/auth'
import { isDatabaseConfigured } from '@/lib/db'

function unavailableResponse() {
  return NextResponse.json(
    {
      error: 'database_not_configured',
      message: 'Authentication requires DATABASE_URL (Neon PostgreSQL) to be configured in .env.local.',
    },
    { status: 503 },
  )
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return unavailableResponse()
  const handler = toNextJsHandler(getAuth())
  return handler.GET(request)
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return unavailableResponse()
  const handler = toNextJsHandler(getAuth())
  return handler.POST(request)
}
