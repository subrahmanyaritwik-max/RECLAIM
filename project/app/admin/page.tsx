import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { desc } from 'drizzle-orm'
import { isStaffOrAdmin, requireServerUser } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import { Container, PageHeader } from '@/components/shared'
import { AdminConsole } from '@/components/admin/admin-console'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Console',
  description: 'Campus staff moderation, dispute resolution, and audit logs.',
}

export default async function AdminPage() {
  const user = await requireServerUser('/login?next=/admin')
  if (!isStaffOrAdmin(user)) {
    redirect('/profile')
  }

  if (!isDatabaseConfigured()) {
    return (
      <>
        <PageHeader eyebrow="Admin" title="Moderation Console" description="Staff oversight for campus Lost & Found." />
        <Container className="py-12">
          <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Database is not configured yet.
          </p>
        </Container>
      </>
    )
  }

  const db = getDb()
  const [items, matches, claims, flags, audits, recoveries] = await Promise.all([
    db.select().from(schema.items).orderBy(desc(schema.items.createdAt)).limit(60),
    db.select().from(schema.matches).orderBy(desc(schema.matches.createdAt)).limit(40),
    db.select().from(schema.claims).orderBy(desc(schema.claims.createdAt)).limit(40),
    db.select().from(schema.moderationFlags).orderBy(desc(schema.moderationFlags.createdAt)).limit(40),
    db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(50),
    db.select().from(schema.recoveryRecords).orderBy(desc(schema.recoveryRecords.recoveredAt)).limit(25),
  ])

  return (
    <>
      <PageHeader
        eyebrow="Campus staff · admin"
        title="Moderation & dispute resolution"
        description="Monitor AI matches, review flagged listings, approve manual verification claims, and audit recoveries."
      />
      <Container className="py-10 sm:py-14">
        <AdminConsole
          data={{
            items: items.map((i) => ({
              id: i.id,
              kind: i.kind,
              title: i.title,
              location: i.location,
              status: i.status,
              createdAt: i.createdAt.toISOString(),
            })),
            matches: matches.map((m) => ({
              id: m.id,
              overallConfidence: m.overallConfidence,
              status: m.status,
              lostItemId: m.lostItemId,
              foundItemId: m.foundItemId,
            })),
            claims: claims.map((c) => ({
              id: c.id,
              itemId: c.itemId,
              status: c.status,
              createdAt: c.createdAt.toISOString(),
            })),
            flags: flags.map((f) => ({
              id: f.id,
              targetType: f.targetType,
              targetId: f.targetId,
              reason: f.reason,
              details: f.details,
              status: f.status,
            })),
            audits: audits.map((a) => ({
              id: a.id,
              action: a.action,
              entityType: a.entityType,
              entityId: a.entityId,
              createdAt: a.createdAt.toISOString(),
            })),
            recoveries: recoveries.map((r) => ({
              id: r.id,
              itemId: r.itemId,
              handoverLocation: r.handoverLocation,
              recoveredAt: r.recoveredAt.toISOString(),
            })),
          }}
        />
      </Container>
    </>
  )
}
