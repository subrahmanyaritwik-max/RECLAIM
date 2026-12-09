import { FlaskConical } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8', className)}>{children}</div>
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn('text-sm font-semibold text-brand', className)}>{children}</p>
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
}: {
  eyebrow?: string
  title: string
  description?: string
  align?: 'left' | 'center'
}) {
  return (
    <div className={cn('flex max-w-2xl flex-col gap-3', align === 'center' && 'mx-auto items-center text-center')}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl">{title}</h2>
      {description && <p className="text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">{description}</p>}
    </div>
  )
}

export function PageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <section className="border-b border-border bg-muted">
      <Container className="flex flex-col gap-4 py-14 sm:py-20">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl">{title}</h1>
        <p className="max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">{description}</p>
      </Container>
    </section>
  )
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-border bg-background/95 px-2 py-0.5 text-xs font-medium text-muted-foreground',
        className,
      )}
    >
      <FlaskConical className="size-3" aria-hidden />
      Demo
    </span>
  )
}

export function DemoNotice({ className }: { className?: string }) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-3 rounded-xl border border-border bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground',
        className,
      )}
    >
      <FlaskConical className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
      <p>
        <span className="font-medium text-foreground">These are sample listings.</span> They show how reports will
        appear once the reporting service is live. No real belongings or people are represented.
      </p>
    </div>
  )
}
