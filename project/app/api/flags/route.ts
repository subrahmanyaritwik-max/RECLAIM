import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiUser } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'

const FlagSchema = z.object({
  targetType: z.enum(['item', 'match', 'claim']),
  targetId: z.string().min(1),
  reason: z.string().trim().min(3).max(160),
  details: z.string().trim().max(500).optional().default(''),
})

export async function POST(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const parsed = FlagSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid flag payload' }, { status: 400 })
  }

  const db = getDb()
  const flagId = `flag-${crypto.randomUUID().slice(0, 12)}`
  await db.insert(schema.moderationFlags).values({
    id: flagId,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    reporterId: user.id,
    reason: parsed.data.reason,
    details: parsed.data.details,
    status: 'open',
  })

  await db.insert(schema.auditLogs).values({
    id: `audit-${crypto.randomUUID().slice(0, 12)}`,
    actorId: user.id,
    action: 'flag_submitted',
    entityType: parsed.data.targetType,
    entityId: parsed.data.targetId,
    metadata: { reason: parsed.data.reason },
  })

  return NextResponse.json({ id: flagId }, { status: 201 })
}
