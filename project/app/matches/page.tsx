import type { Metadata } from 'next'
import { Info } from 'lucide-react'
import { Container, PageHeader } from '@/components/shared'
import { MatchComparison } from '@/components/matching/match-comparison'
import { listMatches } from '@/lib/services/matching-service'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'AI Matches',
  description: 'Explainable AI candidate matches between lost reports and found items.',
}

export default async function MatchesPage() {
  const { matches, source } = await listMatches()

  return (
    <>
      <PageHeader
        eyebrow="AI matching"
        title="Explainable evidence-based matches"
        description="Every candidate pairs CLIP visual similarity, Sentence-Transformer semantics, campus proximity and timing into transparent evidence."
      />
      <Container className="flex flex-col gap-8 py-12 sm:py-16">
        {source === 'demo-fallback' && (
          <div role="note" className="flex items-start gap-3 rounded-xl border border-dashed border-brand/40 bg-accent px-4 py-3 text-sm leading-relaxed text-accent-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">Demo fallback active.</span> Connect Neon PostgreSQL and submit lost/found reports to generate live matches from CLIP and Sentence Transformers.
            </p>
          </div>
        )}
        <div className="flex flex-col gap-8">
          {matches.length > 0 ? (
            matches.map((m) => <MatchComparison key={m.id} hydratedMatch={m} headingLevel="h2" />)
          ) : (
            <p className="rounded-2xl border border-border bg-card p-8 text-center text-muted-foreground">
              No candidate matches yet. Submit a lost and found report to trigger AI matching.
            </p>
          )}
        </div>
      </Container>
    </>
  )
}
