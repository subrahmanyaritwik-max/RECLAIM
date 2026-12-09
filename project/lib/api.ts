import type { Category, CampusLocation, ItemStatus } from './items'
import type { VisualAttributes } from './db/schema'

export type ReportPayload = {
  kind: ItemStatus
  title: string
  category: Category
  description: string
  location: CampusLocation
  locationDetail: string
  date: string
  time: string
  contactEmail: string
  handover?: string
  secretDetails?: string
  image: File | null
}

export type ReportSuccessData = {
  id: string
  imageUrl: string | null
  matchesCreated: number
  aiAnalysis?: {
    ok: boolean
    clipStatus?: string
    textStatus?: string
    visualAttributes?: VisualAttributes | null
    aiSummary?: string
    warnings?: string[]
  } | null
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: 'unauthorized' | 'not-configured' | 'network' | 'server'; message: string }

export async function submitReport(payload: ReportPayload): Promise<ApiResult<ReportSuccessData>> {
  const body = new FormData()
  for (const [key, value] of Object.entries(payload)) {
    if (value === null || value === undefined) continue
    body.append(key, value instanceof File ? value : String(value))
  }

  try {
    const response = await fetch('/api/items', { method: 'POST', body })
    const json = (await response.json().catch(() => ({}))) as Partial<ReportSuccessData> & {
      error?: string
      message?: string
    }

    if (response.status === 401) {
      return {
        ok: false,
        reason: 'unauthorized',
        message: json.message || 'Please sign in before submitting a report.',
      }
    }
    if (response.status === 503) {
      return {
        ok: false,
        reason: 'not-configured',
        message: json.message || 'Database or image storage is not configured yet.',
      }
    }
    if (!response.ok) {
      return {
        ok: false,
        reason: 'server',
        message: json.message || `Could not submit report (status ${response.status}).`,
      }
    }

    return {
      ok: true,
      data: {
        id: json.id ?? '',
        imageUrl: json.imageUrl ?? null,
        matchesCreated: json.matchesCreated ?? 0,
        aiAnalysis: json.aiAnalysis ?? null,
      },
    }
  } catch {
    return {
      ok: false,
      reason: 'network',
      message: 'Could not reach the server. Check your connection and try again.',
    }
  }
}
