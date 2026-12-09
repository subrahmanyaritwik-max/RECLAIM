import type { Metadata } from 'next'
import { desc, eq } from 'drizzle-orm'
import { requireServerUser } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import { listPublicItems } from '@/lib/services/items-service'
import { Container, PageHeader } from '@/components/shared'
import { DashboardClient } from '@/components/profile/dashboard-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Manage your lost & found reports, verification claims, and notifications.',
}

export default async function ProfilePage() {
  const user = await requireServerUser('/login?next=/profile')

  if (!isDatabaseConfigured()) {
    return (
      <>
        <PageHeader eyebrow="Dashboard" title="Your RECLAIM AI workspace" description="Manage reports and claims." />
        <Container className="py-12">
          <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Database is not configured yet. Set DATABASE_URL to view live reports and claims.
          </p>
        </Container>
      </>
    )
  }

  const db = getDb()
  const [{ items }, claims, notifications, allItems] = await Promise.all([
    listPublicItems({ userId: user.id, includeWithdrawn: true }),
    db.select().from(schema.claims).orderBy(desc(schema.claims.createdAt)).limit(40),
    db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.userId, user.id))
      .orderBy(desc(schema.notifications.createdAt))
      .limit(20),
    db.select().from(schema.items),
  ])

  const itemMap = new Map(allItems.map((i) => [i.id, i]))
  const relevantClaims = claims
    .filter((c) => c.claimantId === user.id || itemMap.get(c.itemId)?.userId === user.id)
    .map((c) => {
      const it = itemMap.get(c.itemId)
      return {
        id: c.id,
        itemId: c.itemId,
        itemTitle: it?.title ?? 'Item',
        itemLocation: it?.location ?? '',
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      }
    })

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title={`Welcome back, ${user.name}`}
        description="Track your reported belongings, AI matches, ownership verification, and handovers."
      />
      <Container className="py-10 sm:py-14">
        <DashboardClient
          userName={user.name}
          userEmail={user.email}
          userRole={user.role}
          initialItems={items}
          initialClaims={relevantClaims}
          initialNotifications={notifications.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() }))}
        />
      </Container>
    </>
  )
}
