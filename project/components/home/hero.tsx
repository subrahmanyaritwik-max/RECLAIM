import { SafeImage } from '@/components/safe-image'
import Link from 'next/link'
import { ArrowRight, Search, ShieldCheck, GraduationCap } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Container } from '@/components/shared'

const TAGS = [
  { label: 'Navy backpack', place: 'Main Library', className: 'left-[6%] top-[14%]' },
  { label: 'Keys, blue tag', place: 'Residence Halls', className: 'right-[6%] top-[8%] hidden sm:flex' },
  { label: 'Steel bottle', place: 'Lecture Theatre A', className: 'left-[8%] bottom-[34%] hidden sm:flex' },
]

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <Container className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-24">
        <div className="flex flex-col items-start gap-7 animate-in fade-in slide-in-from-bottom-3 duration-700">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-sm font-medium text-muted-foreground">
            <GraduationCap className="size-4 text-brand" aria-hidden />
            Built for university campuses
          </span>
          <h1 className="text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.035em] text-balance text-foreground sm:text-6xl lg:text-7xl">
            Lost something?
            <span className="block text-brand">{"Let's bring it back."}</span>
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
            An intelligent Lost &amp; Found platform that uses AI to connect missing belongings with the people who find
            them.
          </p>
          <form
            role="search"
            action="/browse"
            className="flex w-full max-w-xl items-center gap-2 rounded-2xl border border-border bg-background p-2 shadow-[0_12px_32px_-16px_rgba(16,24,40,0.25)] transition-shadow focus-within:border-brand/60 focus-within:ring-4 focus-within:ring-brand/15"
          >
            <label htmlFor="hero-search" className="sr-only">
              Search lost and found items
            </label>
            <Search className="ml-2.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <input
              id="hero-search"
              name="q"
              type="search"
              placeholder="Try 'black backpack' or 'library'"
              className="h-11 min-w-0 flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button type="submit" className={buttonVariants({ variant: 'default', className: 'h-11 shrink-0 px-5 text-[15px]' })}>
              Search
            </button>
          </form>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href="/report-lost" className={buttonVariants({ className: 'h-12 px-6 text-[15px]' })}>
              Report Lost Item
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/browse?status=found"
              className={buttonVariants({ variant: 'outline', className: 'h-12 px-6 text-[15px]' })}
            >
              <Search className="size-4" aria-hidden />
              Browse Found Items
            </Link>
          </div>
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-success" aria-hidden />
              Ownership verified before handover
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-success" aria-hidden />
              Contact details stay private
            </li>
          </ul>
        </div>

        <div className="relative animate-in fade-in zoom-in-95 duration-700 delay-150 fill-mode-both">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-muted shadow-[0_30px_60px_-30px_rgba(16,24,40,0.35)]">
            <SafeImage
              src="/images/hero.jpg"
              fallbackLabel="Campus lost & found"
              alt="Everyday belongings laid out on a table: a navy backpack, phone, keys, earbuds, student ID, water bottle and notebook"
              fill
              priority
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
            {TAGS.map((tag) => (
              <div
                key={tag.label}
                className={`absolute flex items-center gap-2 rounded-full border border-border bg-background/95 py-1.5 pl-1.5 pr-3 shadow-sm backdrop-blur ${tag.className}`}
              >
                <span className="flex size-5 items-center justify-center rounded-full bg-brand/10">
                  <span className="size-2 rounded-full bg-brand" />
                </span>
                <span className="text-xs font-medium text-foreground">{tag.label}</span>
                <span className="hidden text-xs text-muted-foreground md:inline">{tag.place}</span>
              </div>
            ))}
          </div>

          <div className="absolute -bottom-6 left-4 right-4 flex items-center gap-4 rounded-2xl border border-border bg-background p-4 shadow-[0_20px_40px_-20px_rgba(16,24,40,0.3)] sm:left-auto sm:right-6 sm:w-80">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success-soft">
              <ShieldCheck className="size-5 text-success" aria-hidden />
            </span>
            <div className="flex flex-col">
              <p className="text-sm font-semibold text-foreground">Every match is reviewed</p>
              <p className="text-sm text-muted-foreground">Owners answer private questions first.</p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
