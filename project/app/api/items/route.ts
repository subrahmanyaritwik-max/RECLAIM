import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { CATEGORIES, LOCATIONS } from '@/lib/items'
import { getApiUser } from '@/lib/auth-server'
import { isCloudinaryConfigured, uploadItemImage } from '@/lib/cloudinary'
import { getDb, isDatabaseConfigured, schema } from '@/lib/db'
import { listPublicItems } from '@/lib/services/items-service'
import { analyzeAndEmbedItem, runMatchingPipelineForItem } from '@/lib/services/matching-service'

const CreateItemSchema = z.object({
  kind: z.enum(['lost', 'found']),
  title: z.string().trim().min(2).max(80),
  category: z.enum(CATEGORIES),
  description: z.string().trim().min(20).max(1000),
  location: z.enum(LOCATIONS),
  locationDetail: z.string().trim().max(160).optional().default(''),
  date: z.string().min(8),
  time: z.string().optional().default(''),
  contactEmail: z.string().trim().email(),
  handover: z.string().optional(),
  secretDetails: z.string().trim().max(600).optional().default(''),
})

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const statusParam = searchParams.get('status') || searchParams.get('kind') || 'all'
  const kind = statusParam === 'lost' || statusParam === 'found' ? statusParam : 'all'
  const category = searchParams.get('category') || 'all'
  const location = searchParams.get('location') || 'all'
  const query = searchParams.get('q') || ''
  const sort = searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest'
  const mine = searchParams.get('mine') === 'true'

  let userId: string | undefined
  if (mine) {
    const user = await getApiUser(req.headers)
    if (!user) {
      return NextResponse.json({ error: 'Authentication required to view your reports.' }, { status: 401 })
    }
    userId = user.id
  }

  try {
    const result = await listPublicItems({
      kind,
      category,
      location,
      query,
      sort,
      userId,
      includeWithdrawn: mine,
    })
    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to load items', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    )
  }
}

export async function POST(req: NextRequest) {
  const user = await getApiUser(req.headers)
  if (!user) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Please sign in before submitting a report.' },
      { status: 401 },
    )
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'not_configured', message: 'DATABASE_URL is not configured yet.' },
      { status: 503 },
    )
  }

  try {
    const formData = await req.formData()
    const raw = {
      kind: String(formData.get('kind') ?? ''),
      title: String(formData.get('title') ?? ''),
      category: String(formData.get('category') ?? ''),
      description: String(formData.get('description') ?? ''),
      location: String(formData.get('location') ?? ''),
      locationDetail: String(formData.get('locationDetail') ?? ''),
      date: String(formData.get('date') ?? ''),
      time: String(formData.get('time') ?? ''),
      contactEmail: String(formData.get('contactEmail') ?? user.email),
      handover: formData.get('handover') ? String(formData.get('handover')) : undefined,
      secretDetails: String(formData.get('secretDetails') ?? ''),
    }

    const parsed = CreateItemSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid report fields.' },
        { status: 400 },
      )
    }

    const data = parsed.data
    const hhmm = data.time ? data.time.trim().slice(0, 5) : '12:00'
    const occurredAt = new Date(`${data.date}T${hhmm}:00Z`)
    if (Number.isNaN(occurredAt.getTime()) || occurredAt.getTime() > Date.now() + 86400_000) {
      return NextResponse.json({ error: 'validation_error', message: 'Invalid date or future date.' }, { status: 400 })
    }

    const imageEntry = formData.get('image')
    const file = imageEntry instanceof File && imageEntry.size > 0 ? imageEntry : null
    if (data.kind === 'found' && !file) {
      return NextResponse.json(
        { error: 'validation_error', message: 'A photograph is required for found-item reports.' },
        { status: 400 },
      )
    }

    let uploadedMeta: {
      url: string
      publicId: string | null
      width: number | null
      height: number | null
      format: string | null
      bytes: number | null
    } | null = null
    let imageBase64: string | null = null

    if (file) {
      const arrayBuf = await file.arrayBuffer()
      imageBase64 = Buffer.from(arrayBuf).toString('base64')

      if (!isCloudinaryConfigured()) {
        return NextResponse.json(
          {
            error: 'cloudinary_not_configured',
            message:
              'Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are required to upload item photographs.',
          },
          { status: 503 },
        )
      }

      const upload = await uploadItemImage(file)
      if (!upload.ok) {
        return NextResponse.json(
          { error: upload.reason, message: upload.message },
          { status: upload.reason === 'invalid-file' ? 400 : 502 },
        )
      }
      uploadedMeta = upload.data
    }

    const itemId = `item-${crypto.randomUUID().slice(0, 12)}`
    const db = getDb()

    await db.insert(schema.items).values({
      id: itemId,
      userId: user.id,
      kind: data.kind,
      title: data.title,
      category: data.category,
      description: data.description,
      location: data.location,
      locationDetail: data.locationDetail,
      occurredAt,
      handoverLocation: data.kind === 'found' ? data.handover ?? 'with-finder' : null,
      contactEmail: data.contactEmail,
      status: 'open',
      isDemo: false,
    })

    if (uploadedMeta) {
      await db.insert(schema.itemImages).values({
        id: `img-${crypto.randomUUID().slice(0, 12)}`,
        itemId,
        url: uploadedMeta.url,
        publicId: uploadedMeta.publicId,
        width: uploadedMeta.width,
        height: uploadedMeta.height,
        format: uploadedMeta.format,
        bytes: uploadedMeta.bytes,
        isPrimary: true,
      })
    }

    if (data.secretDetails) {
      await db.insert(schema.itemVerifications).values({
        id: `ver-${crypto.randomUUID().slice(0, 12)}`,
        itemId,
        secretDetails: data.secretDetails,
        verificationHints: [],
      })
    }

    await db.insert(schema.auditLogs).values({
      id: `audit-${crypto.randomUUID().slice(0, 12)}`,
      actorId: user.id,
      action: 'item_reported',
      entityType: 'item',
      entityId: itemId,
      metadata: { kind: data.kind, category: data.category, location: data.location },
    })

    // Run AI visual fingerprinting, embeddings, and automatic candidate matching
    const aiAnalysis = await analyzeAndEmbedItem({
      itemId,
      title: data.title,
      category: data.category,
      description: data.description,
      imageUrl: uploadedMeta?.url ?? null,
      imageBase64,
    })

    const matchPipeline = await runMatchingPipelineForItem(itemId)

    return NextResponse.json(
      {
        id: itemId,
        imageUrl: uploadedMeta?.url ?? null,
        aiAnalysis,
        matchesCreated: matchPipeline.matchesCreated,
      },
      { status: 201 },
    )
  } catch (error) {
    return NextResponse.json(
      { error: 'server_error', message: error instanceof Error ? error.message : 'Failed to create report.' },
      { status: 500 },
    )
  }
}
