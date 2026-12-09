import { Check } from 'lucide-react'
import type { ItemStatus } from '@/lib/items'
import { Container, PageHeader } from '@/components/shared'
import { ReportForm } from '@/components/report/report-form'

const TIPS: Record<ItemStatus, string[]> = {
  lost: [
    'Report as soon as you can — most items are handed in within 24 hours.',
    'Describe unique marks: stickers, scratches, engravings, keyrings.',
    'Keep one detail to yourself. You may be asked about it to prove ownership.',
  ],
  found: [
    'Hand valuables, IDs and keys to campus security or the library desk.',
    'Photograph the item itself, not anything inside it.',
    "Don't post personal details you see on cards or documents.",
  ],
}

export function ReportPage({ kind }: { kind: ItemStatus }) {
  const isLost = kind === 'lost'
  return (
    <>
      <PageHeader
        eyebrow={isLost ? 'Report lost item' : 'Report found item'}
        title={isLost ? 'Tell us what went missing' : 'Help return something to its owner'}
        description={
          isLost
            ? 'The more detail you share, the better we can match your report against items handed in around campus.'
            : 'A quick, careful report is often all it takes for someone to get their belongings back.'
        }
      />
      <Container className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_320px] lg:gap-16">
        <div className="rounded-3xl border border-border bg-card p-5 sm:p-8">
          <ReportForm kind={kind} />
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start" aria-labelledby="tips-heading">
          <h2 id="tips-heading" className="text-base font-semibold text-foreground">
            {isLost ? 'Tips for a strong report' : 'Before you submit'}
          </h2>
          <ul className="flex flex-col gap-3">
            {TIPS[kind].map((tip) => (
              <li key={tip} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-soft">
                  <Check className="size-3 text-success" aria-hidden />
                </span>
                {tip}
              </li>
            ))}
          </ul>
        </aside>
      </Container>
    </>
  )
}
