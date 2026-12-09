import { EyeOff, KeyRound, Building2, Flag } from 'lucide-react'
import { Container, SectionHeading } from '@/components/shared'

const PRINCIPLES = [
  {
    icon: KeyRound,
    title: 'Proof before handover',
    description: 'Claimants answer private questions set from details the public listing never shows.',
  },
  {
    icon: EyeOff,
    title: 'Private by default',
    description: 'Names, emails and student numbers are never displayed. Messages are relayed, not shared.',
  },
  {
    icon: Building2,
    title: 'Staffed collection points',
    description: 'Valuables and ID cards are held at campus security or library desks, not with strangers.',
  },
  {
    icon: Flag,
    title: 'Reports are moderated',
    description: 'Suspicious claims and duplicate listings can be flagged and are reviewed by campus staff.',
  },
]

export function TrustSafety() {
  return (
    <section id="trust" className="scroll-mt-20 bg-primary py-20 text-primary-foreground sm:py-24" aria-labelledby="trust-heading">
      <Container className="flex flex-col gap-12">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold text-primary-foreground/70">Trust &amp; safety</p>
          <h2 id="trust-heading" className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Designed so the right person gets it back
          </h2>
          <p className="text-base leading-relaxed text-pretty text-primary-foreground/75 sm:text-lg">
            Returning a lost item means handling personal belongings and personal data. We treat both carefully.
          </p>
        </div>
        <ul className="grid gap-px overflow-hidden rounded-2xl border border-primary-foreground/15 bg-primary-foreground/15 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map((item) => (
            <li key={item.title} className="flex flex-col gap-4 bg-primary p-6">
              <item.icon className="size-6 text-primary-foreground/80" aria-hidden />
              <h3 className="text-lg font-semibold">{item.title}</h3>
              <p className="text-[15px] leading-relaxed text-primary-foreground/70">{item.description}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
