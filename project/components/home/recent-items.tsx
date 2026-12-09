import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ItemCard } from '@/components/item-card'
import { Container, DemoNotice, SectionHeading } from '@/components/shared'
import { buttonVariants } from '@/components/ui/button'
import { listPublicItems } from '@/lib/services/items-service'

export async function RecentItems() {
  const { items: allFound, source } = await listPublicItems({ kind: 'found', sort: 'newest' })
  const items = allFound.slice(0, 6)

  return (
    <section className="py-20 sm:py-24" aria-labelledby="recent-heading">
      <Container className="flex flex-col gap-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div id="recent-heading">
            <SectionHeading
              eyebrow="Recently found"
              title="Handed in around campus"
              description="Recognise something? Open the listing to start a verified claim."
            />
          </div>
          <Link
            href="/browse?status=found"
            className={buttonVariants({ variant: 'outline', className: 'h-10 px-4 text-sm' })}
          >
            View all found items
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        {source === 'demo-fallback' && <DemoNotice />}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      </Container>
    </section>
  )
}
