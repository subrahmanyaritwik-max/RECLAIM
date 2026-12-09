import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getApiUser, isStaffOrAdmin } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'

const AdminActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('resolve_flag'),
    flagId: z.string().min(1),
    status: z.enum(['reviewing', 'resolved', 'dismissed']),
    notes: z.string().max(400).optional(),
  }),
  z.object({
    type: z.literal('review_claim'),
    claimId: z.string().min(1),
    decision: z.enum(['approved', 'rejected']),
    notes: z.string().max(400).optional(),
  }),
  z.object({
    type: z.literal('moderate_item'),
    itemId: z.string().min(1),
    status: z.enum(['open', 'flagged', 'withdrawn']),
  }),
])

export async function GET(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user || !isStaffOrAdmin(user)) {
    return NextResponse.json({ error: 'Admin or staff authorization required.' }, { status: 403 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const db = getDb()
  const [items, matches, claims, flags, audits, recoveries] = await Promise.all([
    db.select().from(schema.items).orderBy(desc(schema.items.createdAt)).limit(60),
    db.select().from(schema.matches).orderBy(desc(schema.matches.createdAt)).limit(40),
    db.select().from(schema.claims).orderBy(desc(schema.claims.createdAt)).limit(40),
    db.select().from(schema.moderationFlags).orderBy(desc(schema.moderationFlags.createdAt)).limit(40),
    db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(50),
    db.select().from(schema.recoveryRecords).orderBy(desc(schema.recoveryRecords.recoveredAt)).limit(25),
  ])

  return NextResponse.json({
    items: items.map(({ contactEmail: _hidden, ...pub }) => pub),
    matches,
    claims,
    flags,
    audits,
    recoveries,
  })
}

export async function PATCH(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user || !isStaffOrAdmin(user)) {
    return NextResponse.json({ error: 'Admin or staff authorization required.' }, { status: 403 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const parsed = AdminActionSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid admin action' }, { status: 400 })
  }

  const db = getDb()
  const payload = parsed.data

  if (payload.type === 'resolve_flag') {
    await db
      .update(schema.moderationFlags)
      .set({
        status: payload.status,
        resolvedBy: user.id,
        resolutionNotes: payload.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(schema.moderationFlags.id, payload.flagId))
  } else if (payload.type === 'review_claim') {
    await db
      .update(schema.claims)
      .set({
        status: payload.decision,
        reviewerNotes: payload.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(schema.claims.id, payload.claimId))
  } else if (payload.type === 'moderate_item') {
    await db
      .update(schema.items)
      .set({ status: payload.status, updatedAt: new Date() })
      .where(eq(schema.items.id, payload.itemId))
  }

  await db.insert(schema.auditLogs).values({
    id: `audit-${crypto.randomUUID().slice(0, 12)}`,
    actorId: user.id,
    action: `admin_${payload.type}`,
    entityType: 'moderation',
    entityId:
      payload.type === 'resolve_flag'
        ? payload.flagId
        : payload.type === 'review_claim'
          ? payload.claimId
          : payload.itemId,
    metadata: payload,
  })

  return NextResponse.json({ ok: true })
}
