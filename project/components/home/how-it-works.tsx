import Link from 'next/link'
import { ArrowRight, FileText, Handshake, ScanSearch, ShieldCheck } from 'lucide-react'
import { Container, SectionHeading } from '@/components/shared'

export const STEPS = [
  {
    icon: FileText,
    title: 'Report your missing item',
    description: 'Describe what you lost, add a photo if you have one, and tell us where and when you last had it.',
  },
  {
    icon: ScanSearch,
    title: 'AI searches for potential matches',
    description: 'Your report is compared against found items using photos, descriptions, locations and timestamps.',
  },
  {
    icon: ShieldCheck,
    title: 'Verify ownership',
    description: 'Answer questions only the owner would know. Finders never see your personal details.',
  },
  {
    icon: Handshake,
    title: 'Recover your belonging',
    description: 'Collect it from a staffed campus desk or arrange a safe handover with the finder.',
  },
]

export function HowItWorks() {
  return (
    <section className="bg-muted py-20 sm:py-24" aria-labelledby="how-heading">
      <Container className="flex flex-col gap-12">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div id="how-heading">
            <SectionHeading
              eyebrow="How it works"
              title="Four steps from lost to found"
              description="A clear process that keeps the right item going to the right person."
            />
          </div>
          <Link
            href="/how-it-works"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
          >
            See the full process
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <step.icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-medium text-muted-foreground">Step {index + 1}</span>
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="text-[15px] leading-relaxed text-muted-foreground">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}
