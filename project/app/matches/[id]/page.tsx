import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Container, PageHeader } from '@/components/shared'
import { InvestigationView } from '@/components/matching/investigation-view'
import { getMatchById } from '@/lib/services/matching-service'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'AI Investigation',
  description: 'Multi-agent LangGraph investigation and evidence breakdown.',
}

export default async function MatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const match = await getMatchById(id)
  if (!match) notFound()

  return (
    <>
      <PageHeader
        eyebrow="Multi-agent investigation"
        title={`Investigation: ${match.foundItem.title}`}
        description="Inspect visual fingerprints, semantic similarity, campus proximity, and LangGraph agent reasoning before starting ownership verification."
      />
      <Container className="flex flex-col gap-6 py-10 sm:py-14">
        <Link href="/matches" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Back to all matches
        </Link>
        <InvestigationView initialMatch={match} />
      </Container>
    </>
  )
}
