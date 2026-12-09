import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { and, desc, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { getApiUser, isStaffOrAdmin } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import type { VerificationQuestion } from '@/lib/db/schema'
import { runLangGraphInvestigationForMatch } from '@/lib/services/matching-service'

const CreateClaimSchema = z.object({
  itemId: z.string().min(1),
  matchId: z.string().optional().nullable(),
})

export async function GET(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ claims: [] })
  }

  const db = getDb()
  const allClaims = await db.select().from(schema.claims).orderBy(desc(schema.claims.createdAt)).limit(50)
  const items = await db.select().from(schema.items)
  const itemMap = new Map(items.map((i) => [i.id, i]))

  const visible = isStaffOrAdmin(user)
    ? allClaims
    : allClaims.filter((c) => {
        const item = itemMap.get(c.itemId)
        return c.claimantId === user.id || item?.userId === user.id
      })

  return NextResponse.json({
    claims: visible.map((c) => {
      const item = itemMap.get(c.itemId)
      return {
        ...c,
        itemTitle: item?.title ?? 'Item',
        itemKind: item?.kind ?? 'found',
        itemLocation: item?.location ?? '',
        itemOwnerId: item?.userId ?? null,
      }
    }),
  })
}

export async function POST(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to start a claim.' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const body = await req.json()
  const parsed = CreateClaimSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid claim request' }, { status: 400 })
  }

  const db = getDb()
  const itemRows = await db.select().from(schema.items).where(eq(schema.items.id, parsed.data.itemId)).limit(1)
  if (itemRows.length === 0) {
    return NextResponse.json({ error: 'Item not found' }, { status: 404 })
  }
  const item = itemRows[0]
  if (item.kind !== 'found') {
    return NextResponse.json({ error: 'Ownership claims can only be started on found-item reports.' }, { status: 400 })
  }
  if (item.userId && item.userId === user.id && !isStaffOrAdmin(user)) {
    return NextResponse.json({ error: 'You cannot claim an item you reported as found.' }, { status: 400 })
  }
  if (item.status === 'recovered' || item.status === 'withdrawn') {
    return NextResponse.json({ error: `Item is already ${item.status}.` }, { status: 409 })
  }

  const existingClaims = await db
    .select()
    .from(schema.claims)
    .where(and(eq(schema.claims.itemId, item.id), eq(schema.claims.claimantId, user.id), ne(schema.claims.status, 'rejected')))
    .limit(1)

  if (existingClaims.length > 0) {
    return NextResponse.json({ id: existingClaims[0].id, questions: existingClaims[0].questions, reused: true }, { status: 200 })
  }

  let questions: VerificationQuestion[] = []
  if (parsed.data.matchId) {
    let inv = (
      await db
        .select()
        .from(schema.agentInvestigations)
        .where(eq(schema.agentInvestigations.matchId, parsed.data.matchId))
        .limit(1)
    )[0]

    if (!inv) {
      await runLangGraphInvestigationForMatch(parsed.data.matchId)
      inv = (
        await db
          .select()
          .from(schema.agentInvestigations)
          .where(eq(schema.agentInvestigations.matchId, parsed.data.matchId))
          .limit(1)
      )[0]
    }
    const prepQ = inv?.verificationPrep?.questions
    if (Array.isArray(prepQ)) {
      questions = prepQ as VerificationQuestion[]
    }
  }

  if (questions.length === 0) {
    questions = [
      {
        id: 'q1',
        question: `Describe one hidden or specific detail inside or on your ${item.title.toLowerCase()} not visible in the public listing.`,
        hint: 'For example: pocket contents, stickers, initials, or internal markings.',
      },
      {
        id: 'q2',
        question: `Where exactly near ${item.location} did you last have this item, and roughly when?`,
        hint: 'Specific floor, room, or nearby landmark.',
      },
      {
        id: 'q3',
        question: 'Share any unique brand mark, accessory, or personal identifier attached to it.',
      },
    ]
  }

  const claimId = `claim-${crypto.randomUUID().slice(0, 12)}`
  await db.insert(schema.claims).values({
    id: claimId,
    matchId: parsed.data.matchId ?? null,
    itemId: item.id,
    claimantId: user.id,
    status: 'awaiting_answers',
    questions,
    handoverLocation: item.handoverLocation ?? item.location,
  })

  await db
    .update(schema.items)
    .set({ status: 'verifying', updatedAt: new Date() })
    .where(eq(schema.items.id, item.id))

  if (parsed.data.matchId) {
    await db
      .update(schema.matches)
      .set({ status: 'claiming', updatedAt: new Date() })
      .where(eq(schema.matches.id, parsed.data.matchId))
  }

  if (item.userId && item.userId !== user.id) {
    await db.insert(schema.notifications).values({
      id: `notif-${crypto.randomUUID().slice(0, 12)}`,
      userId: item.userId,
      type: 'claim_started',
      title: 'Ownership claim started',
      message: `Someone has started ownership verification for "${item.title}".`,
      href: `/claims/${claimId}`,
      read: false,
    })
  }

  await db.insert(schema.auditLogs).values({
    id: `audit-${crypto.randomUUID().slice(0, 12)}`,
    actorId: user.id,
    action: 'claim_started',
    entityType: 'claim',
    entityId: claimId,
    metadata: { itemId: item.id, matchId: parsed.data.matchId ?? null },
  })

  return NextResponse.json({ id: claimId, questions }, { status: 201 })
}
