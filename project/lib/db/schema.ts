import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from 'drizzle-orm/pg-core'

// ---------------------------------------------------------------------------
// Better Auth Tables
// ---------------------------------------------------------------------------

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('user'), // 'user' | 'staff' | 'admin'
  campusId: text('campus_id'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

// ---------------------------------------------------------------------------
// RECLAIM AI Domain Types
// ---------------------------------------------------------------------------

export type VisualAttributes = {
  mainObject: string
  primaryColor: string
  secondaryColors: string[]
  shape: string
  material: string
  brand: string | null
  distinctiveMarks: string[]
  accessories: string[]
  confidence: number
  model: string
}

export type MatchEvidenceItem = {
  kind: 'image' | 'description' | 'category' | 'location' | 'time' | 'distinctive'
  label: string
  score: number
  explanation: string
}

export type AgentTraceStep = {
  agent: 'item_analysis_agent' | 'intelligent_matching_agent' | 'ownership_verification_agent'
  status: 'completed' | 'skipped' | 'failed'
  summary: string
  details: Record<string, unknown>
  timestamp: string
}

export type VerificationQuestion = {
  id: string
  question: string
  hint?: string
}

export type VerificationAnswer = {
  questionId: string
  question: string
  answer: string
}

// ---------------------------------------------------------------------------
// Items, Private Verifications, Images & Embeddings
// ---------------------------------------------------------------------------

export const items = pgTable(
  'items',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    kind: text('kind').notNull(), // 'lost' | 'found'
    title: text('title').notNull(),
    category: text('category').notNull(),
    description: text('description').notNull(),
    location: text('location').notNull(),
    locationDetail: text('location_detail').notNull().default(''),
    occurredAt: timestamp('occurred_at').notNull(),
    handoverLocation: text('handover_location'), // 'security-desk' | 'library-desk' | 'with-finder'
    contactEmail: text('contact_email'), // kept private, never returned in public DTOs
    status: text('status').notNull().default('open'), // 'open' | 'matched' | 'verifying' | 'verified' | 'recovered' | 'withdrawn' | 'flagged'
    isDemo: boolean('is_demo').notNull().default(false),
    visualAttributes: jsonb('visual_attributes').$type<VisualAttributes | null>(),
    aiSummary: text('ai_summary'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('items_kind_status_idx').on(table.kind, table.status),
    index('items_category_idx').on(table.category),
    index('items_location_idx').on(table.location),
    index('items_user_idx').on(table.userId),
  ],
)

/**
 * Private verification details entered by the owner or finder.
 * NEVER exposed through public item APIs.
 */
export const itemVerifications = pgTable('item_verifications', {
  id: text('id').primaryKey(),
  itemId: text('item_id')
    .notNull()
    .unique()
    .references(() => items.id, { onDelete: 'cascade' }),
  secretDetails: text('secret_details').notNull(),
  verificationHints: jsonb('verification_hints').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const itemImages = pgTable('item_images', {
  id: text('id').primaryKey(),
  itemId: text('item_id')
    .notNull()
    .references(() => items.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  publicId: text('public_id'),
  width: integer('width'),
  height: integer('height'),
  format: text('format'),
  bytes: integer('bytes'),
  isPrimary: boolean('is_primary').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const imageEmbeddings = pgTable(
  'image_embeddings',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id')
      .notNull()
      .unique()
      .references(() => items.id, { onDelete: 'cascade' }),
    model: text('model').notNull().default('openai/clip-vit-base-patch32'),
    embedding: vector('embedding', { dimensions: 512 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('image_embeddings_vec_idx').using('hnsw', table.embedding.op('vector_cosine_ops'))],
)

export const textEmbeddings = pgTable(
  'text_embeddings',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id')
      .notNull()
      .unique()
      .references(() => items.id, { onDelete: 'cascade' }),
    model: text('model').notNull().default('sentence-transformers/all-MiniLM-L6-v2'),
    embedding: vector('embedding', { dimensions: 384 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('text_embeddings_vec_idx').using('hnsw', table.embedding.op('vector_cosine_ops'))],
)

// ---------------------------------------------------------------------------
// Matches, LangGraph Investigations, Claims, Verification & Recovery
// ---------------------------------------------------------------------------

export const matches = pgTable(
  'matches',
  {
    id: text('id').primaryKey(),
    lostItemId: text('lost_item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    foundItemId: text('found_item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    visualScore: real('visual_score').notNull().default(0),
    semanticScore: real('semantic_score').notNull().default(0),
    categoryScore: real('category_score').notNull().default(0),
    locationScore: real('location_score').notNull().default(0),
    timeScore: real('time_score').notNull().default(0),
    distinctiveScore: real('distinctive_score').notNull().default(0),
    overallConfidence: integer('overall_confidence').notNull(),
    confidenceLabel: text('confidence_label').notNull(), // 'high' | 'moderate' | 'low'
    summary: text('summary').notNull(),
    evidence: jsonb('evidence').$type<MatchEvidenceItem[]>().notNull().default([]),
    conflictingEvidence: jsonb('conflicting_evidence').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('pending'), // 'pending' | 'investigated' | 'claiming' | 'verified' | 'rejected' | 'disputed' | 'recovered'
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('matches_lost_found_unique_idx').on(table.lostItemId, table.foundItemId),
    index('matches_confidence_idx').on(table.overallConfidence),
  ],
)

export const agentInvestigations = pgTable('agent_investigations', {
  id: text('id').primaryKey(),
  matchId: text('match_id')
    .notNull()
    .unique()
    .references(() => matches.id, { onDelete: 'cascade' }),
  status: text('status').notNull().default('completed'), // 'queued' | 'running' | 'completed' | 'failed'
  currentNode: text('current_node').notNull().default('ownership_verification_agent'),
  verdict: text('verdict').notNull().default('possible_candidate'), // 'strong_candidate' | 'possible_candidate' | 'weak_or_conflict'
  itemAnalysis: jsonb('item_analysis').$type<Record<string, unknown>>().notNull().default({}),
  matchingAnalysis: jsonb('matching_analysis').$type<Record<string, unknown>>().notNull().default({}),
  verificationPrep: jsonb('verification_prep').$type<Record<string, unknown>>().notNull().default({}),
  agentTrace: jsonb('agent_trace').$type<AgentTraceStep[]>().notNull().default([]),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const claims = pgTable(
  'claims',
  {
    id: text('id').primaryKey(),
    matchId: text('match_id').references(() => matches.id, { onDelete: 'set null' }),
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    claimantId: text('claimant_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('awaiting_answers'), // 'awaiting_answers' | 'approved' | 'rejected' | 'manual_review' | 'handover_scheduled' | 'recovered' | 'disputed'
    questions: jsonb('questions').$type<VerificationQuestion[]>().notNull().default([]),
    ownerConfirmedHandover: boolean('owner_confirmed_handover').notNull().default(false),
    finderConfirmedHandover: boolean('finder_confirmed_handover').notNull().default(false),
    handoverLocation: text('handover_location'),
    handoverNotes: text('handover_notes'),
    reviewerNotes: text('reviewer_notes'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('claims_item_idx').on(table.itemId),
    index('claims_claimant_idx').on(table.claimantId),
  ],
)

export const verificationAttempts = pgTable('verification_attempts', {
  id: text('id').primaryKey(),
  claimId: text('claim_id')
    .notNull()
    .references(() => claims.id, { onDelete: 'cascade' }),
  answers: jsonb('answers').$type<VerificationAnswer[]>().notNull().default([]),
  score: integer('score').notNull(),
  decision: text('decision').notNull(), // 'approved' | 'rejected' | 'manual_review'
  agentReasoning: text('agent_reasoning').notNull(),
  matchedClues: jsonb('matched_clues').$type<string[]>().notNull().default([]),
  contradictions: jsonb('contradictions').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const recoveryRecords = pgTable('recovery_records', {
  id: text('id').primaryKey(),
  claimId: text('claim_id')
    .notNull()
    .unique()
    .references(() => claims.id, { onDelete: 'cascade' }),
  itemId: text('item_id')
    .notNull()
    .references(() => items.id, { onDelete: 'cascade' }),
  recoveredByUserId: text('recovered_by_user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  finderUserId: text('finder_user_id').references(() => user.id, { onDelete: 'set null' }),
  handoverMethod: text('handover_method').notNull(),
  handoverLocation: text('handover_location').notNull(),
  ownerConfirmedAt: timestamp('owner_confirmed_at'),
  finderConfirmedAt: timestamp('finder_confirmed_at'),
  recoveredAt: timestamp('recovered_at').notNull().defaultNow(),
  notes: text('notes'),
})

export const moderationFlags = pgTable('moderation_flags', {
  id: text('id').primaryKey(),
  targetType: text('target_type').notNull(), // 'item' | 'match' | 'claim'
  targetId: text('target_id').notNull(),
  reporterId: text('reporter_id').references(() => user.id, { onDelete: 'set null' }),
  reason: text('reason').notNull(),
  details: text('details'),
  status: text('status').notNull().default('open'), // 'open' | 'reviewing' | 'resolved' | 'dismissed'
  resolvedBy: text('resolved_by').references(() => user.id, { onDelete: 'set null' }),
  resolutionNotes: text('resolution_notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // 'match_found' | 'claim_started' | 'verification_result' | 'handover_confirmed' | 'admin_alert'
    title: text('title').notNull(),
    message: text('message').notNull(),
    href: text('href'),
    read: boolean('read').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('notifications_user_idx').on(table.userId, table.read)],
)

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})
