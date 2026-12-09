import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { desc, eq } from 'drizzle-orm'
import { ArrowLeft } from 'lucide-react'
import { isStaffOrAdmin, requireServerUser } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import { getPublicItemById } from '@/lib/services/items-service'
import { Container, PageHeader } from '@/components/shared'
import { ClaimWorkflow } from '@/components/claims/claim-workflow'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Ownership Verification',
  description: 'Verify item ownership and coordinate safe campus recovery.',
}

export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireServerUser(`/login?next=/claims/${id}`)
  if (!isDatabaseConfigured()) {
    redirect('/profile')
  }

  const db = getDb()
  const claimRows = await db.select().from(schema.claims).where(eq(schema.claims.id, id)).limit(1)
  if (claimRows.length === 0) notFound()
  const claim = claimRows[0]

  const item = await getPublicItemById(claim.itemId)
  if (!item) notFound()

  const isAuthorized = claim.claimantId === user.id || item.userId === user.id || isStaffOrAdmin(user)
  if (!isAuthorized) {
    redirect('/profile')
  }

  const attempts = await db
    .select()
    .from(schema.verificationAttempts)
    .where(eq(schema.verificationAttempts.claimId, id))
    .orderBy(desc(schema.verificationAttempts.createdAt))

  const recovery =
    (await db.select().from(schema.recoveryRecords).where(eq(schema.recoveryRecords.claimId, id)).limit(1))[0] ?? null

  const viewerRole = isStaffOrAdmin(user) ? 'admin' : claim.claimantId === user.id ? 'claimant' : 'finder'

  return (
    <>
      <PageHeader
        eyebrow="Ownership verification"
        title="Verify ownership & coordinate recovery"
        description="Private details are evaluated by the Ownership Verification Agent before campus handover."
      />
      <Container className="flex flex-col gap-6 py-10 sm:py-14">
        <Link href="/profile" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Back to dashboard
        </Link>
        <ClaimWorkflow
          initialClaim={{
            ...claim,
            questions: claim.questions,
          }}
          item={item}
          initialAttempts={attempts.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }))}
          initialRecovery={
            recovery
              ? {
                  id: recovery.id,
                  handoverMethod: recovery.handoverMethod,
                  handoverLocation: recovery.handoverLocation,
                  recoveredAt: recovery.recoveredAt.toISOString(),
                }
              : null
          }
          viewerRole={viewerRole}
        />
      </Container>
    </>
  )
}
