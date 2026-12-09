'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MatchComparison } from '@/components/matching/match-comparison'
import { StartClaimButton } from '@/components/items/item-actions'
import type { HydratedMatch } from '@/lib/services/matching-service'
import { cn } from '@/lib/utils'

const AGENT_TITLES: Record<string, string> = {
  item_analysis_agent: 'Agent 1 · Item Analysis Agent',
  intelligent_matching_agent: 'Agent 2 · Intelligent Matching Agent',
  ownership_verification_agent: 'Agent 3 · Ownership Verification Agent',
}

export function InvestigationView({ initialMatch }: { initialMatch: HydratedMatch }) {
  const router = useRouter()
  const [match, setMatch] = useState<HydratedMatch>(initialMatch)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inv = match.investigation
  const timelineStages = [
    { label: 'Reported', done: true },
    {
      label: 'Visual Fingerprint',
      done: Boolean(match.foundItem.visualAttributes || match.lostItem.visualAttributes || match.visualScore > 0),
    },
    { label: 'Candidate Matched', done: true },
    { label: 'LangGraph Investigated', done: Boolean(inv) },
    {
      label: 'Verification',
      done: ['claiming', 'verified', 'recovered'].includes(match.status),
    },
    { label: 'Recovered', done: match.status === 'recovered' },
  ]

  const rerunInvestigation = async () => {
    setRunning(true)
    setError(null)
    try {
      const resp = await fetch(`/api/matches/${match.id}/investigate`, { method: 'POST' })
      if (!resp.ok) {
        const j = (await resp.json().catch(() => ({}))) as { error?: string }
        setError(j.error || 'Could not run LangGraph investigation.')
        setRunning(false)
        return
      }
      router.refresh()
      const listResp = await fetch(`/api/matches?itemId=${match.foundItem.id}`)
      const listJson = (await listResp.json().catch(() => ({}))) as { matches?: HydratedMatch[] }
      const updated = listJson.matches?.find((m) => m.id === match.id)
      if (updated) setMatch(updated)
    } catch {
      setError('Failed to reach investigation API.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Investigation Timeline */}
      <section className="rounded-2xl border border-border bg-card p-6" aria-labelledby="timeline-heading">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 id="timeline-heading" className="text-base font-semibold text-foreground">
              Investigation Lifecycle Timeline
            </h2>
            <p className="text-sm text-muted-foreground">
              Matches never auto-recover; ownership must be verified before handover.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={rerunInvestigation} disabled={running}>
              {running ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 size-3.5" />}
              {inv ? 'Re-run LangGraph Agents' : 'Run LangGraph Investigation'}
            </Button>
            <StartClaimButton
              itemId={match.foundItem.id}
              matchId={match.id}
              disabled={match.status === 'recovered'}
            />
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}

        <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {timelineStages.map((stage, idx) => (
            <li
              key={stage.label}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm',
                stage.done ? 'border-brand/30 bg-accent/60 text-foreground' : 'border-border bg-muted/40 text-muted-foreground',
              )}
            >
              {stage.done ? (
                <CheckCircle2 className="size-4 shrink-0 text-brand" aria-hidden />
              ) : (
                <Clock className="size-4 shrink-0" aria-hidden />
              )}
              <span className="font-medium">
                {idx + 1}. {stage.label}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Side-by-Side Evidence */}
      <MatchComparison hydratedMatch={match} headingLevel="h2" />

      {/* LangGraph Multi-Agent Trace */}
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-7" aria-labelledby="agents-heading">
        <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 id="agents-heading" className="flex items-center gap-2 text-xl font-semibold text-foreground">
              <Bot className="size-5 text-brand" aria-hidden />
              LangGraph Multi-Agent Investigation
            </h2>
            <p className="text-sm text-muted-foreground">
              Three specialised agents coordinate analysis, evidence cross-checking, and private verification synthesis.
            </p>
          </div>
          {inv && (
            <span
              className={cn(
                'w-fit rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide',
                inv.verdict === 'strong_candidate'
                  ? 'bg-success-soft text-success'
                  : inv.verdict === 'possible_candidate'
                    ? 'bg-accent text-accent-foreground'
                    : 'bg-destructive/10 text-destructive',
              )}
            >
              {inv.verdict.replace(/_/g, ' ')}
            </span>
          )}
        </div>

        {inv && inv.agentTrace.length > 0 ? (
          <div className="flex flex-col gap-4">
            {inv.agentTrace.map((step) => (
              <article key={step.agent} className="rounded-xl border border-border bg-muted/40 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                    <Sparkles className="size-4 text-brand" aria-hidden />
                    {AGENT_TITLES[step.agent] ?? step.agent}
                  </h3>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize',
                      step.status === 'completed'
                        ? 'bg-success-soft text-success'
                        : step.status === 'skipped'
                          ? 'bg-muted text-muted-foreground'
                          : 'bg-destructive/10 text-destructive',
                    )}
                  >
                    {step.status}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-foreground">{step.summary}</p>
                {step.agent === 'ownership_verification_agent' && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheck className="size-3.5 text-success" aria-hidden />
                    Private verification answers remain hidden; questions are unlocked only inside an active claim.
                  </p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-muted/40 p-5 text-sm text-muted-foreground">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <p>
              No LangGraph trace recorded for this match yet. Click{' '}
              <span className="font-semibold text-foreground">Run LangGraph Investigation</span> above (with the FastAPI
              AI service running) to execute the 3-agent pipeline.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
