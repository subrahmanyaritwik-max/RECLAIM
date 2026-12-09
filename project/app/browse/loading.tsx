import { Container } from '@/components/shared'
import { ItemCardSkeleton } from '@/components/item-card'

export default function BrowseLoading() {
  return (
    <div role="status" aria-label="Loading items">
      <div className="border-b border-border bg-muted">
        <Container className="flex flex-col gap-4 py-14 sm:py-20">
          <div className="h-4 w-28 animate-pulse rounded bg-border" />
          <div className="h-11 w-2/3 max-w-xl animate-pulse rounded-lg bg-border" />
          <div className="h-5 w-1/2 max-w-md animate-pulse rounded bg-border" />
        </Container>
      </div>
      <Container className="flex flex-col gap-8 py-12 sm:py-16">
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-muted" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <ItemCardSkeleton key={i} />
          ))}
        </div>
      </Container>
      <span className="sr-only">Loading items…</span>
    </div>
  )
}
