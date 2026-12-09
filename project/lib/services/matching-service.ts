import crypto from 'node:crypto'
import { and, desc, eq, ne } from 'drizzle-orm'
import {
  analyzeItemWithAi,
  investigateMatchWithAi,
  scoreMatchesWithAi,
  type AiItemInput,
  type ScoredMatchCandidate,
} from '@/lib/ai-client'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import type { AgentTraceStep, MatchEvidenceItem } from '@/lib/db/schema'
import { getPublicItemById, type PublicItem } from './items-service'
import { DEMO_MATCHES, resolveMatch } from '@/lib/matches'

export async function analyzeAndEmbedItem(params: {
  itemId: string
  title: string
  category: string
  description: string
  imageUrl?: string | null
  imageBase64?: string | null
}) {
  if (!isDatabaseConfigured()) return null
  const db = getDb()
  const aiRes = await analyzeItemWithAi(params)
  if (!aiRes.ok) {
    return { ok: false as const, message: aiRes.message }
  }

  const { visualAttributes, aiSummary, imageEmbedding, textEmbedding, clipStatus, textStatus, warnings } =
    aiRes.data

  await db
    .update(schema.items)
    .set({
      visualAttributes: visualAttributes ?? null,
      aiSummary,
      updatedAt: new Date(),
    })
    .where(eq(schema.items.id, params.itemId))

  if (imageEmbedding && imageEmbedding.length === 512) {
    await db
      .insert(schema.imageEmbeddings)
      .values({
        id: `imgemb-${params.itemId}`,
        itemId: params.itemId,
        embedding: imageEmbedding,
      })
      .onConflictDoUpdate({
        target: schema.imageEmbeddings.itemId,
        set: { embedding: imageEmbedding },
      })
  }

  if (textEmbedding && textEmbedding.length === 384) {
    await db
      .insert(schema.textEmbeddings)
      .values({
        id: `txtemb-${params.itemId}`,
        itemId: params.itemId,
        embedding: textEmbedding,
      })
      .onConflictDoUpdate({
        target: schema.textEmbeddings.itemId,
        set: { embedding: textEmbedding },
      })
  }

  return {
    ok: true as const,
    clipStatus,
    textStatus,
    visualAttributes,
    aiSummary,
    warnings,
  }
}

async function buildAiInputsForItems(itemRows: Array<typeof schema.items.$inferSelect>): Promise<AiItemInput[]> {
  const db = getDb()
  const imgVecs = await db.select().from(schema.imageEmbeddings)
  const txtVecs = await db.select().from(schema.textEmbeddings)

  const imgMap = new Map(imgVecs.map((v) => [v.itemId, v.embedding]))
  const txtMap = new Map(txtVecs.map((v) => [v.itemId, v.embedding]))

  return itemRows.map((row) => ({
    id: row.id,
    kind: row.kind as 'lost' | 'found',
    title: row.title,
    category: row.category,
    description: row.description,
    location: row.location,
    locationDetail: row.locationDetail,
    occurredAt: row.occurredAt.toISOString(),
    visualAttributes: row.visualAttributes ?? null,
    imageEmbedding: imgMap.get(row.id) ?? null,
    textEmbedding: txtMap.get(row.id) ?? null,
  }))
}

export async function runMatchingPipelineForItem(itemId: string) {
  if (!isDatabaseConfigured()) return { matchesCreated: 0 }
  const db = getDb()

  const targetRows = await db.select().from(schema.items).where(eq(schema.items.id, itemId)).limit(1)
  if (targetRows.length === 0) return { matchesCreated: 0 }
  const target = targetRows[0]
  const oppositeKind = target.kind === 'lost' ? 'found' : 'lost'

  const candidateRows = await db
    .select()
    .from(schema.items)
    .where(and(eq(schema.items.kind, oppositeKind), ne(schema.items.status, 'withdrawn'), ne(schema.items.status, 'recovered')))
    .limit(50)

  if (candidateRows.length === 0) return { matchesCreated: 0 }

  const [targetInput, ...candidateInputs] = await buildAiInputsForItems([target, ...candidateRows])
  const scoredRes = await scoreMatchesWithAi({
    target: targetInput,
    candidates: candidateInputs,
    minConfidence: 42,
  })

  if (!scoredRes.ok) {
    return { matchesCreated: 0, warning: scoredRes.message }
  }

  let created = 0
  const itemById = new Map([target, ...candidateRows].map((r) => [r.id, r]))
  const inputById = new Map([targetInput, ...candidateInputs].map((r) => [r.id, r]))

  for (const scored of scoredRes.matches.slice(0, 8)) {
    const matchId = `match-${crypto.createHash('sha1').update(`${scored.lostItemId}:${scored.foundItemId}`).digest('hex').slice(0, 14)}`

    await db
      .insert(schema.matches)
      .values({
        id: matchId,
        lostItemId: scored.lostItemId,
        foundItemId: scored.foundItemId,
        visualScore: scored.visualScore,
        semanticScore: scored.semanticScore,
        categoryScore: scored.categoryScore,
        locationScore: scored.locationScore,
        timeScore: scored.timeScore,
        distinctiveScore: scored.distinctiveScore,
        overallConfidence: scored.overallConfidence,
        confidenceLabel: scored.confidenceLabel,
        summary: scored.summary,
        evidence: scored.evidence,
        conflictingEvidence: scored.conflictingEvidence,
        status: 'pending',
        isDemo: false,
      })
      .onConflictDoUpdate({
        target: [schema.matches.lostItemId, schema.matches.foundItemId],
        set: {
          visualScore: scored.visualScore,
          semanticScore: scored.semanticScore,
          categoryScore: scored.categoryScore,
          locationScore: scored.locationScore,
          timeScore: scored.timeScore,
          distinctiveScore: scored.distinctiveScore,
          overallConfidence: scored.overallConfidence,
          confidenceLabel: scored.confidenceLabel,
          summary: scored.summary,
          evidence: scored.evidence,
          conflictingEvidence: scored.conflictingEvidence,
          updatedAt: new Date(),
        },
      })
    created += 1

    // Trigger LangGraph multi-agent investigation automatically for promising candidates
    if (scored.overallConfidence >= 55) {
      await runLangGraphInvestigationForMatch(matchId, scored, itemById, inputById)
    }
  }

  return { matchesCreated: created }
}

export async function runLangGraphInvestigationForMatch(
  matchId: string,
  scoredInput?: ScoredMatchCandidate,
  itemCache?: Map<string, typeof schema.items.$inferSelect>,
  inputCache?: Map<string, AiItemInput>,
) {
  const db = getDb()
  const matchRows = await db.select().from(schema.matches).where(eq(schema.matches.id, matchId)).limit(1)
  if (matchRows.length === 0) return null
  const matchRow = matchRows[0]

  const lostRow =
    itemCache?.get(matchRow.lostItemId) ??
    (await db.select().from(schema.items).where(eq(schema.items.id, matchRow.lostItemId)).limit(1))[0]
  const foundRow =
    itemCache?.get(matchRow.foundItemId) ??
    (await db.select().from(schema.items).where(eq(schema.items.id, matchRow.foundItemId)).limit(1))[0]

  if (!lostRow || !foundRow) return null

  let lostInput = inputCache?.get(lostRow.id)
  let foundInput = inputCache?.get(foundRow.id)
  if (!lostInput || !foundInput) {
    const built = await buildAiInputsForItems([lostRow, foundRow])
    lostInput = built[0]
    foundInput = built[1]
  }

  // Fetch private verification clues server-side ONLY (never returned in public APIs)
  const privateRows = await db
    .select()
    .from(schema.itemVerifications)
    .where(eq(schema.itemVerifications.itemId, foundRow.id))
    .limit(1)
  const privateDetails = privateRows[0]?.secretDetails ?? null

  const scoredMatch: ScoredMatchCandidate = scoredInput ?? {
    lostItemId: matchRow.lostItemId,
    foundItemId: matchRow.foundItemId,
    visualScore: matchRow.visualScore,
    semanticScore: matchRow.semanticScore,
    categoryScore: matchRow.categoryScore,
    locationScore: matchRow.locationScore,
    timeScore: matchRow.timeScore,
    distinctiveScore: matchRow.distinctiveScore,
    overallConfidence: matchRow.overallConfidence,
    confidenceLabel: matchRow.confidenceLabel as 'high' | 'moderate' | 'low',
    summary: matchRow.summary,
    evidence: matchRow.evidence,
    conflictingEvidence: matchRow.conflictingEvidence,
  }

  const invRes = await investigateMatchWithAi({
    matchId,
    lostItem: lostInput,
    foundItem: foundInput,
    scoredMatch,
    privateVerificationDetails: privateDetails,
  })

  if (!invRes.ok) return null
  const inv = invRes.data

  await db
    .insert(schema.agentInvestigations)
    .values({
      id: `inv-${matchId}`,
      matchId,
      status: 'completed',
      currentNode: inv.agentTrace[inv.agentTrace.length - 1]?.agent ?? 'ownership_verification_agent',
      verdict: inv.verdict,
      itemAnalysis: inv.itemAnalysis,
      matchingAnalysis: inv.matchingAnalysis,
      verificationPrep: { ...inv.verificationPrep, questions: inv.questions, llmMode: inv.llmMode },
      agentTrace: inv.agentTrace,
    })
    .onConflictDoUpdate({
      target: schema.agentInvestigations.matchId,
      set: {
        status: 'completed',
        verdict: inv.verdict,
        itemAnalysis: inv.itemAnalysis,
        matchingAnalysis: inv.matchingAnalysis,
        verificationPrep: { ...inv.verificationPrep, questions: inv.questions, llmMode: inv.llmMode },
        agentTrace: inv.agentTrace,
        updatedAt: new Date(),
      },
    })

  await db
    .update(schema.matches)
    .set({ status: 'investigated', updatedAt: new Date() })
    .where(eq(schema.matches.id, matchId))

  // Notify lost item owner
  if (lostRow.userId) {
    await db.insert(schema.notifications).values({
      id: `notif-${crypto.randomUUID().slice(0, 12)}`,
      userId: lostRow.userId,
      type: 'match_found',
      title: `Potential match found (${matchRow.overallConfidence}%)`,
      message: `RECLAIM AI found a possible match for "${lostRow.title}" at ${foundRow.location}.`,
      href: `/matches/${matchId}`,
      read: false,
    })
  }

  return inv
}

export type HydratedMatch = {
  id: string
  lostItem: PublicItem
  foundItem: PublicItem
  visualScore: number
  semanticScore: number
  categoryScore: number
  locationScore: number
  timeScore: number
  distinctiveScore: number
  overallConfidence: number
  confidenceLabel: string
  summary: string
  evidence: MatchEvidenceItem[]
  conflictingEvidence: string[]
  status: string
  isDemo: boolean
  investigation: {
    id: string
    status: string
    verdict: string
    itemAnalysis: Record<string, unknown>
    matchingAnalysis: Record<string, unknown>
    verificationPrep: Record<string, unknown>
    agentTrace: AgentTraceStep[]
  } | null
}

export async function listMatches(itemId?: string): Promise<{
  matches: HydratedMatch[]
  source: 'database' | 'demo-fallback'
}> {
  if (!isDatabaseConfigured()) {
    const demoResolved = DEMO_MATCHES.map(resolveMatch)
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .filter((m) => !itemId || m.foundItemId === itemId)
      .map((m) => ({
        id: m.id,
        lostItem: {
          id: `lost-${m.id}`,
          userId: null,
          title: m.lost.title,
          category: m.found.category,
          status: 'lost' as const,
          lifecycleStatus: 'matched',
          location: m.lost.location,
          locationDetail: '',
          reportedAt: m.lost.lostAt,
          handoverLocation: null,
          description: m.lost.description,
          image: m.lost.image,
          visualAttributes: null,
          aiSummary: null,
          isDemo: true,
        },
        foundItem: {
          id: m.found.id,
          userId: null,
          title: m.found.title,
          category: m.found.category,
          status: m.found.status,
          lifecycleStatus: 'open',
          location: m.found.location,
          locationDetail: m.found.locationDetail,
          reportedAt: m.found.reportedAt,
          handoverLocation: 'library-desk',
          description: m.found.description,
          image: m.found.image,
          visualAttributes: null,
          aiSummary: null,
          isDemo: true,
        },
        visualScore: m.evidence.find((e) => e.kind === 'image')?.score ?? 80,
        semanticScore: m.evidence.find((e) => e.kind === 'description')?.score ?? 85,
        categoryScore: 100,
        locationScore: m.evidence.find((e) => e.kind === 'location')?.score ?? 90,
        timeScore: m.evidence.find((e) => e.kind === 'time')?.score ?? 80,
        distinctiveScore: 85,
        overallConfidence: m.confidence,
        confidenceLabel: m.confidence >= 78 ? 'high' : 'moderate',
        summary: m.summary,
        evidence: m.evidence,
        conflictingEvidence: [],
        status: 'investigated',
        isDemo: true,
        investigation: null,
      }))
    return { matches: demoResolved, source: 'demo-fallback' }
  }

  const db = getDb()
  const rows = await db
    .select()
    .from(schema.matches)
    .orderBy(desc(schema.matches.overallConfidence))
    .limit(50)

  const filtered = itemId ? rows.filter((r) => r.lostItemId === itemId || r.foundItemId === itemId) : rows
  const investigations = await db.select().from(schema.agentInvestigations)
  const invMap = new Map(investigations.map((i) => [i.matchId, i]))

  const hydrated: HydratedMatch[] = []
  for (const row of filtered) {
    const [lostItem, foundItem] = await Promise.all([
      getPublicItemById(row.lostItemId),
      getPublicItemById(row.foundItemId),
    ])
    if (!lostItem || !foundItem) continue
    const inv = invMap.get(row.id)
    hydrated.push({
      id: row.id,
      lostItem,
      foundItem,
      visualScore: row.visualScore,
      semanticScore: row.semanticScore,
      categoryScore: row.categoryScore,
      locationScore: row.locationScore,
      timeScore: row.timeScore,
      distinctiveScore: row.distinctiveScore,
      overallConfidence: row.overallConfidence,
      confidenceLabel: row.confidenceLabel,
      summary: row.summary,
      evidence: row.evidence,
      conflictingEvidence: row.conflictingEvidence,
      status: row.status,
      isDemo: row.isDemo,
      investigation: inv
        ? {
            id: inv.id,
            status: inv.status,
            verdict: inv.verdict,
            itemAnalysis: inv.itemAnalysis,
            matchingAnalysis: inv.matchingAnalysis,
            verificationPrep: inv.verificationPrep,
            agentTrace: inv.agentTrace,
          }
        : null,
    })
  }

  return { matches: hydrated, source: 'database' }
}

export async function getMatchById(matchId: string): Promise<HydratedMatch | null> {
  const { matches } = await listMatches()
  return matches.find((m) => m.id === matchId) ?? null
}
