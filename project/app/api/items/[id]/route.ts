import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { CATEGORIES, LOCATIONS } from '@/lib/items'
import { getApiUser, isStaffOrAdmin } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import { getPublicItemById } from '@/lib/services/items-service'
import { listMatches } from '@/lib/services/matching-service'

const PatchItemSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  category: z.enum(CATEGORIES).optional(),
  description: z.string().trim().min(20).max(1000).optional(),
  location: z.enum(LOCATIONS).optional(),
  locationDetail: z.string().trim().max(160).optional(),
  status: z.enum(['open', 'withdrawn']).optional(),
  secretDetails: z.string().trim().max(600).optional(),
})

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const item = await getPublicItemById(id)
  if (!item) {
    return NextResponse.json({ error: 'Item not found' }, { status: 404 })
  }
  const { matches } = await listMatches(id)
  return NextResponse.json({ item, matches })
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const { id } = await context.params
  const db = getDb()
  const existing = await db.select().from(schema.items).where(eq(schema.items.id, id)).limit(1)
  if (existing.length === 0) {
    return NextResponse.json({ error: 'Item not found' }, { status: 404 })
  }
  if (existing[0].userId !== user.id && !isStaffOrAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (existing[0].status === 'recovered' && !isStaffOrAdmin(user)) {
    return NextResponse.json({ error: 'Recovered items cannot be modified.' }, { status: 409 })
  }

  const body = await req.json()
  const parsed = PatchItemSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid update payload' }, { status: 400 })
  }

  const { secretDetails, ...publicUpdates } = parsed.data
  if (Object.keys(publicUpdates).length > 0) {
    await db
      .update(schema.items)
      .set({ ...publicUpdates, updatedAt: new Date() })
      .where(eq(schema.items.id, id))
  }

  if (secretDetails !== undefined) {
    await db
      .insert(schema.itemVerifications)
      .values({
        id: `ver-${crypto.randomUUID().slice(0, 12)}`,
        itemId: id,
        secretDetails,
        verificationHints: [],
      })
      .onConflictDoUpdate({
        target: schema.itemVerifications.itemId,
        set: { secretDetails, updatedAt: new Date() },
      })
  }

  await db.insert(schema.auditLogs).values({
    id: `audit-${crypto.randomUUID().slice(0, 12)}`,
    actorId: user.id,
    action: 'item_updated',
    entityType: 'item',
    entityId: id,
    metadata: { fields: Object.keys(parsed.data) },
  })

  const updated = await getPublicItemById(id)
  return NextResponse.json({ item: updated })
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const { id } = await context.params
  const db = getDb()
  const existing = await db.select().from(schema.items).where(eq(schema.items.id, id)).limit(1)
  if (existing.length === 0) {
    return NextResponse.json({ error: 'Item not found' }, { status: 404 })
  }
  if (existing[0].userId !== user.id && !isStaffOrAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (existing[0].status === 'recovered' && !isStaffOrAdmin(user)) {
    return NextResponse.json({ error: 'Recovered items cannot be modified.' }, { status: 409 })
  }

  await db
    .update(schema.items)
    .set({ status: 'withdrawn', updatedAt: new Date() })
    .where(eq(schema.items.id, id))

  await db.insert(schema.auditLogs).values({
    id: `audit-${crypto.randomUUID().slice(0, 12)}`,
    actorId: user.id,
    action: 'item_withdrawn',
    entityType: 'item',
    entityId: id,
    metadata: {},
  })

  return NextResponse.json({ ok: true, id, status: 'withdrawn' })
}
