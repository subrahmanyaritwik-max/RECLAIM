import { NextRequest, NextResponse } from 'next/server'
import { getApiUser } from '@/lib/auth-server'
import { isDatabaseConfigured } from '@/lib/db'
import { runLangGraphInvestigationForMatch } from '@/lib/services/matching-service'

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const { id } = await context.params
  const result = await runLangGraphInvestigationForMatch(id)
  if (!result) {
    return NextResponse.json(
      { error: 'Investigation could not run. Ensure the match exists and the AI service is running.' },
      { status: 502 },
    )
  }

  // Strip raw questions if needed, or return investigation summary cleanly
  return NextResponse.json({ investigation: result })
}
