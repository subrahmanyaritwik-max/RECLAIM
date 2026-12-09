import type {
  AgentTraceStep,
  MatchEvidenceItem,
  VerificationAnswer,
  VerificationQuestion,
  VisualAttributes,
} from '@/lib/db/schema'

function getAiServiceUrl(): string {
  return process.env.AI_SERVICE_URL?.replace(/\/$/, '') || 'http://localhost:8000'
}

function getAiServiceApiKey(): string {
  return process.env.AI_SERVICE_API_KEY?.trim() || ''
}

function aiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const key = getAiServiceApiKey()
  if (key) {
    headers['X-AI-Service-Key'] = key
  }
  return headers
}

export async function checkAiServiceHealth(): Promise<{ ok: boolean; details?: Record<string, unknown> }> {
  try {
    const resp = await fetch(`${getAiServiceUrl()}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    })
    if (!resp.ok) return { ok: false }
    return { ok: true, details: (await resp.json()) as Record<string, unknown> }
  } catch {
    return { ok: false }
  }
}

export type AiItemInput = {
  id: string
  kind: 'lost' | 'found'
  title: string
  category: string
  description: string
  location: string
  locationDetail: string
  occurredAt: string
  visualAttributes?: VisualAttributes | null
  imageEmbedding?: number[] | null
  textEmbedding?: number[] | null
}

export type AnalyzeItemResponse = {
  itemId: string
  imageEmbedding: number[] | null
  textEmbedding: number[] | null
  visualAttributes: VisualAttributes | null
  aiSummary: string
  clipStatus: 'computed' | 'skipped_no_image' | 'unavailable'
  textStatus: 'computed' | 'unavailable'
  warnings: string[]
}

export async function analyzeItemWithAi(payload: {
  itemId: string
  title: string
  category: string
  description: string
  imageUrl?: string | null
  imageBase64?: string | null
}): Promise<{ ok: true; data: AnalyzeItemResponse } | { ok: false; message: string }> {
  try {
    const resp = await fetch(`${getAiServiceUrl()}/analyze-item`, {
      method: 'POST',
      headers: aiHeaders(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000),
    })
    if (!resp.ok) {
      return { ok: false, message: `AI service returned ${resp.status}` }
    }
    return { ok: true, data: (await resp.json()) as AnalyzeItemResponse }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'AI service unreachable' }
  }
}

export type ScoredMatchCandidate = {
  lostItemId: string
  foundItemId: string
  visualScore: number
  semanticScore: number
  categoryScore: number
  locationScore: number
  timeScore: number
  distinctiveScore: number
  overallConfidence: number
  confidenceLabel: 'high' | 'moderate' | 'low'
  summary: string
  evidence: MatchEvidenceItem[]
  conflictingEvidence: string[]
}

export async function scoreMatchesWithAi(payload: {
  target: AiItemInput
  candidates: AiItemInput[]
  minConfidence?: number
}): Promise<{ ok: true; matches: ScoredMatchCandidate[] } | { ok: false; message: string }> {
  try {
    const resp = await fetch(`${getAiServiceUrl()}/score-matches`, {
      method: 'POST',
      headers: aiHeaders(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000),
    })
    if (!resp.ok) {
      return { ok: false, message: `AI matching failed with status ${resp.status}` }
    }
    const json = (await resp.json()) as { matches: ScoredMatchCandidate[] }
    return { ok: true, matches: json.matches }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'AI matching unreachable' }
  }
}

export type InvestigationResult = {
  matchId: string
  verdict: 'strong_candidate' | 'possible_candidate' | 'weak_or_conflict'
  itemAnalysis: Record<string, unknown>
  matchingAnalysis: Record<string, unknown>
  verificationPrep: Record<string, unknown>
  questions: VerificationQuestion[]
  agentTrace: AgentTraceStep[]
  llmMode: string
}

export async function investigateMatchWithAi(payload: {
  matchId: string
  lostItem: AiItemInput
  foundItem: AiItemInput
  scoredMatch: ScoredMatchCandidate
  privateVerificationDetails?: string | null
}): Promise<{ ok: true; data: InvestigationResult } | { ok: false; message: string }> {
  try {
    const resp = await fetch(`${getAiServiceUrl()}/investigate`, {
      method: 'POST',
      headers: aiHeaders(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(35000),
    })
    if (!resp.ok) {
      return { ok: false, message: `LangGraph investigation failed with status ${resp.status}` }
    }
    return { ok: true, data: (await resp.json()) as InvestigationResult }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'LangGraph service unreachable' }
  }
}

export type VerifyClaimResult = {
  claimId: string
  score: number
  decision: 'approved' | 'rejected' | 'manual_review'
  agentReasoning: string
  matchedClues: string[]
  contradictions: string[]
  llmMode: string
}

export async function verifyClaimWithAi(payload: {
  claimId: string
  itemTitle: string
  itemCategory: string
  itemDescription: string
  visualAttributes?: VisualAttributes | null
  privateVerificationDetails: string
  questions: VerificationQuestion[]
  answers: Array<{ questionId: VerificationAnswer['questionId']; question: string; answer: string }>
}): Promise<{ ok: true; data: VerifyClaimResult } | { ok: false; message: string }> {
  try {
    const resp = await fetch(`${getAiServiceUrl()}/verify-claim`, {
      method: 'POST',
      headers: aiHeaders(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000),
    })
    if (!resp.ok) {
      return { ok: false, message: `Claim verification failed with status ${resp.status}` }
    }
    return { ok: true, data: (await resp.json()) as VerifyClaimResult }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Verification agent unreachable' }
  }
}
