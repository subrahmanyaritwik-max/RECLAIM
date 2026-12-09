import { neon } from '@neondatabase/serverless'

/**
 * Ensures the pgvector extension is enabled on Neon PostgreSQL before running Drizzle migrations.
 */
export async function ensurePgVectorExtension() {
  const url = process.env.DATABASE_URL?.trim()
  if (!url) {
    throw new Error('DATABASE_URL is missing.')
  }
  const sql = neon(url)
  await sql`CREATE EXTENSION IF NOT EXISTS vector;`
}
