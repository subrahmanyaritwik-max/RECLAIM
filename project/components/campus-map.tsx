'use client'

import { MapPin, ShieldCheck } from 'lucide-react'
import { CAMPUS_ROUTES, CAMPUS_ZONES } from '@/lib/campus'
import type { PublicItem } from '@/lib/services/items-service'
import { cn } from '@/lib/utils'

export function CampusMemoryMap({
  items,
  selectedLocation,
  onSelectLocation,
}: {
  items: PublicItem[]
  selectedLocation?: string
  onSelectLocation?: (location: string) => void
}) {
  const counts = new Map<string, { lost: number; found: number }>()
  for (const item of items) {
    const prev = counts.get(item.location) ?? { lost: 0, found: 0 }
    if (item.status === 'found') prev.found += 1
    else prev.lost += 1
    counts.set(item.location, prev)
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="campus-map-heading">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 id="campus-map-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
            <MapPin className="size-4 text-brand" aria-hidden />
            Campus Memory Map
          </h2>
          <p className="text-sm text-muted-foreground">
            Live report density and walking-route proximity used by the Intelligent Matching Agent.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-success" /> Found
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-brand" /> Lost
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden /> Handover Desk
          </span>
        </div>
      </div>

      <div className="relative h-64 w-full overflow-hidden rounded-xl border border-border bg-muted/60">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" aria-hidden>
          {CAMPUS_ROUTES.map(([from, to]) => {
            const a = CAMPUS_ZONES.find((z) => z.name === from)
            const b = CAMPUS_ZONES.find((z) => z.name === to)
            if (!a || !b) return null
            return (
              <line
                key={`${from}-${to}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="currentColor"
                strokeDasharray="1.5 1.5"
                className="text-border"
                strokeWidth="0.6"
              />
            )
          })}
        </svg>

        {CAMPUS_ZONES.map((zone) => {
          const stat = counts.get(zone.name) ?? { lost: 0, found: 0 }
          const total = stat.lost + stat.found
          const active = selectedLocation === zone.name
          return (
            <button
              key={zone.name}
              type="button"
              onClick={() => onSelectLocation?.(active ? 'all' : zone.name)}
              style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
              className={cn(
                'absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-background/95 px-2.5 py-1.5 text-left shadow-sm transition-all hover:border-brand hover:shadow-md',
                active ? 'border-brand ring-2 ring-brand/25' : 'border-border',
              )}
              title={`${zone.name}: ${stat.found} found, ${stat.lost} lost`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-foreground">{zone.shortName}</span>
                {zone.hasDesk && <ShieldCheck className="size-3 text-primary" aria-hidden />}
              </div>
              {total > 0 && (
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium">
                  {stat.found > 0 && <span className="text-success">{stat.found}F</span>}
                  {stat.lost > 0 && <span className="text-brand">{stat.lost}L</span>}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
