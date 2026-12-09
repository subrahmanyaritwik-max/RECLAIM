import Link from 'next/link'
import { AlertTriangle, ArrowRight, Bot, Clock, FileText, FlaskConical, ImageIcon, MapPin, Sparkles, Tag } from 'lucide-react'
import { SafeImage } from '@/components/safe-image'
import { StatusBadge } from '@/components/item-card'
import { formatDateTime, type Item } from '@/lib/items'
import type { DemoMatch, EvidenceKind } from '@/lib/matches'
import type { MatchEvidenceItem } from '@/lib/db/schema'
import type { HydratedMatch } from '@/lib/services/matching-service'
import { cn } from '@/lib/utils'

const EVIDENCE_ICONS: Record<EvidenceKind | MatchEvidenceItem['kind'], typeof ImageIcon> = {
  image: ImageIcon,
  description: FileText,
  location: MapPin,
  time: Clock,
  category: Tag,
  distinctive: Sparkles,
}

function strength(score: number) {
  if (score >= 80) return 'Strong'
  if (score >= 60) return 'Moderate'
  return 'Weak'
}

function SidePanel({
  label,
  status,
  title,
  image,
  alt,
  meta,
  href,
}: {
  label: string
  status: Item['status']
  title: string
  image: string
  alt: string
  meta: string[]
  href?: string
}) {
  return (
    <figure className="flex flex-col gap-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-muted">
        <SafeImage src={image} alt={alt} fallbackLabel={title} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
        <StatusBadge status={status} className="absolute left-2.5 top-2.5" />
      </div>
      <figcaption className="flex flex-col gap-1">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        {href ? (
          <Link href={href} className="text-[15px] font-semibold text-foreground hover:text-brand">
            {title}
          </Link>
        ) : (
          <span className="text-[15px] font-semibold text-foreground">{title}</span>
        )}
        {meta.map((line) => (
          <span key={line} className="text-sm text-muted-foreground">
            {line}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

export function MatchComparison({
  match,
  found,
  hydratedMatch,
  headingLevel = 'h3',
}: {
  match?: DemoMatch
  found?: Item
  hydratedMatch?: HydratedMatch
  headingLevel?: 'h2' | 'h3'
}) {
  const Heading = headingLevel

  const isDemo = hydratedMatch ? hydratedMatch.isDemo : Boolean(match?.isDemo)
  const matchId = hydratedMatch ? hydratedMatch.id : match?.id ?? ''
  const lostTitle = hydratedMatch ? hydratedMatch.lostItem.title : match?.lost.title ?? ''
  const lostImage = hydratedMatch ? hydratedMatch.lostItem.image : match?.lost.image ?? ''
  const lostLocation = hydratedMatch ? hydratedMatch.lostItem.location : match?.lost.location ?? ''
  const lostTime = hydratedMatch ? hydratedMatch.lostItem.reportedAt : match?.lost.lostAt ?? ''
  const lostHref = hydratedMatch ? `/items/${hydratedMatch.lostItem.id}` : undefined

  const foundId = hydratedMatch ? hydratedMatch.foundItem.id : found?.id ?? ''
  const foundTitle = hydratedMatch ? hydratedMatch.foundItem.title : found?.title ?? ''
  const foundImage = hydratedMatch ? hydratedMatch.foundItem.image : found?.image ?? ''
  const foundLocation = hydratedMatch ? hydratedMatch.foundItem.location : found?.location ?? ''
  const foundTime = hydratedMatch ? hydratedMatch.foundItem.reportedAt : found?.reportedAt ?? ''

  const confidence = hydratedMatch ? hydratedMatch.overallConfidence : match?.confidence ?? 0
  const summary = hydratedMatch ? hydratedMatch.summary : match?.summary ?? ''
  const evidence = hydratedMatch ? hydratedMatch.evidence : match?.evidence ?? []
  const conflicts = hydratedMatch?.conflictingEvidence ?? []

  return (
    <article className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1.5">
          {isDemo ? (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-dashed border-brand/40 bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
              <FlaskConical className="size-3" aria-hidden />
              Demo record
            </span>
          ) : (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
              <Bot className="size-3" aria-hidden />
              AI Evidence Match
            </span>
          )}
          <Heading className="text-lg font-semibold text-foreground text-balance">
            Possible match: {lostTitle}
          </Heading>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{summary}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 rounded-xl bg-muted px-4 py-3">
          <div
            className="relative size-12 rounded-full"
            style={{ background: `conic-gradient(var(--brand) ${confidence * 3.6}deg, var(--border) 0deg)` }}
            aria-hidden
          >
            <span className="absolute inset-1 rounded-full bg-muted" />
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-semibold tabular-nums text-foreground">{confidence}%</span>
            <span className="text-xs text-muted-foreground">match confidence</span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 sm:gap-6">
        <SidePanel
          label="Owner's report"
          status="lost"
          title={lostTitle}
          image={lostImage}
          alt={`Owner's photo of the lost item: ${lostTitle}`}
          meta={[lostLocation, `Lost ${formatDateTime(lostTime)}`]}
          href={lostHref}
        />
        <SidePanel
          label="Found listing"
          status="found"
          title={foundTitle}
          image={foundImage}
          alt={`Photo of the found item: ${foundTitle}`}
          meta={[foundLocation, `Found ${formatDateTime(foundTime)}`]}
          href={`/items/${foundId}`}
        />
      </div>

      {conflicts.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <div>
            <span className="font-semibold">Conflicting evidence detected:</span> {conflicts.join(' ')}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <h4 className="text-sm font-semibold text-foreground">Why this was suggested</h4>
        <ul className="grid gap-3 sm:grid-cols-2">
          {evidence.map((ev) => {
            const Icon = EVIDENCE_ICONS[ev.kind] ?? Sparkles
            return (
              <li key={ev.kind} className="flex flex-col gap-2.5 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Icon className="size-4 text-brand" aria-hidden />
                    {ev.label}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      ev.score >= 80 ? 'text-success' : ev.score >= 60 ? 'text-accent-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {strength(ev.score)} · {ev.score}
                  </span>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                  role="meter"
                  aria-label={`${ev.label} evidence`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={ev.score}
                >
                  <div className="h-full rounded-full bg-brand" style={{ width: `${ev.score}%` }} />
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{ev.explanation}</p>
              </li>
            )
          })}
        </ul>
      </div>

      <footer className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Real matches are released only after the owner passes ownership verification.</p>
        <div className="flex flex-wrap items-center gap-4">
          {matchId && (
            <Link href={`/matches/${matchId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              Open AI investigation
              <Bot className="size-4" aria-hidden />
            </Link>
          )}
          <Link href={`/items/${foundId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
            View found listing
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </footer>
    </article>
  )
}
