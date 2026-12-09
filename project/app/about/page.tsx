import type { Metadata } from 'next'
import { SafeImage } from '@/components/safe-image'
import { Building2, GraduationCap, Plane, ShoppingBag } from 'lucide-react'
import { Container, PageHeader, SectionHeading } from '@/components/shared'
import { Cta } from '@/components/home/cta'

export const metadata: Metadata = {
  title: 'About',
  description: 'Why RECLAIM AI exists and where it is headed.',
}

const ROADMAP = [
  { icon: GraduationCap, title: 'University campuses', status: 'Now', description: 'Libraries, lecture halls, sports centres and residences.' },
  { icon: Building2, title: 'Offices & co-working', status: 'Next', description: 'Shared desks, meeting rooms and reception points.' },
  { icon: Plane, title: 'Transit & airports', status: 'Later', description: 'Stations, airlines and ride services with central desks.' },
  { icon: ShoppingBag, title: 'Venues & retail', status: 'Later', description: 'Malls, stadiums, hotels and event spaces.' },
]

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About"
        title="Lost & Found, rebuilt for how people actually lose things"
        description="Most lost items are handed in. Most are never collected. The problem isn't honesty — it's that owners and finders can't find each other."
      />

      <section className="py-16 sm:py-20">
        <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-muted">
            <SafeImage
              src="/images/hero.jpg"
              fallbackLabel="Campus lost & found"
              alt="Everyday student belongings laid out on a table"
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col gap-10">
            <div className="flex flex-col gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">Our mission</h2>
              <p className="text-lg leading-relaxed text-muted-foreground">
                Make returning a lost item as easy as losing one. We replace scattered spreadsheets, noticeboards and
                group chats with one searchable place — and use AI to do the tedious comparing for you.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">Why start on campus</h2>
              <p className="text-lg leading-relaxed text-muted-foreground">
                Universities are small cities: thousands of people, dozens of buildings and a constant flow of laptops,
                IDs and water bottles left behind. If it works here, it works anywhere.
              </p>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-border bg-muted py-16 sm:py-20" aria-labelledby="roadmap-heading">
        <Container className="flex flex-col gap-10">
          <div id="roadmap-heading">
            <SectionHeading eyebrow="Where we're headed" title="Starting with campuses, built for everywhere" />
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROADMAP.map((stage) => (
              <li key={stage.title} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
                <div className="flex items-center justify-between">
                  <stage.icon className="size-6 text-brand" aria-hidden />
                  <span
                    className={
                      stage.status === 'Now'
                        ? 'rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success'
                        : 'rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground'
                    }
                  >
                    {stage.status}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-semibold text-foreground">{stage.title}</h3>
                  <p className="text-[15px] leading-relaxed text-muted-foreground">{stage.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <Cta />
    </>
  )
}
