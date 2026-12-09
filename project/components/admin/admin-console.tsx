'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Flag, ShieldAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormAlert } from '@/components/form-fields'
import { formatDateTime } from '@/lib/items'

type AdminPayload = {
  items: Array<{ id: string; kind: string; title: string; location: string; status: string; createdAt: string }>
  matches: Array<{ id: string; overallConfidence: number; status: string; lostItemId: string; foundItemId: string }>
  claims: Array<{ id: string; itemId: string; status: string; createdAt: string }>
  flags: Array<{ id: string; targetType: string; targetId: string; reason: string; details: string | null; status: string }>
  audits: Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: string }>
  recoveries: Array<{ id: string; itemId: string; handoverLocation: string; recoveredAt: string }>
}

export function AdminConsole({ data }: { data: AdminPayload }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const runAction = async (payload: Record<string, unknown>) => {
    setBusy(true)
    setError(null)
    try {
      const resp = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!resp.ok) {
        const j = (await resp.json().catch(() => ({}))) as { error?: string }
        setError(j.error || 'Admin action failed.')
        setBusy(false)
        return
      }
      router.refresh()
    } catch {
      setError('Network error while performing admin action.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-10">
      {error && <FormAlert tone="error" title="Moderation action failed">{error}</FormAlert>}
      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Reports', value: data.items.length },
          { label: 'AI Matches', value: data.matches.length },
          { label: 'Open Flags & Disputes', value: data.flags.filter((f) => f.status === 'open').length },
          { label: 'Confirmed Recoveries', value: data.recoveries.length },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-3xl font-semibold text-foreground">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Claims needing manual review or disputed */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <ShieldAlert className="size-4 text-brand" aria-hidden />
          Claims &amp; Disputes Queue
        </h2>
        {data.claims.length === 0 ? (
          <p className="text-sm text-muted-foreground">No claims in the queue.</p>
        ) : (
          <div className="divide-y divide-border">
            {data.claims.map((c) => (
              <div key={c.id} className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                <div>
                  <Link href={`/claims/${c.id}`} className="text-sm font-semibold text-foreground hover:text-brand">
                    {c.id}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    Item {c.itemId} · Status: <span className="font-semibold capitalize">{c.status.replace(/_/g, ' ')}</span>
                  </p>
                </div>
                {['manual_review', 'disputed', 'awaiting_answers'].includes(c.status) && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => runAction({ type: 'review_claim', claimId: c.id, decision: 'approved' })}
                    >
                      <Check className="mr-1 size-3.5" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => runAction({ type: 'review_claim', claimId: c.id, decision: 'rejected' })}
                    >
                      <X className="mr-1 size-3.5" /> Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Moderation Flags */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Flag className="size-4 text-destructive" aria-hidden />
          Suspicious Submissions &amp; Flags
        </h2>
        {data.flags.length === 0 ? (
          <p className="text-sm text-muted-foreground">No moderation flags reported.</p>
        ) : (
          <div className="divide-y divide-border">
            {data.flags.map((f) => (
              <div key={f.id} className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    [{f.targetType}] {f.targetId} — {f.reason}
                  </p>
                  {f.details && <p className="text-xs text-muted-foreground">{f.details}</p>}
                  <p className="text-xs text-muted-foreground">Status: {f.status}</p>
                </div>
                {f.status === 'open' && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => runAction({ type: 'resolve_flag', flagId: f.id, status: 'resolved' })}
                    >
                      Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => runAction({ type: 'resolve_flag', flagId: f.id, status: 'dismissed' })}
                    >
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reports Management */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold text-foreground">Recent Reports</h2>
        <div className="divide-y divide-border">
          {data.items.slice(0, 15).map((it) => (
            <div key={it.id} className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center">
              <div>
                <Link href={`/items/${it.id}`} className="text-sm font-semibold text-foreground hover:text-brand">
                  {it.title}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {it.kind.toUpperCase()} · {it.location} · Status: {it.status}
                </p>
              </div>
              <div className="flex gap-2">
                {it.status !== 'flagged' && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => runAction({ type: 'moderate_item', itemId: it.id, status: 'flagged' })}
                  >
                    Flag
                  </Button>
                )}
                {it.status !== 'open' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => runAction({ type: 'moderate_item', itemId: it.id, status: 'open' })}
                  >
                    Restore
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Audit Trail */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold text-foreground">System Audit Log</h2>
        <ul className="divide-y divide-border text-xs">
          {data.audits.slice(0, 20).map((a) => (
            <li key={a.id} className="flex justify-between gap-4 py-2 text-muted-foreground">
              <span>
                <span className="font-mono font-semibold text-foreground">{a.action}</span> on {a.entityType} ({a.entityId})
              </span>
              <span>{formatDateTime(a.createdAt)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
