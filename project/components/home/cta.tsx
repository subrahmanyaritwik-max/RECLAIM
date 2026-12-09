import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { Container } from '@/components/shared'

export function Cta() {
  return (
    <section className="py-20 sm:py-24">
      <Container>
        <div className="flex flex-col items-start justify-between gap-8 rounded-3xl border border-border bg-muted p-8 sm:p-12 md:flex-row md:items-center">
          <div className="flex max-w-xl flex-col gap-3">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground">
              Found something that isn&apos;t yours?
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              It takes two minutes to report it. You&apos;ll help someone on campus get their day back.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href="/report-found" className={buttonVariants({ className: 'h-12 px-6 text-[15px]' })}>
              Report Found Item
            </Link>
            <Link href="/report-lost" className={buttonVariants({ variant: 'outline', className: 'h-12 px-6 text-[15px]' })}>
              Report Lost Item
            </Link>
          </div>
        </div>
      </Container>
    </section>
  )
}
