import type { Metadata } from 'next'
import { BrowseItems } from '@/components/browse/browse-items'
import { Container, PageHeader } from '@/components/shared'
import { listPublicItems } from '@/lib/services/items-service'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Browse Items',
  description: 'Search lost and found items reported across campus.',
}

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>
}) {
  const params = await searchParams
  const status = params.status === 'found' || params.status === 'lost' ? params.status : 'all'
  const { items, source } = await listPublicItems({ sort: 'newest' })

  return (
    <>
      <PageHeader
        eyebrow="Browse items"
        title="Everything reported on campus"
        description="Search by keyword, or narrow down by category, campus zone and whether the item was lost or found."
      />
      <Container className="py-12 sm:py-16">
        <BrowseItems
          key={`${status}:${params.q ?? ''}`}
          initialStatus={status}
          initialQuery={params.q ?? ''}
          initialItems={items}
          initialSource={source}
        />
      </Container>
    </>
  )
}
