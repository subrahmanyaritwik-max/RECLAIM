import Link from 'next/link'
import { RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Logo({ className, onClick }: { className?: string; onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={cn('flex items-center gap-2.5 rounded-lg text-foreground', className)}
      aria-label="RECLAIM AI home"
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <RotateCcw className="size-4" strokeWidth={2.5} aria-hidden />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">
        RECLAIM <span className="text-brand">AI</span>
      </span>
    </Link>
  )
}
