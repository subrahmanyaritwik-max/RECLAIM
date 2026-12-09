'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, Check, Edit3, PackageCheck, ShieldAlert, Trash2 } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { FormAlert } from '@/components/form-fields'
import { formatDate } from '@/lib/items'
import type { PublicItem } from '@/lib/services/items-service'
import { cn } from '@/lib/utils'

type ClaimSummary = {
  id: string
  itemId: string
  itemTitle: string
  itemLocation: string
  status: string
  createdAt: string
}

type NotificationRow = {
  id: string
  title: string
  message: string
  href: string | null
  read: boolean
  createdAt: string
}

export function DashboardClient({
  userName,
  userEmail,
  userRole,
  initialItems,
  initialClaims,
  initialNotifications,
}: {
  userName: string
  userEmail: string
  userRole: string
  initialItems: PublicItem[]
  initialClaims: ClaimSummary[]
  initialNotifications: NotificationRow[]
}) {
  const router = useRouter()
  const [items, setItems] = useState(initialItems)
  const [notifications, setNotifications] = useState(initialNotifications)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const withdrawItem = async (id: string) => {
    setBusyId(id)
    setActionError(null)
    try {
      const resp = await fetch(`/api/items/${id}`, { method: 'DELETE' })
      if (!resp.ok) {
        const j = (await resp.json().catch(() => ({}))) as { error?: string }
        setActionError(j.error || 'Could not withdraw report.')
        setBusyId(null)
        return
      }
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, lifecycleStatus: 'withdrawn' } : it)))
      router.refresh()
    } catch {
      setActionError('Network error while withdrawing report.')
    } finally {
      setBusyId(null)
    }
  }

  const startEdit = (item: PublicItem) => {
    setEditingId(item.id)
    setEditTitle(item.title)
    setEditDesc(item.description)
    setActionError(null)
  }

  const saveEdit = async (id: string) => {
    if (editTitle.trim().length < 2) {
      setActionError('Title must be at least 2 characters.')
      return
    }
    if (editDesc.trim().length < 20) {
      setActionError('Description must be at least 20 characters.')
      return
    }
    setBusyId(id)
    setActionError(null)
    try {
      const resp = await fetch(`/api/items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle.trim(), description: editDesc.trim() }),
      })
      if (!resp.ok) {
        const j = (await resp.json().catch(() => ({}))) as { error?: string }
        setActionError(j.error || 'Could not save changes.')
        setBusyId(null)
        return
      }
      setItems((prev) =>
        prev.map((it) => (it.id === id ? { ...it, title: editTitle.trim(), description: editDesc.trim() } : it)),
      )
      setEditingId(null)
      router.refresh()
    } catch {
      setActionError('Network error while saving changes.')
    } finally {
      setBusyId(null)
    }
  }

  const markAllRead = async () => {
    await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  return (
    <div className="flex flex-col gap-10">
      {/* User Summary Bar */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold capitalize text-accent-foreground">
            {userRole} account
          </span>
          <h2 className="mt-2 text-xl font-semibold text-foreground">{userName}</h2>
          <p className="text-sm text-muted-foreground">{userEmail}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/report-lost" className={buttonVariants({ className: 'h-10 px-4 text-sm' })}>
            Report Lost Item
          </Link>
          <Link href="/report-found" className={buttonVariants({ variant: 'outline', className: 'h-10 px-4 text-sm' })}>
            Report Found Item
          </Link>
          {(userRole === 'admin' || userRole === 'staff') && (
            <Link href="/admin" className={buttonVariants({ variant: 'secondary', className: 'h-10 px-4 text-sm' })}>
              <ShieldAlert className="mr-1.5 size-4" />
              Admin Console
            </Link>
          )}
        </div>
      </section>

      {/* Notifications */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6" aria-labelledby="notif-heading">
        <div className="flex items-center justify-between">
          <h2 id="notif-heading" className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Bell className="size-4 text-brand" aria-hidden />
            Notifications
          </h2>
          {notifications.some((n) => !n.read) && (
            <button type="button" onClick={markAllRead} className="text-xs font-semibold text-brand hover:underline">
              Mark all read
            </button>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notifications yet. AI match and claim updates appear here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {notifications.map((n) => (
              <li key={n.id} className={cn('flex items-start justify-between gap-4 py-3', !n.read && 'font-medium')}>
                <div>
                  <p className="text-sm text-foreground">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.message}</p>
                </div>
                {n.href && (
                  <Link href={n.href} className="shrink-0 text-xs font-semibold text-brand hover:underline">
                    Open
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My Reports */}
      <section className="flex flex-col gap-4" aria-labelledby="my-reports-heading">
        <h2 id="my-reports-heading" className="text-xl font-semibold text-foreground">
          My Lost &amp; Found Reports ({items.length})
        </h2>
        {actionError && <FormAlert tone="error" title="Update failed">{actionError}</FormAlert>}
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
            You haven&apos;t submitted any reports yet.
          </div>
        ) : (
          <div className="grid gap-4">
            {items.map((item) => (
              <article key={item.id} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
                {editingId === item.id ? (
                  <div className="flex flex-1 flex-col gap-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="h-9 rounded-lg border border-input px-3 text-sm font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="rounded-lg border border-input p-2.5 text-sm"
                    />
                    <div className="flex gap-2">
                      <Button type="button" size="sm" onClick={() => saveEdit(item.id)} disabled={busyId === item.id}>
                        <Check className="mr-1 size-3.5" /> Save
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold uppercase text-accent-foreground">
                          {item.status}
                        </span>
                        <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium capitalize text-muted-foreground">
                          {item.lifecycleStatus}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatDate(item.reportedAt)}</span>
                      </div>
                      <Link href={`/items/${item.id}`} className="text-base font-semibold text-foreground hover:text-brand">
                        {item.title}
                      </Link>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link href={`/items/${item.id}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                        View
                      </Link>
                      {item.lifecycleStatus !== 'withdrawn' && item.lifecycleStatus !== 'recovered' && (
                        <>
                          <Button type="button" size="sm" variant="ghost" onClick={() => startEdit(item)}>
                            <Edit3 className="size-4" aria-hidden />
                            <span className="sr-only">Edit</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyId === item.id}
                            onClick={() => withdrawItem(item.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="size-4" aria-hidden />
                            <span className="sr-only">Withdraw</span>
                          </Button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* My Claims & Recovery Tracking */}
      <section className="flex flex-col gap-4" aria-labelledby="claims-heading">
        <h2 id="claims-heading" className="flex items-center gap-2 text-xl font-semibold text-foreground">
          <PackageCheck className="size-5 text-success" aria-hidden />
          Claims &amp; Recovery Status ({initialClaims.length})
        </h2>
        {initialClaims.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
            No active ownership claims yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {initialClaims.map((c) => (
              <article key={c.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5">
                <div>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold capitalize text-foreground">
                    {c.status.replace(/_/g, ' ')}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-foreground">{c.itemTitle}</h3>
                  <p className="text-sm text-muted-foreground">{c.itemLocation}</p>
                </div>
                <Link href={`/claims/${c.id}`} className={buttonVariants({ variant: 'outline', size: 'sm', className: 'w-fit' })}>
                  Open Verification &amp; Handover
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
