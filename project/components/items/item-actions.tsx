'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Flag, Loader2, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSession } from '@/lib/auth-client'

export function StartClaimButton({
  itemId,
  matchId,
  disabled,
}: {
  itemId: string
  matchId?: string
  disabled?: boolean
}) {
  const router = useRouter()
  const { data: session } = useSession()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleStartClaim = async () => {
    if (!session?.user) {
      router.push(`/login?next=/items/${itemId}`)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const resp = await fetch('/api/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, matchId: matchId ?? null }),
      })
      const json = (await resp.json().catch(() => ({}))) as { id?: string; error?: string }
      if (!resp.ok || !json.id) {
        setError(json.error || 'Could not start ownership verification.')
        setLoading(false)
        return
      }
      router.push(`/claims/${json.id}`)
    } catch {
      setError('Network error while starting claim.')
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        onClick={handleStartClaim}
        disabled={loading || disabled}
        className="h-11 w-full px-5 text-[15px] sm:w-fit"
      >
        {loading ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> : <ShieldCheck className="mr-2 size-4" aria-hidden />}
        {session?.user ? 'Start Ownership Claim' : 'Sign in to claim'}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function FlagItemButton({ itemId }: { itemId: string }) {
  const { data: session } = useSession()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!session?.user) return null
  if (done) {
    return <p className="text-xs font-medium text-muted-foreground">Flagged for campus staff review.</p>
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (reason.trim().length < 3) return
    setSubmitting(true)
    setError(null)
    try {
      const resp = await fetch('/api/flags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType: 'item', targetId: itemId, reason: reason.trim() }),
      })
      if (resp.ok) {
        setDone(true)
        setOpen(false)
      } else {
        const j = (await resp.json().catch(() => ({}))) as { error?: string }
        setError(j.error || 'Could not submit flag.')
      }
    } catch {
      setError('Network error while submitting flag.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-destructive"
        >
          <Flag className="size-3.5" aria-hidden />
          Report suspicious listing
        </button>
      ) : (
        <form onSubmit={submit} className="mt-2 flex flex-col gap-2 rounded-xl border border-border bg-muted/50 p-3">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for flagging (e.g. duplicate, spam, wrong photo)"
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
            required
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={submitting}>
              Submit flag
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </form>
      )}
    </div>
  )
}
