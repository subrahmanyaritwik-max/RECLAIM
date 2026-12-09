import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Calendar, MapPin, ShieldCheck, Sparkles, Tag } from 'lucide-react'
import { formatDateTime } from '@/lib/items'
import { getPublicItemById } from '@/lib/services/items-service'
import { listMatches } from '@/lib/services/matching-service'
import { SafeImage } from '@/components/safe-image'
import { Container, DemoBadge, DemoNotice } from '@/components/shared'
import { StatusBadge } from '@/components/item-card'
import { buttonVariants } from '@/components/ui/button'
import { MatchComparison } from '@/components/matching/match-comparison'
import { FlagItemButton, StartClaimButton } from '@/components/items/item-actions'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const item = await getPublicItemById((await params).id)
  return { title: item ? item.title : 'Item not found' }
}

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const item = await getPublicItemById(id)
  if (!item) notFound()

  const isFound = item.status === 'found'
  const { matches } = await listMatches(item.id)
  const va = item.visualAttributes

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <Link href="/browse" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Back to all items
      </Link>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="relative aspect-square overflow-hidden rounded-3xl border border-border bg-muted">
          <SafeImage
            src={item.image}
            alt={`Photo of the ${item.status} item: ${item.title}`}
            fallbackLabel={item.title}
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>

        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={item.status} />
              <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium capitalize text-foreground">
                {item.lifecycleStatus}
              </span>
              {item.isDemo && <DemoBadge />}
            </div>
            <h1 className="text-4xl font-semibold tracking-tight text-balance text-foreground">{item.title}</h1>
            <p className="text-lg leading-relaxed text-muted-foreground">{item.description}</p>
          </div>

          <dl className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
            <div className="flex flex-col gap-1 bg-card p-5">
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="size-4" aria-hidden />
                {isFound ? 'Found at' : 'Last seen at'}
              </dt>
              <dd className="font-semibold text-foreground">{item.location}</dd>
              <dd className="text-sm text-muted-foreground">{item.locationDetail || 'No extra landmark noted'}</dd>
            </div>
            <div className="flex flex-col gap-1 bg-card p-5">
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="size-4" aria-hidden />
                Reported
              </dt>
              <dd className="font-semibold text-foreground">{formatDateTime(item.reportedAt)}</dd>
            </div>
            <div className="flex flex-col gap-1 bg-card p-5 sm:col-span-2">
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <Tag className="size-4" aria-hidden />
                Category
              </dt>
              <dd className="font-semibold text-foreground">{item.category}</dd>
            </div>
          </dl>

          {(va || item.aiSummary) && (
            <section className="flex flex-col gap-3 rounded-2xl border border-brand/20 bg-accent/45 p-5" aria-label="AI Visual Fingerprint">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Sparkles className="size-4 text-brand" aria-hidden />
                  Visual Fingerprint (CLIP Analysis)
                </h2>
                {va?.model && <span className="font-mono text-[11px] text-muted-foreground">{va.model}</span>}
              </div>
              {item.aiSummary && <p className="text-sm leading-relaxed text-muted-foreground">{item.aiSummary}</p>}
              {va && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                    Object: {va.mainObject}
                  </span>
                  <span className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                    Colour: {va.primaryColor}
                  </span>
                  <span className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                    Material: {va.material}
                  </span>
                  <span className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                    Shape: {va.shape}
                  </span>
                  {va.brand && (
                    <span className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                      Brand: {va.brand}
                    </span>
                  )}
                  {va.distinctiveMarks.map((mark) => (
                    <span key={mark} className="rounded-md border border-brand/30 bg-background px-2.5 py-1 text-xs font-medium text-brand">
                      {mark}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          <div className="flex flex-col gap-4 rounded-2xl bg-muted p-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
              <div className="flex flex-col gap-1">
                <h2 className="font-semibold text-foreground">{isFound ? 'Is this yours?' : 'Have you seen this?'}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {isFound
                    ? "Start a verified claim. You'll answer private questions generated by our Ownership Verification Agent before it's released."
                    : 'If you found something like this, report it and RECLAIM AI will automatically match and notify the owner.'}
                </p>
              </div>
            </div>
            {isFound ? (
              <StartClaimButton
                itemId={item.id}
                matchId={matches[0]?.id}
                disabled={item.lifecycleStatus === 'recovered' || item.lifecycleStatus === 'withdrawn'}
              />
            ) : (
              <Link href="/report-found" className={buttonVariants({ className: 'h-11 w-full px-5 text-[15px] sm:w-fit' })}>
                Report Found Item
              </Link>
            )}
          </div>

          <FlagItemButton itemId={item.id} />

          {item.isDemo && <DemoNotice />}
        </div>
      </div>

      {matches.length > 0 && (
        <section aria-labelledby="matches-heading" className="flex flex-col gap-5 border-t border-border pt-10">
          <h2 id="matches-heading" className="text-2xl font-semibold tracking-tight text-foreground">
            Candidate AI Matches
          </h2>
          {matches.map((m) => (
            <MatchComparison key={m.id} hydratedMatch={m} />
          ))}
        </section>
      )}
    </Container>
  )
}
