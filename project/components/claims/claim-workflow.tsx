'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  AlertCircle,
  CheckCircle2,
  Handshake,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FormAlert, inputClass } from '@/components/form-fields'
import type { PublicItem } from '@/lib/services/items-service'
import type { VerificationQuestion } from '@/lib/db/schema'
import { cn } from '@/lib/utils'

type ClaimData = {
  id: string
  matchId: string | null
  itemId: string
  claimantId: string
  status: string
  questions: VerificationQuestion[]
  ownerConfirmedHandover: boolean
  finderConfirmedHandover: boolean
  handoverLocation: string | null
  handoverNotes: string | null
  reviewerNotes: string | null
}

type Attempt = {
  id: string
  score: number
  decision: string
  agentReasoning: string
  matchedClues: string[]
  contradictions: string[]
  createdAt: string
}

type Recovery = {
  id: string
  handoverMethod: string
  handoverLocation: string
  recoveredAt: string
} | null

export function ClaimWorkflow({
  initialClaim,
  item,
  initialAttempts,
  initialRecovery,
  viewerRole,
}: {
  initialClaim: ClaimData
  item: PublicItem
  initialAttempts: Attempt[]
  initialRecovery: Recovery
  viewerRole: 'claimant' | 'finder' | 'admin'
}) {
  const router = useRouter()
  const [claim, setClaim] = useState(initialClaim)
  const [attempts, setAttempts] = useState(initialAttempts)
  const [recovery, setRecovery] = useState(initialRecovery)

  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [handoverLocation, setHandoverLocation] = useState(claim.handoverLocation || item.location)
  const [handoverNotes, setHandoverNotes] = useState(claim.handoverNotes || '')
  const [disputeReason, setDisputeReason] = useState('')
  const [showDispute, setShowDispute] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshClaim = async () => {
    const resp = await fetch(`/api/claims/${claim.id}`)
    if (resp.ok) {
      const data = (await resp.json()) as {
        claim: ClaimData
        attempts: Attempt[]
        recovery: Recovery
      }
      setClaim(data.claim)
      setAttempts(data.attempts)
      setRecovery(data.recovery)
    }
    router.refresh()
  }

  const submitAnswers = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const payload = claim.questions.map((q) => ({
        questionId: q.id,
        question: q.question,
        answer: (answers[q.id] || '').trim(),
      }))
      if (payload.some((p) => !p.answer)) {
        setError('Please answer every verification question.')
        setBusy(false)
        return
      }
      const resp = await fetch(`/api/claims/${claim.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit_answers', answers: payload }),
      })
      const json = (await resp.json().catch(() => ({}))) as { error?: string }
      if (!resp.ok) {
        setError(json.error || 'Could not evaluate answers.')
        setBusy(false)
        return
      }
      await refreshClaim()
    } catch {
      setError('Network error while evaluating verification.')
    } finally {
      setBusy(false)
    }
  }

  const confirmHandover = async () => {
    setBusy(true)
    setError(null)
    try {
      const resp = await fetch(`/api/claims/${claim.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm_handover',
          handoverLocation,
          handoverNotes,
        }),
      })
      const json = (await resp.json().catch(() => ({}))) as { error?: string }
      if (!resp.ok) {
        setError(json.error || 'Could not confirm handover.')
        setBusy(false)
        return
      }
      await refreshClaim()
    } catch {
      setError('Network error while confirming handover.')
    } finally {
      setBusy(false)
    }
  }

  const submitDispute = async (e: React.FormEvent) => {
    e.preventDefault()
    if (disputeReason.trim().length < 5) return
    setBusy(true)
    setError(null)
    const resp = await fetch(`/api/claims/${claim.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dispute', reason: disputeReason.trim() }),
    })
    setBusy(false)
    if (resp.ok) {
      setShowDispute(false)
      await refreshClaim()
    }
  }

  const canAnswer =
    (viewerRole === 'claimant' || viewerRole === 'admin') &&
    ['awaiting_answers', 'rejected'].includes(claim.status)
  const canHandover = ['approved', 'handover_scheduled'].includes(claim.status)

  return (
    <div className="flex flex-col gap-8">
      {/* Status Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Claim {claim.id}</p>
          <h2 className="mt-1 text-xl font-semibold text-foreground">{item.title}</h2>
          <p className="text-sm text-muted-foreground">
            {item.location} · Viewing as <span className="font-medium capitalize text-foreground">{viewerRole}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide',
              claim.status === 'recovered' || claim.status === 'approved'
                ? 'bg-success-soft text-success'
                : claim.status === 'rejected' || claim.status === 'disputed'
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-accent text-accent-foreground',
            )}
          >
            {claim.status.replace(/_/g, ' ')}
          </span>
          <Link href={`/items/${item.id}`} className="text-sm font-medium text-brand hover:underline">
            View item
          </Link>
        </div>
      </div>

      {error && <FormAlert tone="error" title="Action failed">{error}</FormAlert>}

      {/* Recovered Banner */}
      {claim.status === 'recovered' && recovery && (
        <FormAlert tone="success" title="Item Recovered & Handover Recorded">
          Handover confirmed by both parties at <span className="font-semibold text-foreground">{recovery.handoverLocation}</span>.
          Recovery Record ID: <span className="font-mono">{recovery.id}</span>.
        </FormAlert>
      )}

      {/* Verification Questions Form */}
      {canAnswer && (
        <form onSubmit={submitAnswers} className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div>
              <h3 className="text-lg font-semibold text-foreground">Private Ownership Verification</h3>
              <p className="text-sm text-muted-foreground">
                Our Ownership Verification Agent generated these questions from hidden details. Your answers are evaluated
                privately and never shared publicly.
              </p>
            </div>
          </div>

          {claim.questions.map((q, idx) => (
            <Field key={q.id} id={`q-${q.id}`} label={`${idx + 1}. ${q.question}`} hint={q.hint}>
              <textarea
                id={`q-${q.id}`}
                rows={2}
                value={answers[q.id] || ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                disabled={busy}
                required
                className={cn(inputClass, 'h-auto py-2.5')}
              />
            </Field>
          ))}

          <Button type="submit" disabled={busy} className="h-11 w-fit px-6">
            {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
            Submit Answers for Agent Verification
          </Button>
        </form>
      )}

      {/* Handover Coordination */}
      {canHandover && (
        <section className="flex flex-col gap-5 rounded-2xl border border-success/30 bg-success-soft/40 p-6">
          <div className="flex items-start gap-3">
            <Handshake className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <div>
              <h3 className="text-lg font-semibold text-foreground">Ownership Approved — Coordinate Safe Handover</h3>
              <p className="text-sm text-muted-foreground">
                Both the owner and the finder (or campus staff) must confirm the handover before the item is marked recovered.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
              {claim.ownerConfirmedHandover ? (
                <CheckCircle2 className="size-4 text-success" />
              ) : (
                <AlertCircle className="size-4 text-muted-foreground" />
              )}
              <span>Owner confirmed: {claim.ownerConfirmedHandover ? 'Yes' : 'Pending'}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
              {claim.finderConfirmedHandover ? (
                <CheckCircle2 className="size-4 text-success" />
              ) : (
                <AlertCircle className="size-4 text-muted-foreground" />
              )}
              <span>Finder / Desk confirmed: {claim.finderConfirmedHandover ? 'Yes' : 'Pending'}</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="handover-loc" label="Handover desk / location">
              <input
                id="handover-loc"
                type="text"
                value={handoverLocation}
                onChange={(e) => setHandoverLocation(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field id="handover-notes" label="Handover notes" optional>
              <input
                id="handover-notes"
                type="text"
                value={handoverNotes}
                onChange={(e) => setHandoverNotes(e.target.value)}
                placeholder="e.g. Library front desk, collected with student ID"
                className={inputClass}
              />
            </Field>
          </div>

          <Button type="button" onClick={confirmHandover} disabled={busy} className="h-11 w-fit px-6">
            {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
            Confirm Handover Completed
          </Button>
        </section>
      )}

      {/* Verification Attempts History */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
        <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <ShieldCheck className="size-4 text-brand" aria-hidden />
          Verification Evaluation History
        </h3>
        {attempts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No answers submitted yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {attempts.map((att) => (
              <div key={att.id} className="rounded-xl border border-border bg-muted/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold capitalize text-foreground">
                    Decision: {att.decision.replace('_', ' ')}
                  </span>
                  <span className="font-mono text-sm font-semibold text-brand">{att.score}% match</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{att.agentReasoning}</p>
                {att.matchedClues.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {att.matchedClues.map((clue) => (
                      <li key={clue} className="rounded bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                        {clue}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dispute Control */}
      {claim.status !== 'recovered' && claim.status !== 'disputed' && (
        <div>
          {!showDispute ? (
            <button
              type="button"
              onClick={() => setShowDispute(true)}
              className="text-xs font-medium text-muted-foreground hover:text-destructive"
            >
              Flag a dispute for campus staff review
            </button>
          ) : (
            <form onSubmit={submitDispute} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <Field id="dispute-reason" label="Dispute details">
                <input
                  id="dispute-reason"
                  type="text"
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Describe why this claim or handover is disputed"
                  className={inputClass}
                  required
                />
              </Field>
              <div className="flex gap-2">
                <Button type="submit" variant="destructive" size="sm" disabled={busy}>
                  Open Dispute
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowDispute(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
