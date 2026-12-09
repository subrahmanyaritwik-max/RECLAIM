import Link from 'next/link'
import { ArrowRight, Clock, FileText, ImageIcon, MapPin, ShieldCheck } from 'lucide-react'
import { Container, SectionHeading } from '@/components/shared'
import { MatchComparison } from '@/components/matching/match-comparison'
import { DEMO_MATCHES, resolveMatch } from '@/lib/matches'

const SIGNALS = [
  {
    icon: ImageIcon,
    title: 'Visual Fingerprint (CLIP)',
    description: 'Extracts colour, shape, material and distinctive marks from photos using CLIP image embeddings.',
    example: 'Navy bottle · stickers on side',
  },
  {
    icon: FileText,
    title: 'Semantic Descriptions',
    description: 'Understands descriptions by meaning via Sentence Transformers, so "AirPods case" and "white earbuds" match.',
    example: '"earbuds" ≈ "wireless headphones"',
  },
  {
    icon: MapPin,
    title: 'Campus Proximity',
    description: 'Models campus buildings and common walking routes so nearby losses and finds rank higher.',
    example: 'Library L2 → Library desk',
  },
  {
    icon: Clock,
    title: 'Timestamps & Agents',
    description: 'Evaluates chronological order and coordinates 3 LangGraph agents to investigate and verify ownership.',
    example: 'Lost 14:10 · Found 15:20',
  },
]

export function AiMatching() {
  const featured = resolveMatch(DEMO_MATCHES[0])
  return (
    <section className="py-20 sm:py-24" aria-labelledby="ai-heading">
      <Container className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="flex flex-col gap-8 lg:sticky lg:top-28 lg:self-start">
          <div id="ai-heading">
            <SectionHeading
              eyebrow="AI investigation"
              title="Four signals, three specialised agents"
              description="RECLAIM AI combines computer vision, semantic embeddings, campus proximity and LangGraph agents to surface explainable candidates."
            />
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted p-4 text-sm leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <p>
              High similarity alone never marks an item recovered. Our Ownership Verification Agent generates private
              questions from hidden item details before release.
            </p>
          </div>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2">
          {SIGNALS.map((signal) => (
            <li key={signal.title} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
              <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <signal.icon className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col gap-2">
                <h3 className="text-lg font-semibold text-foreground">{signal.title}</h3>
                <p className="text-[15px] leading-relaxed text-muted-foreground">{signal.description}</p>
              </div>
              <p className="mt-auto rounded-lg bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
                {signal.example}
              </p>
            </li>
          ))}
        </ul>
      </Container>
      {featured && (
        <Container className="mt-14 flex flex-col gap-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <h3 className="text-xl font-semibold text-foreground">Example evidence-based investigation</h3>
            <Link href="/matches" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
              Explore AI matches
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <MatchComparison match={featured} found={featured.found} />
        </Container>
      )}
    </section>
  )
}
