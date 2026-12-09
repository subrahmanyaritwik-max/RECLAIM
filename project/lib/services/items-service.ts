import { and, desc, eq, ilike, ne, or, asc } from 'drizzle-orm'
import { DEMO_ITEMS, type CampusLocation, type Category, type ItemStatus } from '@/lib/items'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import type { VisualAttributes } from '@/lib/db/schema'

export type PublicItem = {
  id: string
  userId: string | null
  title: string
  category: Category | string
  status: ItemStatus // 'lost' | 'found' (matches UI ItemStatus)
  lifecycleStatus: string // 'open' | 'matched' | 'verifying' | 'verified' | 'recovered' | 'withdrawn' | 'flagged'
  location: CampusLocation | string
  locationDetail: string
  reportedAt: string
  handoverLocation: string | null
  description: string
  image: string
  visualAttributes: VisualAttributes | null
  aiSummary: string | null
  isDemo: boolean
}

export type ListItemsFilter = {
  kind?: 'all' | 'lost' | 'found'
  category?: string
  location?: string
  query?: string
  sort?: 'newest' | 'oldest'
  userId?: string
  includeWithdrawn?: boolean
}

function demoToPublic(item: (typeof DEMO_ITEMS)[number]): PublicItem {
  return {
    id: item.id,
    userId: null,
    title: item.title,
    category: item.category,
    status: item.status,
    lifecycleStatus: 'open',
    location: item.location,
    locationDetail: item.locationDetail,
    reportedAt: item.reportedAt,
    handoverLocation: item.status === 'found' ? 'library-desk' : null,
    description: item.description,
    image: item.image,
    visualAttributes: null,
    aiSummary: null,
    isDemo: true,
  }
}

export async function listPublicItems(filter: ListItemsFilter = {}): Promise<{
  items: PublicItem[]
  source: 'database' | 'demo-fallback'
}> {
  if (!isDatabaseConfigured()) {
    const needle = (filter.query ?? '').trim().toLowerCase()
    const filtered = DEMO_ITEMS.map(demoToPublic)
      .filter((item) => {
        if (filter.kind && filter.kind !== 'all' && item.status !== filter.kind) return false
        if (filter.category && filter.category !== 'all' && item.category !== filter.category) return false
        if (filter.location && filter.location !== 'all' && item.location !== filter.location) return false
        if (!needle) return true
        return [item.title, item.description, item.category, item.location, item.locationDetail]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      })
      .sort((a, b) => {
        const diff = new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime()
        return filter.sort === 'oldest' ? -diff : diff
      })
    return { items: filtered, source: 'demo-fallback' }
  }

  const db = getDb()
  const conditions = []

  if (!filter.includeWithdrawn) {
    conditions.push(ne(schema.items.status, 'withdrawn'))
  }
  if (filter.kind && filter.kind !== 'all') {
    conditions.push(eq(schema.items.kind, filter.kind))
  }
  if (filter.category && filter.category !== 'all') {
    conditions.push(eq(schema.items.category, filter.category))
  }
  if (filter.location && filter.location !== 'all') {
    conditions.push(eq(schema.items.location, filter.location))
  }
  if (filter.userId) {
    conditions.push(eq(schema.items.userId, filter.userId))
  }
  if (filter.query?.trim()) {
    const q = `%${filter.query.trim()}%`
    conditions.push(
      or(
        ilike(schema.items.title, q),
        ilike(schema.items.description, q),
        ilike(schema.items.location, q),
        ilike(schema.items.locationDetail, q),
        ilike(schema.items.category, q),
      ),
    )
  }

  const rows = await db
    .select({
      id: schema.items.id,
      userId: schema.items.userId,
      kind: schema.items.kind,
      title: schema.items.title,
      category: schema.items.category,
      description: schema.items.description,
      location: schema.items.location,
      locationDetail: schema.items.locationDetail,
      occurredAt: schema.items.occurredAt,
      handoverLocation: schema.items.handoverLocation,
      status: schema.items.status,
      isDemo: schema.items.isDemo,
      visualAttributes: schema.items.visualAttributes,
      aiSummary: schema.items.aiSummary,
    })
    .from(schema.items)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(filter.sort === 'oldest' ? asc(schema.items.occurredAt) : desc(schema.items.occurredAt))
    .limit(100)

  const images = await db
    .select({
      itemId: schema.itemImages.itemId,
      url: schema.itemImages.url,
      isPrimary: schema.itemImages.isPrimary,
    })
    .from(schema.itemImages)

  const imageMap = new Map<string, string>()
  for (const img of images) {
    if (!imageMap.has(img.itemId) || img.isPrimary) {
      imageMap.set(img.itemId, img.url)
    }
  }

  return {
    items: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      title: row.title,
      category: row.category,
      status: row.kind as ItemStatus,
      lifecycleStatus: row.status,
      location: row.location,
      locationDetail: row.locationDetail,
      reportedAt: row.occurredAt.toISOString(),
      handoverLocation: row.handoverLocation,
      description: row.description,
      image: imageMap.get(row.id) ?? '/placeholder.svg',
      visualAttributes: row.visualAttributes ?? null,
      aiSummary: row.aiSummary ?? null,
      isDemo: row.isDemo,
    })),
    source: 'database',
  }
}

export async function getPublicItemById(id: string): Promise<PublicItem | null> {
  if (!isDatabaseConfigured()) {
    const demo = DEMO_ITEMS.find((i) => i.id === id)
    return demo ? demoToPublic(demo) : null
  }

  const db = getDb()
  const rows = await db
    .select({
      id: schema.items.id,
      userId: schema.items.userId,
      kind: schema.items.kind,
      title: schema.items.title,
      category: schema.items.category,
      description: schema.items.description,
      location: schema.items.location,
      locationDetail: schema.items.locationDetail,
      occurredAt: schema.items.occurredAt,
      handoverLocation: schema.items.handoverLocation,
      status: schema.items.status,
      isDemo: schema.items.isDemo,
      visualAttributes: schema.items.visualAttributes,
      aiSummary: schema.items.aiSummary,
    })
    .from(schema.items)
    .where(eq(schema.items.id, id))
    .limit(1)

  if (rows.length === 0) {
    const demo = DEMO_ITEMS.find((i) => i.id === id)
    return demo ? demoToPublic(demo) : null
  }

  const row = rows[0]
  const imgs = await db
    .select({ url: schema.itemImages.url })
    .from(schema.itemImages)
    .where(eq(schema.itemImages.itemId, id))
    .limit(1)

  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    category: row.category,
    status: row.kind as ItemStatus,
    lifecycleStatus: row.status,
    location: row.location,
    locationDetail: row.locationDetail,
    reportedAt: row.occurredAt.toISOString(),
    handoverLocation: row.handoverLocation,
    description: row.description,
    image: imgs[0]?.url ?? '/placeholder.svg',
    visualAttributes: row.visualAttributes ?? null,
    aiSummary: row.aiSummary ?? null,
    isDemo: row.isDemo,
  }
}
