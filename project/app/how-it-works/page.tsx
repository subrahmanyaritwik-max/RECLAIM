import type { Metadata } from 'next'
import { ChevronDown } from 'lucide-react'
import { Container, PageHeader, SectionHeading } from '@/components/shared'
import { STEPS } from '@/components/home/how-it-works'
import { AiMatching } from '@/components/home/ai-matching'
import { Cta } from '@/components/home/cta'

export const metadata: Metadata = {
  title: 'How It Works',
  description: 'How RECLAIM AI connects lost belongings with the people who find them.',
}

const FINDER_STEPS = [
  { title: 'Report what you found', description: 'Add a photo, the location and roughly when you found it.' },
  { title: 'Drop it off safely', description: 'Leave valuables at campus security or the library desk, or keep it with you if you prefer.' },
  { title: 'Get notified', description: "We'll let you know when the owner has been verified and collected it." },
]

const FAQS = [
  {
    q: 'Does it cost anything?',
    a: 'No. RECLAIM AI is free for students and staff at participating campuses.',
  },
  {
    q: 'How do you stop the wrong person claiming my item?',
    a: "Claimants answer questions about details that aren't shown publicly, such as a hidden mark, a lock screen image or what's inside. Campus staff release items only after a successful verification.",
  },
  {
    q: 'Will the finder see my name or email?',
    a: 'No. Contact details are never shown on listings, and any messages are relayed through the platform.',
  },
  {
    q: 'How does RECLAIM AI match items?',
    a: 'RECLAIM AI uses CLIP visual fingerprinting, Sentence-Transformer semantic text embeddings, campus location proximity and timestamp analysis, coordinated by three specialised LangGraph investigation agents.',
  },
  {
    q: 'What happens to unclaimed items?',
    a: "Each campus follows its own policy — typically items are held for 30–90 days before being donated or securely disposed of.",
  },
]

export default function HowItWorksPage() {
  return (
    <>
      <PageHeader
        eyebrow="How it works"
        title="A simple, careful path back to its owner"
        description="Whether you lost something or found it, here's what happens from the moment you file a report."
      />

      <section className="py-16 sm:py-20" aria-labelledby="owner-heading">
        <Container className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-8">
            <h2 id="owner-heading" className="text-2xl font-semibold tracking-tight text-foreground">
              If you lost something
            </h2>
            <ol className="flex flex-col">
              {STEPS.map((step, index) => (
                <li key={step.title} className="relative flex gap-5 pb-8 last:pb-0">
                  {index < STEPS.length - 1 && <span className="absolute left-5 top-11 bottom-0 w-px bg-border" aria-hidden />}
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <step.icon className="size-5" aria-hidden />
                  </span>
                  <div className="flex flex-col gap-1 pt-1.5">
                    <h3 className="font-semibold text-foreground">{step.title}</h3>
                    <p className="text-[15px] leading-relaxed text-muted-foreground">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-col gap-8">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">If you found something</h2>
            <ol className="flex flex-col">
              {FINDER_STEPS.map((step, index) => (
                <li key={step.title} className="relative flex gap-5 pb-8 last:pb-0">
                  {index < FINDER_STEPS.length - 1 && <span className="absolute left-5 top-11 bottom-0 w-px bg-border" aria-hidden />}
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-sm font-semibold text-foreground">
                    {index + 1}
                  </span>
                  <div className="flex flex-col gap-1 pt-1.5">
                    <h3 className="font-semibold text-foreground">{step.title}</h3>
                    <p className="text-[15px] leading-relaxed text-muted-foreground">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      <div className="border-t border-border">
        <AiMatching />
      </div>

      <section id="faq" className="scroll-mt-20 border-t border-border bg-muted py-16 sm:py-20" aria-labelledby="faq-heading">
        <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div id="faq-heading">
            <SectionHeading eyebrow="FAQ" title="Common questions" />
          </div>
          <div className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="pt-3 text-[15px] leading-relaxed text-muted-foreground">{faq.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      <Cta />
    </>
  )
}
