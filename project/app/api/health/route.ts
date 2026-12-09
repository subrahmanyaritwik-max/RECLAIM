import { NextResponse } from 'next/server'
import { checkAiServiceHealth } from '@/lib/ai-client'
import { isCloudinaryConfigured } from '@/lib/cloudinary'
import { isDatabaseConfigured } from '@/lib/db'

export async function GET() {
  const ai = await checkAiServiceHealth()
  return NextResponse.json({
    status: 'ok',
    databaseConfigured: isDatabaseConfigured(),
    cloudinaryConfigured: isCloudinaryConfigured(),
    aiServiceReachable: ai.ok,
    aiServiceDetails: ai.details ?? null,
  })
}
