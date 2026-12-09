import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export const inputClass =
  'h-11 w-full rounded-lg border border-input bg-background px-3.5 text-[15px] text-foreground shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors placeholder:text-muted-foreground/70 focus-visible:border-brand focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-destructive aria-invalid:ring-destructive/15 disabled:opacity-60'

export function Field({
  id,
  label,
  hint,
  error,
  optional,
  children,
  className,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  optional?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="flex items-center justify-between text-sm font-medium text-foreground">
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-sm text-destructive">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export function describedBy(id: string, error?: string, hint?: string) {
  if (error) return `${id}-error`
  if (hint) return `${id}-hint`
  return undefined
}

type AlertTone = 'success' | 'error' | 'info'

const toneStyles: Record<AlertTone, string> = {
  success: 'border-success/25 bg-success-soft text-foreground [&_svg]:text-success',
  error: 'border-destructive/25 bg-destructive/5 text-foreground [&_svg]:text-destructive',
  info: 'border-brand/20 bg-accent text-foreground [&_svg]:text-brand',
}

const toneIcons: Record<AlertTone, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

export function FormAlert({
  tone,
  title,
  children,
  className,
}: {
  tone: AlertTone
  title: string
  children?: React.ReactNode
  className?: string
}) {
  const Icon = toneIcons[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm leading-relaxed', toneStyles[tone], className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{title}</p>
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  )
}
