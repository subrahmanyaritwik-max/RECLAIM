'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { Search, SearchX } from 'lucide-react'
import { CATEGORIES, LOCATIONS } from '@/lib/items'
import type { PublicItem } from '@/lib/services/items-service'
import { ItemCard } from '@/components/item-card'
import { CampusMemoryMap } from '@/components/campus-map'
import { DemoNotice } from '@/components/shared'
import { inputClass } from '@/components/form-fields'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | 'found' | 'lost'

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'found', label: 'Found' },
  { value: 'lost', label: 'Lost' },
]

export function BrowseItems({
  initialStatus,
  initialQuery,
  initialItems,
  initialSource,
}: {
  initialStatus: StatusFilter
  initialQuery: string
  initialItems?: PublicItem[]
  initialSource?: 'database' | 'demo-fallback'
}) {
  const [items, setItems] = useState<PublicItem[]>(initialItems ?? [])
  const [source, setSource] = useState<'database' | 'demo-fallback'>(initialSource ?? 'demo-fallback')
  const [query, setQuery] = useState(initialQuery)
  const [status, setStatus] = useState<StatusFilter>(initialStatus)
  const [category, setCategory] = useState('all')
  const [location, setLocation] = useState('all')
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')

  useEffect(() => {
    if (initialItems) return
    fetch('/api/items')
      .then((r) => r.json())
      .then((data: { items?: PublicItem[]; source?: 'database' | 'demo-fallback' }) => {
        if (data.items) setItems(data.items)
        if (data.source) setSource(data.source)
      })
      .catch(() => {})
  }, [initialItems])

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items
      .filter((item) => {
        if (status !== 'all' && item.status !== status) return false
        if (category !== 'all' && item.category !== category) return false
        if (location !== 'all' && item.location !== location) return false
        if (!needle) return true
        return [
          item.title,
          item.description,
          item.category,
          item.location,
          item.locationDetail,
          item.visualAttributes?.mainObject ?? '',
          item.visualAttributes?.primaryColor ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      })
      .sort((a, b) => {
        const diff = new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime()
        return sort === 'newest' ? diff : -diff
      })
  }, [items, query, status, category, location, sort])

  const hasFilters = query || status !== 'all' || category !== 'all' || location !== 'all'

  const reset = () => {
    setQuery('')
    setStatus('all')
    setCategory('all')
    setLocation('all')
  }

  return (
    <div className="flex flex-col gap-8">
      <CampusMemoryMap items={items} selectedLocation={location} onSelectLocation={setLocation} />

      <form
        role="search"
        onSubmit={(event) => event.preventDefault()}
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <label htmlFor="search" className="sr-only">
              Search items
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              id="search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search 'backpack', 'charger', 'library'…"
              className={cn(inputClass, 'pl-10')}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
            <label className="sr-only" htmlFor="category">
              Category
            </label>
            <select id="category" value={category} onChange={(e) => setCategory(e.target.value)} className={cn(inputClass, 'lg:w-44')}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="location">
              Location
            </label>
            <select id="location" value={location} onChange={(e) => setLocation(e.target.value)} className={cn(inputClass, 'lg:w-48')}>
              <option value="all">All locations</option>
              {LOCATIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="sort">
              Sort by
            </label>
            <select
              id="sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
              className={cn(inputClass, 'lg:w-36')}
            >
              <option value="newest">Recently reported</option>
              <option value="oldest">Oldest reports</option>
            </select>
          </div>
        </div>

        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Status</legend>
          {STATUS_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={cn(
                'cursor-pointer rounded-full border px-4 py-1.5 text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand/25',
                status === option.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              <input
                type="radio"
                name="status"
                value={option.value}
                checked={status === option.value}
                onChange={() => setStatus(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
          {hasFilters && (
            <button type="button" onClick={reset} className="ml-auto text-sm font-medium text-brand hover:underline">
              Clear filters
            </button>
          )}
        </fieldset>
      </form>

      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing <span className="font-semibold text-foreground">{results.length}</span>{' '}
          {results.length === 1 ? 'item' : 'items'}
        </p>
        {source === 'demo-fallback' && <DemoNotice />}
      </div>

      {results.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-muted/50 px-6 py-16 text-center animate-in fade-in duration-300">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-accent">
            <SearchX className="size-6 text-accent-foreground" aria-hidden />
          </span>
          <div className="flex flex-col gap-1.5">
            <h2 className="text-lg font-semibold text-foreground">
              {query.trim() ? `No results for “${query.trim()}”` : 'No items match those filters'}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Try a broader search or fewer filters. If it hasn&apos;t been handed in yet, report it and you&apos;ll be
              notified when something similar turns up.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={reset} className={buttonVariants({ variant: 'outline', className: 'h-10 px-4 text-sm' })}>
              Clear filters
            </button>
            <Link href="/report-lost" className={buttonVariants({ className: 'h-10 px-4 text-sm' })}>
              Report a lost item
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
