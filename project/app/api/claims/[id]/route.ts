import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { verifyClaimWithAi } from '@/lib/ai-client'
import { getApiUser, isStaffOrAdmin } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import { getPublicItemById } from '@/lib/services/items-service'

const ActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('submit_answers'),
    answers: z.array(
      z.object({
        questionId: z.string(),
        question: z.string(),
        answer: z.string().trim().min(1),
      }),
    ),
  }),
  z.object({
    action: z.literal('confirm_handover'),
    handoverLocation: z.string().trim().min(2).max(160).optional(),
    handoverNotes: z.string().trim().max(400).optional(),
  }),
  z.object({
    action: z.literal('dispute'),
    reason: z.string().trim().min(5).max(400),
  }),
])

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const { id } = await context.params
  const db = getDb()
  const claimRows = await db.select().from(schema.claims).where(eq(schema.claims.id, id)).limit(1)
  if (claimRows.length === 0) {
    return NextResponse.json({ error: 'Claim not found' }, { status: 404 })
  }
  const claim = claimRows[0]
  const item = await getPublicItemById(claim.itemId)

  const isAuthorized =
    claim.claimantId === user.id || item?.userId === user.id || isStaffOrAdmin(user)
  if (!isAuthorized) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const attempts = await db
    .select()
    .from(schema.verificationAttempts)
    .where(eq(schema.verificationAttempts.claimId, id))
    .orderBy(desc(schema.verificationAttempts.createdAt))

  const recovery = (
    await db.select().from(schema.recoveryRecords).where(eq(schema.recoveryRecords.claimId, id)).limit(1)
  )[0] ?? null

  return NextResponse.json({
    claim,
    item,
    attempts,
    recovery,
    viewerRole:
      isStaffOrAdmin(user) ? 'admin' : claim.claimantId === user.id ? 'claimant' : 'finder',
  })
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const { id } = await context.params
  const db = getDb()
  const claimRows = await db.select().from(schema.claims).where(eq(schema.claims.id, id)).limit(1)
  if (claimRows.length === 0) {
    return NextResponse.json({ error: 'Claim not found' }, { status: 404 })
  }
  const claim = claimRows[0]
  const itemRows = await db.select().from(schema.items).where(eq(schema.items.id, claim.itemId)).limit(1)
  const item = itemRows[0]
  if (!item) {
    return NextResponse.json({ error: 'Item not found' }, { status: 404 })
  }

  const isClaimant = claim.claimantId === user.id
  const isFinder = item.userId === user.id
  const isAdmin = isStaffOrAdmin(user)
  if (!isClaimant && !isFinder && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const parsed = ActionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid action' }, { status: 400 })
  }

  if (parsed.data.action === 'submit_answers') {
    if (!isClaimant && !isAdmin) {
      return NextResponse.json({ error: 'Only the claimant can submit verification answers.' }, { status: 403 })
    }

    const privateRow = (
      await db
        .select()
        .from(schema.itemVerifications)
        .where(eq(schema.itemVerifications.itemId, item.id))
        .limit(1)
    )[0]

    // Never evaluate against public item description alone (prevents guessing from public text)
    if (!privateRow?.secretDetails?.trim()) {
      await db.insert(schema.verificationAttempts).values({
        id: `att-${crypto.randomUUID().slice(0, 12)}`,
        claimId: claim.id,
        answers: parsed.data.answers,
        score: 50,
        decision: 'manual_review',
        agentReasoning:
          'No private verification clue was filed on this found item. Routed to campus staff for manual ownership verification before release.',
        matchedClues: [],
        contradictions: [],
      })
      await db
        .update(schema.claims)
        .set({ status: 'manual_review', updatedAt: new Date() })
        .where(eq(schema.claims.id, claim.id))
      return NextResponse.json({
        score: 50,
        decision: 'manual_review',
        agentReasoning:
          'No private verification clue was filed on this found item. Routed to campus staff for manual ownership verification.',
        matchedClues: [],
        contradictions: [],
      })
    }

    const privateDetails = privateRow.secretDetails

    const aiEval = await verifyClaimWithAi({
      claimId: claim.id,
      itemTitle: item.title,
      itemCategory: item.category,
      itemDescription: item.description,
      visualAttributes: item.visualAttributes ?? null,
      privateVerificationDetails: privateDetails,
      questions: claim.questions,
      answers: parsed.data.answers,
    })

    if (!aiEval.ok) {
      return NextResponse.json({ error: aiEval.message }, { status: 502 })
    }

    const { score, decision, agentReasoning, matchedClues, contradictions } = aiEval.data
    await db.insert(schema.verificationAttempts).values({
      id: `att-${crypto.randomUUID().slice(0, 12)}`,
      claimId: claim.id,
      answers: parsed.data.answers,
      score,
      decision,
      agentReasoning,
      matchedClues,
      contradictions,
    })

    const nextClaimStatus =
      decision === 'approved' ? 'approved' : decision === 'manual_review' ? 'manual_review' : 'rejected'

    await db
      .update(schema.claims)
      .set({ status: nextClaimStatus, updatedAt: new Date() })
      .where(eq(schema.claims.id, claim.id))

    if (decision === 'approved') {
      await db.update(schema.items).set({ status: 'verified', updatedAt: new Date() }).where(eq(schema.items.id, item.id))
      if (claim.matchId) {
        await db.update(schema.matches).set({ status: 'verified', updatedAt: new Date() }).where(eq(schema.matches.id, claim.matchId))
      }
    }

    if (item.userId) {
      await db.insert(schema.notifications).values({
        id: `notif-${crypto.randomUUID().slice(0, 12)}`,
        userId: item.userId,
        type: 'verification_result',
        title: `Verification ${decision.replace('_', ' ')}`,
        message: `Claimant verification for "${item.title}" scored ${score}% (${decision.replace('_', ' ')}).`,
        href: `/claims/${claim.id}`,
        read: false,
      })
    }

    await db.insert(schema.auditLogs).values({
      id: `audit-${crypto.randomUUID().slice(0, 12)}`,
      actorId: user.id,
      action: 'verification_evaluated',
      entityType: 'claim',
      entityId: claim.id,
      metadata: { score, decision },
    })

    return NextResponse.json({ score, decision, agentReasoning, matchedClues, contradictions })
  }

  if (parsed.data.action === 'confirm_handover') {
    if (!['approved', 'handover_scheduled'].includes(claim.status) && !isAdmin) {
      return NextResponse.json(
        { error: 'Ownership verification must be approved before confirming handover.' },
        { status: 400 },
      )
    }

    const ownerConfirmed = claim.ownerConfirmedHandover || isClaimant || isAdmin
    const finderConfirmed = claim.finderConfirmedHandover || isFinder || isAdmin
    const bothConfirmed = ownerConfirmed && finderConfirmed

    const handoverLoc = parsed.data.handoverLocation || claim.handoverLocation || item.handoverLocation || item.location
    await db
      .update(schema.claims)
      .set({
        ownerConfirmedHandover: ownerConfirmed,
        finderConfirmedHandover: finderConfirmed,
        handoverLocation: handoverLoc,
        handoverNotes: parsed.data.handoverNotes ?? claim.handoverNotes,
        status: bothConfirmed ? 'recovered' : 'handover_scheduled',
        updatedAt: new Date(),
      })
      .where(eq(schema.claims.id, claim.id))

    if (bothConfirmed) {
      await db.update(schema.items).set({ status: 'recovered', updatedAt: new Date() }).where(eq(schema.items.id, item.id))
      if (claim.matchId) {
        await db.update(schema.matches).set({ status: 'recovered', updatedAt: new Date() }).where(eq(schema.matches.id, claim.matchId))
      }
      await db
        .insert(schema.recoveryRecords)
        .values({
          id: `rec-${crypto.randomUUID().slice(0, 12)}`,
          claimId: claim.id,
          itemId: item.id,
          recoveredByUserId: claim.claimantId,
          finderUserId: item.userId,
          handoverMethod: item.handoverLocation ?? 'campus-desk',
          handoverLocation: handoverLoc,
          ownerConfirmedAt: new Date(),
          finderConfirmedAt: new Date(),
          recoveredAt: new Date(),
          notes: parsed.data.handoverNotes ?? null,
        })
        .onConflictDoNothing()
    }

    const notifyTarget = isClaimant ? item.userId : claim.claimantId
    if (notifyTarget) {
      await db.insert(schema.notifications).values({
        id: `notif-${crypto.randomUUID().slice(0, 12)}`,
        userId: notifyTarget,
        type: 'handover_confirmed',
        title: bothConfirmed ? 'Item marked recovered!' : 'Handover confirmation recorded',
        message: bothConfirmed
          ? `"${item.title}" has been confirmed recovered by both parties.`
          : `The other party confirmed handover for "${item.title}". Please confirm once complete.`,
        href: `/claims/${claim.id}`,
        read: false,
      })
    }

    await db.insert(schema.auditLogs).values({
      id: `audit-${crypto.randomUUID().slice(0, 12)}`,
      actorId: user.id,
      action: bothConfirmed ? 'item_recovered' : 'handover_confirmed',
      entityType: 'claim',
      entityId: claim.id,
      metadata: { bothConfirmed, handoverLocation: handoverLoc },
    })

    return NextResponse.json({
      status: bothConfirmed ? 'recovered' : 'handover_scheduled',
      ownerConfirmedHandover: ownerConfirmed,
      finderConfirmedHandover: finderConfirmed,
    })
  }

  // Dispute action
  await db.update(schema.claims).set({ status: 'disputed', updatedAt: new Date() }).where(eq(schema.claims.id, claim.id))
  if (claim.matchId) {
    await db.update(schema.matches).set({ status: 'disputed', updatedAt: new Date() }).where(eq(schema.matches.id, claim.matchId))
  }
  await db.insert(schema.moderationFlags).values({
    id: `flag-${crypto.randomUUID().slice(0, 12)}`,
    targetType: 'claim',
    targetId: claim.id,
    reporterId: user.id,
    reason: 'Recovery dispute',
    details: parsed.data.reason,
    status: 'open',
  })

  return NextResponse.json({ status: 'disputed' })
}
