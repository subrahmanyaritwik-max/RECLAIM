import { hashPassword } from 'better-auth/crypto'
import { eq } from 'drizzle-orm'
import { DEMO_ITEMS } from '@/lib/items'
import { getDb, schema } from './index'
import { ensurePgVectorExtension } from './migrations'

const DEMO_USERS = [
  {
    id: 'demo-user-student',
    name: 'Alex Rivera (Demo Student)',
    email: 'student@reclaim.demo',
    role: 'user',
    campusId: 'STU-2026-1042',
  },
  {
    id: 'demo-user-finder',
    name: 'Priya Nair (Demo Finder)',
    email: 'finder@reclaim.demo',
    role: 'user',
    campusId: 'STU-2026-2088',
  },
  {
    id: 'demo-user-admin',
    name: 'Campus Security Staff (Demo Admin)',
    email: 'admin@reclaim.demo',
    role: 'admin',
    campusId: 'STAFF-001',
  },
] as const

const DEMO_PRIVATE_CLUES: Record<string, { secretDetails: string; verificationHints: string[] }> = {
  'demo-black-backpack': {
    secretDetails:
      'Contains an Introduction to Algorithms textbook with name Alex written inside cover, a silver calculator, and a red USB flash drive in the small front zip pocket.',
    verificationHints: ['Textbook title or name inside cover', 'Item in the small front zip pocket', 'Calculator inside'],
  },
  'demo-wireless-earbuds': {
    secretDetails: 'Case hinge has a tiny blue dot sticker inside and Bluetooth pairing name is "Priya Pods".',
    verificationHints: ['Sticker inside lid', 'Bluetooth pairing name'],
  },
  'demo-student-id': {
    secretDetails: 'Student name on card is Jordan Chen, ID ends in 4829, with a green library barcode sticker on the back.',
    verificationHints: ['Full name on card', 'Last 4 digits of ID', 'Sticker on back'],
  },
  'demo-water-bottle': {
    secretDetails: 'Has a hexagonal Python conference sticker and initials M.K. written in silver marker on the bottom.',
    verificationHints: ['Specific sticker shape/theme', 'Markings on base'],
  },
}

async function seed() {
  console.log('Ensuring pgvector extension...')
  await ensurePgVectorExtension()
  const db = getDb()
  const passwordHash = await hashPassword('ReclaimDemo2026!')

  console.log('Seeding demo users...')
  for (const u of DEMO_USERS) {
    await db
      .insert(schema.user)
      .values({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        role: u.role,
        campusId: u.campusId,
      })
      .onConflictDoNothing()

    const existingAcc = await db
      .select()
      .from(schema.account)
      .where(eq(schema.account.userId, u.id))
      .limit(1)

    if (existingAcc.length === 0) {
      await db.insert(schema.account).values({
        id: `acc-${u.id}`,
        accountId: u.id,
        providerId: 'credential',
        userId: u.id,
        password: passwordHash,
      })
    }
  }

  console.log('Seeding demo items and private verification clues...')
  for (const item of DEMO_ITEMS) {
    const ownerId = item.status === 'lost' ? 'demo-user-student' : 'demo-user-finder'
    await db
      .insert(schema.items)
      .values({
        id: item.id,
        userId: ownerId,
        kind: item.status,
        title: item.title,
        category: item.category,
        description: item.description,
        location: item.location,
        locationDetail: item.locationDetail,
        occurredAt: new Date(item.reportedAt),
        handoverLocation: item.status === 'found' ? 'library-desk' : null,
        status: 'open',
        isDemo: true,
      })
      .onConflictDoNothing()

    await db
      .insert(schema.itemImages)
      .values({
        id: `img-${item.id}`,
        itemId: item.id,
        url: item.image,
        isPrimary: true,
      })
      .onConflictDoNothing()

    const clue = DEMO_PRIVATE_CLUES[item.id]
    if (clue) {
      await db
        .insert(schema.itemVerifications)
        .values({
          id: `ver-${item.id}`,
          itemId: item.id,
          secretDetails: clue.secretDetails,
          verificationHints: clue.verificationHints,
        })
        .onConflictDoNothing()
    }
  }

  // Also seed the lost backpack demo item matching demo-black-backpack for end-to-end hackathon demo
  const lostBackpackId = 'demo-lost-black-backpack'
  await db
    .insert(schema.items)
    .values({
      id: lostBackpackId,
      userId: 'demo-user-student',
      kind: 'lost',
      title: 'Black laptop backpack',
      category: 'Bags',
      description: 'Plain black backpack, padded laptop sleeve, a couple of textbooks inside. Left it after a study session.',
      location: 'Main Library',
      locationDetail: 'Level 2 study tables',
      occurredAt: new Date('2026-12-08T14:10:00Z'),
      status: 'matched',
      isDemo: true,
    })
    .onConflictDoNothing()

  await db
    .insert(schema.itemImages)
    .values({
      id: `img-${lostBackpackId}`,
      itemId: lostBackpackId,
      url: '/images/matches/owner-backpack.jpg',
      isPrimary: true,
    })
    .onConflictDoNothing()

  await db
    .insert(schema.matches)
    .values({
      id: 'demo-match-backpack',
      lostItemId: lostBackpackId,
      foundItemId: 'demo-black-backpack',
      visualScore: 88,
      semanticScore: 93,
      categoryScore: 100,
      locationScore: 97,
      timeScore: 86,
      distinctiveScore: 89,
      overallConfidence: 91,
      confidenceLabel: 'high',
      summary: 'Same colour and shape, same floor of the same building, handed in about an hour after it went missing.',
      evidence: [
        { kind: 'image', label: 'Visual similarity', score: 88, explanation: 'Matte black fabric, front zip pocket and padded straps appear in both photos.' },
        { kind: 'description', label: 'Semantic description', score: 93, explanation: 'Both mention a padded laptop sleeve and textbooks inside.' },
        { kind: 'location', label: 'Campus proximity', score: 97, explanation: 'Lost on Library Level 2; found in Level 2 quiet study.' },
        { kind: 'time', label: 'Timing compatibility', score: 86, explanation: 'Found 1 hr 10 min after the reported loss time.' },
      ],
      conflictingEvidence: [],
      status: 'investigated',
      isDemo: true,
    })
    .onConflictDoNothing()

  console.log('RECLAIM AI demo seed completed.')
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exit(1)
  })
