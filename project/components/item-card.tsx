import { SafeImage } from '@/components/safe-image'
import Link from 'next/link'
import { ArrowRight, Calendar, CheckCircle2, MapPin } from 'lucide-react'
import { type Item, formatDate } from '@/lib/items'
import type { PublicItem } from '@/lib/services/items-service'
import { DemoBadge } from '@/components/shared'
import { cn } from '@/lib/utils'

type CardItem = Item | PublicItem

export function StatusBadge({ status, className }: { status: Item['status']; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold',
        status === 'found' ? 'bg-success-soft text-success' : 'bg-accent text-accent-foreground',
        className,
      )}
    >
      {status === 'found' ? 'Found' : 'Lost'}
    </span>
  )
}

export function ItemCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card" aria-hidden>
      <div className="aspect-[4/3] animate-pulse bg-muted" />
      <div className="flex flex-col gap-3 p-5">
        <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}

export function ItemCard({ item }: { item: CardItem }) {
  const lifecycle = 'lifecycleStatus' in item ? item.lifecycleStatus : 'open'
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(16,24,40,0.18)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <SafeImage
          src={item.image}
          alt={`Photo of the ${item.status} item: ${item.title}`}
          fallbackLabel={item.title}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <StatusBadge status={item.status} />
          {lifecycle === 'recovered' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
              <CheckCircle2 className="size-3" aria-hidden />
              Recovered
            </span>
          )}
        </div>
        {item.isDemo && <DemoBadge className="absolute right-3 top-3" />}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-foreground">
            <Link href={`/items/${item.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {item.title}
            </Link>
          </h3>
          <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {item.category}
          </span>
        </div>
        <dl className="flex flex-col gap-1.5 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Location</dt>
            <MapPin className="size-4 shrink-0" aria-hidden />
            <dd className="truncate">{item.location}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">{item.status === 'found' ? 'Found on' : 'Lost on'}</dt>
            <Calendar className="size-4 shrink-0" aria-hidden />
            <dd>{formatDate(item.reportedAt)}</dd>
          </div>
        </dl>
        <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-sm font-medium">
          <span className="text-muted-foreground">
            {lifecycle === 'recovered'
              ? 'Returned to owner'
              : item.status === 'found'
                ? 'Is this yours?'
                : 'Seen this?'}
          </span>
          <span className="inline-flex items-center gap-1 text-brand">
            View details
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
      <span className="pointer-events-none absolute inset-0 rounded-2xl ring-brand ring-offset-2 group-has-[a:focus-visible]:ring-2" />
    </article>
  )
}
