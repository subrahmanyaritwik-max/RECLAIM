import { NextRequest, NextResponse } from 'next/server'
import { and, desc, eq } from 'drizzle-orm'
import { getApiUser } from '@/lib/auth-server'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'

export async function GET(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user || !isDatabaseConfigured()) {
    return NextResponse.json({ notifications: [] })
  }
  const db = getDb()
  const rows = await db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, user.id))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(25)

  return NextResponse.json({ notifications: rows })
}

export async function PATCH(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user || !isDatabaseConfigured()) {
    return NextResponse.json({ ok: true })
  }
  const body = (await req.json().catch(() => ({}))) as { id?: string }
  const db = getDb()

  if (body.id) {
    await db
      .update(schema.notifications)
      .set({ read: true })
      .where(and(eq(schema.notifications.id, body.id), eq(schema.notifications.userId, user.id)))
  } else {
    await db
      .update(schema.notifications)
      .set({ read: true })
      .where(eq(schema.notifications.userId, user.id))
  }

  return NextResponse.json({ ok: true })
}
